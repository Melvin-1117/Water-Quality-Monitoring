"""Ingestion, decision-engine orchestration, and read-side queries."""

from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.timeutil import parse_timestamp, to_iso, utcnow
from app.db.models import Alert, Node, Reading
from app.schemas import ReadingIn
from app.services.decision_engine import (
    PARAMETERS,
    STATUS_CRITICAL,
    STATUS_NORMAL,
    evaluate_reading,
    load_thresholds,
    compute_wqi,
    wqi_category,
)
from app.services.serializers import serialize_alert, serialize_node, serialize_reading

SEED_NODES = [
    {
        "id": "RIVER_NODE_01",
        "name": "River Node 01",
        "location": "Location A",
        "upstream_order": 1,
    },
    {
        "id": "RIVER_NODE_02",
        "name": "River Node 02",
        "location": "Location B",
        "upstream_order": 2,
    },
    {
        "id": "RIVER_NODE_03",
        "name": "River Node 03",
        "location": "Location C",
        "upstream_order": 3,
    },
]


class NodeNotFoundError(LookupError):
    pass


class AlertNotFoundError(LookupError):
    pass


# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

def seed_nodes(db: Session) -> None:
    now = utcnow()
    changed = False
    for entry in SEED_NODES:
        if db.get(Node, entry["id"]) is None:
            db.add(
                Node(
                    id=entry["id"],
                    name=entry["name"],
                    location=entry["location"],
                    upstream_order=entry["upstream_order"],
                    status="normal",
                    created_at=now,
                )
            )
            changed = True
    if changed:
        db.commit()


# ---------------------------------------------------------------------------
# Decision engine helpers
# ---------------------------------------------------------------------------

def _build_alert_message(node: Node, parameter: str, value: float, severity: str) -> str:
    spec = load_thresholds()[parameter]
    phrase = spec.violation_phrase(value)
    prefix = "Critical" if severity == "high" else "Warning"
    action = (
        "Immediate field inspection recommended."
        if severity == "high"
        else "Monitor the node closely."
    )
    return f"{prefix}: {phrase} at {node.name}. {action}"


def _latest_by_node(db: Session) -> dict[str, Reading]:
    nodes = db.scalars(select(Node)).all()
    latest: dict[str, Reading] = {}
    for node in nodes:
        row = db.scalars(
            select(Reading)
            .where(Reading.node_id == node.id)
            .order_by(Reading.recorded_at.desc(), Reading.id.desc())
            .limit(1)
        ).first()
        if row is not None:
            latest[node.id] = row
    return latest


def _last_seen_for(node: Node, latest: Reading | None) -> datetime:
    return latest.recorded_at if latest is not None else node.created_at


def _has_open_parameter_alert(db: Session, node_id: str) -> bool:
    stmt = select(func.count(Alert.id)).where(
        Alert.node_id == node_id,
        Alert.resolved.is_(False),
        Alert.parameter != "connectivity",
    )
    return (db.scalar(stmt) or 0) > 0


def _sync_node_status(db: Session, node: Node, stale: bool) -> None:
    if stale:
        node.status = "offline"
    elif _has_open_parameter_alert(db, node.id):
        node.status = "suspicious"
    else:
        node.status = "normal"


# ---------------------------------------------------------------------------
# Offline detection
# ---------------------------------------------------------------------------

def refresh_offline_alerts(db: Session, now: datetime | None = None) -> dict:
    """Create/resolve connectivity alerts for nodes that stopped reporting."""
    now = now or utcnow()
    nodes = db.scalars(select(Node).order_by(Node.upstream_order)).all()
    latest = _latest_by_node(db)
    created: list[Alert] = []
    resolved: list[Alert] = []
    changed = False

    for node in nodes:
        last_seen = _last_seen_for(node, latest.get(node.id))
        stale = (now - last_seen).total_seconds() > settings.offline_after_seconds
        open_conn = db.scalars(
            select(Alert).where(
                Alert.node_id == node.id,
                Alert.parameter == "connectivity",
                Alert.resolved.is_(False),
            )
        ).all()

        if stale and not open_conn:
            alert = Alert(
                node_id=node.id,
                parameter="connectivity",
                severity="medium",
                value=None,
                threshold_text=f"{settings.offline_after_seconds} s",
                message=(
                    f"No readings received from {node.name} for more than "
                    f"{settings.offline_after_seconds} seconds. Check node power and network connectivity."
                ),
                created_at=now,
                resolved=False,
                acknowledged=False,
            )
            db.add(alert)
            created.append(alert)
            changed = True
        elif not stale and open_conn:
            for alert in open_conn:
                alert.resolved = True
                alert.resolved_at = now
                resolved.append(alert)
                changed = True

        previous_status = node.status
        _sync_node_status(db, node, stale)
        if node.status != previous_status:
            changed = True

    if changed:
        db.commit()

    return {
        "alerts_created": [serialize_alert(a) for a in created],
        "alerts_resolved": [serialize_alert(a) for a in resolved],
    }


