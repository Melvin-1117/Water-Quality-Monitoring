"""Built-in river sensor simulator.

Generates realistic readings for three monitoring nodes and posts them through
the exact same ingestion service an ESP32 uses (POST /api/readings). Supports
scripted anomalies (pollution ramp, offline blackout) for the live dashboard demo.
"""

from __future__ import annotations

import asyncio
import contextlib
import math
import random
import time
from dataclasses import dataclass

from app.core.config import settings
from app.core.timeutil import utcnow
from app.db.database import SessionLocal
from app.schemas import ReadingIn
from app.services import ingestion


@dataclass(frozen=True)
class NodeProfile:
    node_id: str
    ph: float
    dissolved_oxygen: float
    turbidity: float
    temperature: float


NODE_PROFILES: dict[str, NodeProfile] = {
    "RIVER_NODE_01": NodeProfile("RIVER_NODE_01", 7.25, 6.90, 12.0, 27.8),
    "RIVER_NODE_02": NodeProfile("RIVER_NODE_02", 7.05, 6.50, 16.0, 28.3),
    "RIVER_NODE_03": NodeProfile("RIVER_NODE_03", 7.10, 6.20, 19.0, 28.7),
}

# (ph, dissolved_oxygen, turbidity) targets for successive ticks of a pollution event.
POLLUTION_RAMP: list[tuple[float, float, float]] = [
    (6.95, 6.05, 24.0),
    (6.80, 5.75, 34.0),
    (6.55, 5.10, 45.0),
    (6.30, 4.40, 60.0),
    (6.05, 3.60, 75.0),
]
POLLUTION_HOLD: tuple[float, float, float] = (5.90, 3.20, 80.0)
RECOVERY_TICKS = 6

_rng = random.Random(20261220)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


@dataclass
class NodeSimState:
    profile: NodeProfile
    mode: str = "normal"  # normal | pollution | recovering | offline
    tick: int = 0
    duration_ticks: int | None = None
    last_pollution: tuple[float, float, float, float] = (7.05, 6.50, 16.0, 29.0)
    offline_until: float | None = None

    def reset(self) -> None:
        self.mode = "normal"
        self.tick = 0
        self.duration_ticks = None
        self.offline_until = None

    def begin_pollution(self, duration_ticks: int | None) -> None:
        self.mode = "pollution"
        self.tick = 0
        self.duration_ticks = duration_ticks
        self.offline_until = None

    def begin_offline(self, duration_seconds: float | None) -> None:
        self.mode = "offline"
        self.tick = 0
        self.duration_ticks = None
        self.offline_until = (
            time.monotonic() + duration_seconds if duration_seconds is not None else None
        )

    def resume(self) -> None:
        if self.mode == "offline":
            self.mode = "normal"
            self.tick = 0
            self.offline_until = None

    def start_recovery(self) -> None:
        if self.mode == "pollution":
            self.mode = "recovering"
            self.tick = 0
            self.duration_ticks = None

    def next_values(self, now_seconds: float) -> dict[str, float] | None:
        if self.mode == "offline":
            if self.offline_until is not None and time.monotonic() >= self.offline_until:
                self.resume()
            else:
                return None

        base = self.profile
        temp_bias = 0.3 * math.sin((now_seconds % 600.0) / 600.0 * 2.0 * math.pi)

        if self.mode == "pollution":
            if self.tick < len(POLLUTION_RAMP):
                ph, do, turb = POLLUTION_RAMP[self.tick]
            else:
                ph, do, turb = POLLUTION_HOLD
            temp = base.temperature + 1.6 + temp_bias
            self.last_pollution = (ph, do, turb, temp)
            self.tick += 1
            if self.duration_ticks is not None and self.tick >= self.duration_ticks:
                self.mode = "recovering"
                self.tick = 0
                self.duration_ticks = None
        elif self.mode == "recovering":
            progress = min(1.0, (self.tick + 1) / RECOVERY_TICKS)
            last_ph, last_do, last_turb, last_temp = self.last_pollution
            ph = last_ph + (base.ph - last_ph) * progress
            do = last_do + (base.dissolved_oxygen - last_do) * progress
            turb = last_turb + (base.turbidity - last_turb) * progress
            temp = last_temp + ((base.temperature + temp_bias) - last_temp) * progress
            self.tick += 1
            if self.tick >= RECOVERY_TICKS:
                self.mode = "normal"
                self.tick = 0
        else:
            ph = base.ph
            do = base.dissolved_oxygen
            turb = base.turbidity
            temp = base.temperature + temp_bias

        # Sensor noise
        ph += _rng.gauss(0.0, 0.03)
        do += _rng.gauss(0.0, 0.07)
        turb += _rng.gauss(0.0, max(0.4, turb * 0.015))
        temp += _rng.gauss(0.0, 0.05)

        return {
            "ph": round(_clamp(ph, 4.0, 10.0), 2),
            "dissolved_oxygen": round(_clamp(do, 0.5, 15.0), 2),
            "turbidity": round(_clamp(turb, 1.0, 500.0), 2),
            "temperature": round(_clamp(temp, 0.0, 45.0), 2),
            "source": "simulator",
        }


