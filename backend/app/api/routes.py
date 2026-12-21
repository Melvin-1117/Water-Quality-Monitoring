from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.core.timeutil import parse_timestamp, to_iso, utcnow
from app.db.database import get_db
from app.schemas import ReadingIn, SimDemoIn, SimEventIn, SimResetIn
from app.services import ingestion
from app.services.decision_engine import thresholds_payload
from app.services.ingestion import (
    AlertNotFoundError,
    NodeNotFoundError,
    acknowledge_alert,
    dashboard_summary,
    get_node_detail,
    ingest_reading,
    latest_readings,
    list_alerts,
    list_node_readings,
    list_nodes,
    resolve_alert,
)
from app.services.simulator import Simulator

router = APIRouter(prefix="/api")


def _simulator(request: Request) -> Simulator:
    simulator = getattr(request.app.state, "simulator", None)
    if simulator is None:  # pragma: no cover
        raise HTTPException(status_code=503, detail="Simulator is not available")
    return simulator


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "time": to_iso(utcnow())}


# ---------------------------------------------------------------------------
# Readings / ingestion
# ---------------------------------------------------------------------------

@router.post("/readings", status_code=201)
def post_reading(payload: ReadingIn, db: Session = Depends(get_db)) -> dict:
    try:
        return ingest_reading(db, payload)
    except NodeNotFoundError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown node_id: {exc}") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/readings/latest")
def get_latest_readings(db: Session = Depends(get_db)) -> list[dict]:
    return latest_readings(db)


# ---------------------------------------------------------------------------
# Nodes
# ---------------------------------------------------------------------------

@router.get("/nodes")
def get_nodes(db: Session = Depends(get_db)) -> list[dict]:
    return list_nodes(db)


@router.get("/nodes/{node_id}")
def get_node(node_id: str, db: Session = Depends(get_db)) -> dict:
    try:
        return get_node_detail(db, node_id)
    except NodeNotFoundError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown node_id: {node_id}") from exc


@router.get("/nodes/{node_id}/readings")
def get_node_readings(
    node_id: str,
    from_: str | None = Query(default=None, alias="from"),
    to: str | None = Query(default=None),
    minutes: int | None = Query(default=None, ge=1, le=24 * 60),
    limit: int | None = Query(default=None, ge=1, le=5000),
    db: Session = Depends(get_db),
) -> list[dict]:
    from_dt: datetime | None = None
    to_dt: datetime | None = None
    try:
        if from_:
            from_dt = parse_timestamp(from_)
        if to:
            to_dt = parse_timestamp(to)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail="Invalid 'from' or 'to' timestamp") from exc
    try:
        return list_node_readings(
            db, node_id, from_dt=from_dt, to_dt=to_dt, minutes=minutes, limit=limit
        )
    except NodeNotFoundError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown node_id: {node_id}") from exc


# ---------------------------------------------------------------------------
# Alerts
# ---------------------------------------------------------------------------

@router.get("/alerts")
def get_alerts(
    status: Literal["open", "resolved", "all"] = Query(default="all"),
    severity: Literal["low", "medium", "high", "all"] = Query(default="all"),
    db: Session = Depends(get_db),
) -> list[dict]:
    return list_alerts(db, status=status, severity=severity)


@router.post("/alerts/{alert_id}/acknowledge")
def acknowledge(alert_id: int, db: Session = Depends(get_db)) -> dict:
    try:
        return acknowledge_alert(db, alert_id)
    except AlertNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Alert not found") from exc


@router.post("/alerts/{alert_id}/resolve")
def resolve(alert_id: int, db: Session = Depends(get_db)) -> dict:
    try:
        return resolve_alert(db, alert_id)
    except AlertNotFoundError as exc:
        raise HTTPException(status_code=404, detail="Alert not found") from exc


# ---------------------------------------------------------------------------
# Dashboard / configuration
# ---------------------------------------------------------------------------

@router.get("/dashboard/summary")
def get_dashboard_summary(db: Session = Depends(get_db)) -> dict:
    return dashboard_summary(db)


@router.get("/thresholds")
def get_thresholds() -> list[dict]:
    return thresholds_payload()


# ---------------------------------------------------------------------------
# Simulator / demo controls
# ---------------------------------------------------------------------------

@router.get("/dev/sim/status")
def sim_status(request: Request) -> dict:
    return _simulator(request).status()


@router.post("/dev/sim/start")
async def sim_start(request: Request) -> dict:
    simulator = _simulator(request)
    await simulator.start()
    return {"ok": True, "running": simulator.running}


@router.post("/dev/sim/stop")
async def sim_stop(request: Request) -> dict:
    simulator = _simulator(request)
    await simulator.stop()
    return {"ok": True, "running": simulator.running}


@router.post("/dev/sim/event")
def sim_event(payload: SimEventIn, request: Request) -> dict:
    try:
        return _simulator(request).trigger(
            payload.type, node_id=payload.node_id, duration_seconds=payload.duration_seconds
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/dev/sim/demo")
def sim_demo(payload: SimDemoIn, request: Request) -> dict:
    return _simulator(request).start_demo(clear_data=payload.clear_data)


@router.post("/dev/sim/reset")
def sim_reset(payload: SimResetIn, request: Request) -> dict:
    return _simulator(request).reset(clear_data=payload.clear_data)


@router.post("/dev/sim/clear")
def sim_clear(request: Request) -> dict:
    """Convenience alias: reset all simulator states and wipe readings/alerts."""
    return _simulator(request).reset(clear_data=True)
