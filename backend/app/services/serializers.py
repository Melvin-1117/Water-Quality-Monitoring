from datetime import datetime

from app.core.timeutil import to_iso
from app.db.models import Alert, Node, Reading
from app.services.decision_engine import wqi_category


def serialize_reading(reading: Reading) -> dict:
    return {
        "node_id": reading.node_id,
        "timestamp": to_iso(reading.recorded_at),
        "ph": round(reading.ph, 2),
        "dissolved_oxygen": round(reading.dissolved_oxygen, 2),
        "turbidity": round(reading.turbidity, 2),
        "temperature": round(reading.temperature, 2),
        "ec": round(reading.ec, 1) if reading.ec is not None else None,
        "wqi": round(reading.wqi, 1) if reading.wqi is not None else None,
        "wqi_category": wqi_category(reading.wqi) if reading.wqi is not None else None,
        "source": reading.source,
    }


def serialize_alert(alert: Alert) -> dict:
    return {
        "id": str(alert.id),
        "node_id": alert.node_id,
        "parameter": alert.parameter,
        "severity": alert.severity,
        "value": round(alert.value, 2) if alert.value is not None else None,
        "threshold_text": alert.threshold_text,
        "message": alert.message,
        "created_at": to_iso(alert.created_at),
        "resolved": bool(alert.resolved),
        "acknowledged": bool(alert.acknowledged),
        "resolved_at": to_iso(alert.resolved_at),
    }


def serialize_node(node: Node, last_seen: datetime, status: str) -> dict:
    return {
        "node_id": node.id,
        "name": node.name,
        "location": node.location,
        "status": status,
        "last_seen": to_iso(last_seen),
        "upstream_order": node.upstream_order,
        "lat": node.lat,
        "lng": node.lng,
    }