class Simulator:
    def __init__(self) -> None:
        self.interval_seconds = max(0.5, float(settings.sim_interval_seconds))
        self.states: dict[str, NodeSimState] = {
            profile.node_id: NodeSimState(profile=profile)
            for profile in NODE_PROFILES.values()
        }
        self.running = False
        self._task: asyncio.Task | None = None
        self.tick_count = 0
        self.autopilot = False
        self._demo_start_tick = 0
        self._demo_end_tick = 0
        self._demo_plan: dict[int, list[tuple[str, str, float | None]]] = {}

    # -- lifecycle ---------------------------------------------------------

    async def start(self) -> None:
        if self.running:
            return
        self.running = True
        self._task = asyncio.create_task(self._loop(), name="riverwatch-simulator")

    async def stop(self) -> None:
        self.running = False
        task, self._task = self._task, None
        if task is not None:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task

    async def _loop(self) -> None:
        try:
            while self.running:
                started = time.monotonic()
                self._advance_autopilot()
                now = utcnow()
                await asyncio.to_thread(self._run_tick_sync, now)
                self.tick_count += 1
                delay = max(0.05, self.interval_seconds - (time.monotonic() - started))
                await asyncio.sleep(delay)
        except asyncio.CancelledError:
            return

    def _run_tick_sync(self, now) -> None:
        now_seconds = now.timestamp()
        with SessionLocal() as db:
            for node_id, state in self.states.items():
                values = state.next_values(now_seconds)
                if values is None:
                    continue
                payload = ReadingIn(node_id=node_id, timestamp=now, **values)
                try:
                    ingestion.ingest_reading(db, payload)
                except Exception as exc:  # pragma: no cover - defensive logging
                    print(f"[simulator] ingest failed for {node_id}: {exc}")
            ingestion.refresh_offline_alerts(db, now)

    # -- scenario control --------------------------------------------------

    def trigger(
        self,
        event_type: str,
        node_id: str | None = None,
        duration_seconds: float | None = None,
    ) -> dict:
        if event_type == "reset":
            return self.reset(clear_data=False)

        if event_type == "recover":
            for state in self.states.values():
                if state.mode == "pollution":
                    state.start_recovery()
                elif state.mode == "offline":
                    state.resume()
            self.autopilot = False
            self._demo_plan = {}
            return {"ok": True, "message": "All nodes recovering to normal operation."}

        if not node_id or node_id not in self.states:
            raise ValueError("Unknown or missing node_id")

        state = self.states[node_id]
        if event_type == "pollution":
            ticks = None
            if duration_seconds is not None:
                ticks = max(1, math.ceil(duration_seconds / self.interval_seconds))
            state.begin_pollution(ticks)
            print(f"[simulator] pollution event started at {node_id}")
            return {"ok": True, "message": f"Pollution event started at {node_id}."}
        if event_type == "offline":
            seconds = duration_seconds if duration_seconds is not None else 30.0
            state.begin_offline(seconds)
            print(f"[simulator] {node_id} offline for {seconds:g}s")
            return {"ok": True, "message": f"{node_id} will stop reporting for {seconds:g} seconds."}
        raise ValueError(f"Unknown event type: {event_type}")

    def start_demo(self, clear_data: bool = True) -> dict:
        self.reset(clear_data=clear_data, keep_autopilot=True)
        self.autopilot = True
        self._demo_start_tick = self.tick_count
        interval = self.interval_seconds
        self._demo_plan = {
            # ~20 s of healthy streaming, then Node 03 drops offline for ~24 s
            10: [("offline", "RIVER_NODE_03", 12 * interval)],
            # ~48 s in, a pollution event ramps up at Node 02 for ~48 s, then recovers
            24: [("pollution", "RIVER_NODE_02", 24 * interval)],
        }
        self._demo_end_tick = 24 + 24 + RECOVERY_TICKS + 2
        print("[simulator] autopilot demo started")
        return {"ok": True, "message": "Autopilot demo started (~90 seconds)."}

    def reset(self, clear_data: bool = False, keep_autopilot: bool = False) -> dict:
        for state in self.states.values():
            state.reset()
        if not keep_autopilot:
            self.autopilot = False
            self._demo_plan = {}
        if clear_data:
            with SessionLocal() as db:
                ingestion.reset_data(db)
        message = "Simulator reset"
        if clear_data:
            message += " and demo data cleared"
        return {"ok": True, "message": message + "."}

    def _advance_autopilot(self) -> None:
        if not self.autopilot:
            return
        elapsed = self.tick_count - self._demo_start_tick
        for due in sorted(self._demo_plan.keys()):
            if elapsed >= due:
                for event_type, node_id, duration in self._demo_plan.pop(due):
                    with contextlib.suppress(ValueError):
                        self.trigger(event_type, node_id, duration)
        if elapsed > self._demo_end_tick:
            self.autopilot = False
            self._demo_plan = {}

    def status(self) -> dict:
        now_mono = time.monotonic()
        nodes = {}
        for node_id, state in self.states.items():
            remaining = (
                max(0.0, state.offline_until - now_mono)
                if state.mode == "offline" and state.offline_until is not None
                else None
            )
            nodes[node_id] = {
                "mode": state.mode,
                "offline": state.mode == "offline",
                "event_tick": state.tick,
                "offline_remaining_seconds": round(remaining, 1) if remaining is not None else None,
            }
        return {
            "running": self.running,
            "interval_seconds": self.interval_seconds,
            "tick": self.tick_count,
            "autopilot": self.autopilot,
            "nodes": nodes,
        }