# ---------------------------------------------------------------------------
# Ingestion + decision processing
# ---------------------------------------------------------------------------

def ingest_reading(db: Session, payload: ReadingIn) -> dict:
    """Store one reading, run the decision engine, and return the outcome."""
    node = db.get(Node, payload.node_id)
    if node is None:
        raise NodeNotFoundError(payload.node_id)

    now = utcnow()
    try:
        recorded_at = parse_timestamp(payload.timestamp)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Invalid timestamp: {payload.timestamp!r}") from exc

    values = {
        "ph": float(payload.ph),
        "dissolved_oxygen": float(payload.dissolved_oxygen),
        "turbidity": float(payload.turbidity),
        "temperature": float(payload.temperature),
    }
    evals = evaluate_reading(values)
    wqi = compute_wqi(values)

    reading = Reading(
        node_id=node.id,
        recorded_at=recorded_at,
        received_at=now,
        ph=values["ph"],
        dissolved_oxygen=values["dissolved_oxygen"],
        turbidity=values["turbidity"],
        temperature=values["temperature"],
        ec=payload.ec,
        wqi=wqi,
        source=(payload.source or "api")[:32],
    )
    db.add(reading)
    db.flush()

    alerts_created: list[Alert] = []
    alerts_updated: list[Alert] = []
    alerts_resolved: list[Alert] = []

    window = max(settings.persistence_bad_readings, settings.persistence_good_readings)
    recent = db.scalars(
        select(Reading)
        .where(Reading.node_id == node.id)
        .order_by(Reading.recorded_at.desc(), Reading.id.desc())
        .limit(window)
    ).all()

    for parameter in PARAMETERS:
        spec = load_thresholds()[parameter]
        abnormal_streak = 0
        streak_has_critical = False
        for row in recent:
            status = spec.status(float(getattr(row, parameter)))
            if status == STATUS_NORMAL:
                break
            abnormal_streak += 1
            if status == STATUS_CRITICAL:
                streak_has_critical = True

        normal_streak = 0
        for row in recent:
            if spec.status(float(getattr(row, parameter))) == STATUS_NORMAL:
                normal_streak += 1
            else:
                break

        existing = db.scalars(
            select(Alert).where(
                Alert.node_id == node.id,
                Alert.parameter == parameter,
                Alert.resolved.is_(False),
            )
        ).first()

        if abnormal_streak >= settings.persistence_bad_readings:
            severity = "high" if streak_has_critical else "medium"
            latest_value = float(getattr(reading, parameter))
            threshold_text = spec.threshold_text()
            message = _build_alert_message(node, parameter, latest_value, severity)

            if existing is None:
                alert = Alert(
                    node_id=node.id,
                    parameter=parameter,
                    severity=severity,
                    value=latest_value,
                    threshold_text=threshold_text,
                    message=message,
                    created_at=now,
                    resolved=False,
                    acknowledged=False,
                )
                db.add(alert)
                alerts_created.append(alert)
            elif (
                existing.severity != severity
                or existing.value is None
                or abs(existing.value - latest_value) > 0.005
                or existing.message != message
                or existing.threshold_text != threshold_text
            ):
                existing.severity = severity
                existing.value = latest_value
                existing.threshold_text = threshold_text
                existing.message = message
                alerts_updated.append(existing)

        elif normal_streak >= settings.persistence_good_readings and existing is not None:
            existing.resolved = True
            existing.resolved_at = now
            alerts_resolved.append(existing)

    # A reading from the node means connectivity is back.
    open_conn = db.scalars(
        select(Alert).where(
            Alert.node_id == node.id,
            Alert.parameter == "connectivity",
            Alert.resolved.is_(False),
        )
    ).all()
    for alert in open_conn:
        alert.resolved = True
        alert.resolved_at = now
        alerts_resolved.append(alert)

    db.flush()
    node.status = "suspicious" if _has_open_parameter_alert(db, node.id) else "normal"
    db.commit()

    return {
        "reading": serialize_reading(reading),
        "node_status": node.status,
        "alerts_created": [serialize_alert(a) for a in alerts_created],
        "alerts_updated": [serialize_alert(a) for a in alerts_updated],
        "alerts_resolved": [serialize_alert(a) for a in alerts_resolved],
    }


# ---------------------------------------------------------------------------
# Read-side queries
# ---------------------------------------------------------------------------

def list_nodes(db: Session) -> list[dict]:
    refresh_offline_alerts(db)
    nodes = db.scalars(select(Node).order_by(Node.upstream_order)).all()
    latest = _latest_by_node(db)
    return [
        serialize_node(node, _last_seen_for(node, latest.get(node.id)), node.status)
        for node in nodes
    ]


