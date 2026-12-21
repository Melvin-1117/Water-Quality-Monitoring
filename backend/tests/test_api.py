from datetime import timedelta

from app.core.timeutil import to_iso, utcnow

CLEAN = {"ph": 7.2, "dissolved_oxygen": 6.9, "turbidity": 12.0, "temperature": 28.0}
POLLUTED = {"ph": 5.9, "dissolved_oxygen": 3.2, "turbidity": 60.0, "temperature": 28.0}


def _ts(seconds_ago: int = 0) -> str:
    return to_iso(utcnow() - timedelta(seconds=seconds_ago))


def _post(client, node_id: str, values: dict, seconds_ago: int = 0):
    payload = {"node_id": node_id, "timestamp": _ts(seconds_ago), **values}
    return client.post("/api/readings", json=payload)


def test_health_and_seeded_nodes(client):
    assert client.get("/api/health").json()["status"] == "ok"
    nodes = client.get("/api/nodes").json()
    assert [n["node_id"] for n in nodes] == ["RIVER_NODE_01", "RIVER_NODE_02", "RIVER_NODE_03"]


def test_unknown_node_returns_404(client):
    response = _post(client, "DOES_NOT_EXIST", CLEAN)
    assert response.status_code == 404


def test_invalid_timestamp_returns_422(client):
    payload = {"node_id": "RIVER_NODE_01", "timestamp": "not-a-date", **CLEAN}
    response = client.post("/api/readings", json=payload)
    assert response.status_code == 422


def test_pollution_needs_persistence_then_alerts_and_resolves(client):
    # First two bad readings: not enough evidence to alert yet.
    for idx in range(2):
        res = _post(client, "RIVER_NODE_02", POLLUTED, seconds_ago=30 - idx)
        assert res.status_code == 201
        body = res.json()
        assert body["node_status"] == "normal"
        assert body["alerts_created"] == []

    # Third consecutive bad reading fires the alert.
    res = _post(client, "RIVER_NODE_02", POLLUTED, seconds_ago=27)
    body = res.json()
    assert body["node_status"] == "suspicious"
    created = {a["parameter"]: a for a in body["alerts_created"]}
    assert set(created) == {"ph", "dissolved_oxygen", "turbidity"}
    assert created["turbidity"]["severity"] == "high"
    assert "Turbidity" in created["turbidity"]["message"]
    assert created["turbidity"]["value"] == 60.0

    # Node list reflects the suspicious status and the active alerts are queryable.
    nodes = {n["node_id"]: n for n in client.get("/api/nodes").json()}
    assert nodes["RIVER_NODE_02"]["status"] == "suspicious"
    open_alerts = client.get("/api/alerts", params={"status": "open"}).json()
    assert len(open_alerts) == 3

    # Acknowledge one alert.
    turbidity_alert = next(a for a in open_alerts if a["parameter"] == "turbidity")
    ack = client.post(f"/api/alerts/{turbidity_alert['id']}/acknowledge").json()
    assert ack["acknowledged"] is True

    # Five clear readings resolve all parameter alerts.
    for idx in range(5):
        res = _post(client, "RIVER_NODE_02", CLEAN, seconds_ago=20 - idx)
        assert res.status_code == 201
    final = res.json()
    assert final["node_status"] == "normal"
    resolved_params = {a["parameter"] for a in final["alerts_resolved"]}
    assert resolved_params == {"ph", "dissolved_oxygen", "turbidity"}
    assert client.get("/api/alerts", params={"status": "open"}).json() == []


def test_offline_node_creates_connectivity_alert_and_recovers(client):
    # A stale reading (older than offline_after_seconds=900) makes the node offline.
    stale = _post(client, "RIVER_NODE_03", CLEAN, seconds_ago=1800)
    assert stale.status_code == 201

    nodes = {n["node_id"]: n for n in client.get("/api/nodes").json()}
    assert nodes["RIVER_NODE_03"]["status"] == "offline"

    alerts = client.get("/api/alerts", params={"status": "open"}).json()
    conn = [a for a in alerts if a["node_id"] == "RIVER_NODE_03" and a["parameter"] == "connectivity"]
    assert len(conn) == 1
    assert "No readings received" in conn[0]["message"]

    # Node reports again -> connectivity alert resolves and node returns online.
    fresh = _post(client, "RIVER_NODE_03", CLEAN, seconds_ago=0)
    body = fresh.json()
    assert body["node_status"] == "normal"
    assert any(a["parameter"] == "connectivity" for a in body["alerts_resolved"])
    nodes = {n["node_id"]: n for n in client.get("/api/nodes").json()}
    assert nodes["RIVER_NODE_03"]["status"] == "normal"


def test_node_readings_query_and_latest(client):
    for idx in range(4):
        _post(client, "RIVER_NODE_01", CLEAN, seconds_ago=60 - idx)
    readings = client.get("/api/nodes/RIVER_NODE_01/readings", params={"minutes": 10}).json()
    assert len(readings) == 4
    assert readings[0]["timestamp"] < readings[-1]["timestamp"]
    assert "wqi" in readings[0]
    latest = {r["node_id"]: r for r in client.get("/api/readings/latest").json()}
    assert "RIVER_NODE_01" in latest
    detail = client.get("/api/nodes/RIVER_NODE_01").json()
    assert detail["latest_reading"]["ph"] == 7.2


def test_dashboard_summary_counts(client):
    _post(client, "RIVER_NODE_01", CLEAN, seconds_ago=1)
    summary = client.get("/api/dashboard/summary").json()
    assert summary["nodes_total"] == 3
    assert summary["nodes_online"] == 3
    assert summary["readings_today"] >= 1
    assert summary["active_alerts"] == 0
    assert summary["avg_wqi"] is not None and 90 <= summary["avg_wqi"] <= 100


def test_dev_simulator_controls(client):
    status = client.get("/api/dev/sim/status").json()
    assert status["running"] is False
    assert set(status["nodes"]) == {"RIVER_NODE_01", "RIVER_NODE_02", "RIVER_NODE_03"}

    res = client.post(
        "/api/dev/sim/event",
        json={"type": "pollution", "node_id": "RIVER_NODE_02", "duration_seconds": 20},
    )
    assert res.status_code == 200
    status = client.get("/api/dev/sim/status").json()
    assert status["nodes"]["RIVER_NODE_02"]["mode"] == "pollution"

    res = client.post(
        "/api/dev/sim/event",
        json={"type": "offline", "node_id": "RIVER_NODE_03", "duration_seconds": 10},
    )
    assert res.status_code == 200
    assert client.get("/api/dev/sim/status").json()["nodes"]["RIVER_NODE_03"]["offline"] is True

    res = client.post("/api/dev/sim/reset", json={"clear_data": False})
    assert res.status_code == 200
    status = client.get("/api/dev/sim/status").json()
    assert all(node["mode"] == "normal" for node in status["nodes"].values())

    cleared = client.post("/api/dev/sim/clear")
    assert cleared.status_code == 200
    assert "cleared" in cleared.json()["message"]

    bad = client.post("/api/dev/sim/event", json={"type": "pollution", "node_id": "NOPE"})
    assert bad.status_code == 422