def get_node_detail(db: Session, node_id: str) -> dict:
    refresh_offline_alerts(db)
    node = db.get(Node, node_id)
    if node is None:
        raise NodeNotFoundError(node_id)
    latest = _latest_by_node(db).get(node.id)
    payload = serialize_node(node, _last_seen_for(node, latest), node.status)
    payload["latest_reading"] = serialize_reading(latest) if latest else None
    return payload


def latest_readings(db: Session) -> list[dict]:
    nodes = db.scalars(select(Node).order_by(Node.upstream_order)).all()
    latest = _latest_by_node(db)
    result = []
    for node in nodes:
        reading = latest.get(node.id)
        if reading is not None:
            result.append(serialize_reading(reading))
    return result


def list_node_readings(
    db: Session,
    node_id: str,
    *,
    from_dt: datetime | None = None,
    to_dt: datetime | None = None,
    minutes: int | None = None,
    limit: int | None = None,
) -> list[dict]:
    if db.get(Node, node_id) is None:
        raise NodeNotFoundError(node_id)
    if minutes is not None and from_dt is None:
        from_dt = utcnow() - timedelta(minutes=minutes)

    stmt = select(Reading).where(Reading.node_id == node_id)
    if from_dt is not None:
        stmt = stmt.where(Reading.recorded_at >= from_dt)
    if to_dt is not None:
        stmt = stmt.where(Reading.recorded_at <= to_dt)

    if limit is not None:
        rows = list(
            db.scalars(
                stmt.order_by(Reading.recorded_at.desc(), Reading.id.desc()).limit(limit)
            ).all()
        )
        rows.reverse()
    else:
        rows = list(db.scalars(stmt.order_by(Reading.recorded_at.asc(), Reading.id.asc())).all())
    return [serialize_reading(r) for r in rows]


def list_alerts(
    db: Session,
    *,
    status: str | None = None,
    severity: str | None = None,
) -> list[dict]:
    refresh_offline_alerts(db)
    stmt = select(Alert)
    if status == "open":
        stmt = stmt.where(Alert.resolved.is_(False))
    elif status == "resolved":
        stmt = stmt.where(Alert.resolved.is_(True))
    if severity and severity != "all":
        stmt = stmt.where(Alert.severity == severity)
    alerts = db.scalars(stmt.order_by(Alert.created_at.desc(), Alert.id.desc())).all()
    return [serialize_alert(a) for a in alerts]


def acknowledge_alert(db: Session, alert_id: int) -> dict:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise AlertNotFoundError(str(alert_id))
    alert.acknowledged = True
    db.commit()
    return serialize_alert(alert)


def resolve_alert(db: Session, alert_id: int) -> dict:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise AlertNotFoundError(str(alert_id))
    if not alert.resolved:
        alert.resolved = True
        alert.resolved_at = utcnow()
    node = db.get(Node, alert.node_id)
    if node is not None:
        db.flush()
        latest = _latest_by_node(db).get(node.id)
        stale = (utcnow() - _last_seen_for(node, latest)).total_seconds() > settings.offline_after_seconds
        _sync_node_status(db, node, stale)
    db.commit()
    return serialize_alert(alert)


def dashboard_summary(db: Session) -> dict:
    refresh_offline_alerts(db)
    nodes = db.scalars(select(Node).order_by(Node.upstream_order)).all()
    latest = _latest_by_node(db)

    online = sum(1 for n in nodes if n.status != "offline")
    suspicious = sum(1 for n in nodes if n.status == "suspicious")
    offline = sum(1 for n in nodes if n.status == "offline")

    open_alerts = db.scalar(
        select(func.count(Alert.id)).where(Alert.resolved.is_(False))
    ) or 0

    start_of_day = utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    readings_today = db.scalar(
        select(func.count(Reading.id)).where(Reading.recorded_at >= start_of_day)
    ) or 0

    wqi_values = [latest[n.id].wqi for n in nodes if n.id in latest]
    avg_wqi = round(sum(wqi_values) / len(wqi_values), 1) if wqi_values else None

    return {
        "nodes_total": len(nodes),
        "nodes_online": online,
        "nodes_suspicious": suspicious,
        "nodes_offline": offline,
        "active_alerts": int(open_alerts),
        "readings_today": int(readings_today),
        "avg_wqi": avg_wqi,
        "avg_wqi_category": wqi_category(avg_wqi) if avg_wqi is not None else None,
        "updated_at": to_iso(utcnow()),
    }


def reset_data(db: Session) -> None:
    """Delete readings and alerts (used by the demo reset)."""
    db.execute(delete(Alert))
    db.execute(delete(Reading))
    nodes = db.scalars(select(Node)).all()
    now = utcnow()
    for node in nodes:
        node.status = "normal"
        node.created_at = now
    db.commit()
