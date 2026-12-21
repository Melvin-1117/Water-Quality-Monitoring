"""Threshold evaluation + prototype Water Quality Index.

The rule engine is intentionally transparent so the 20% review can explain every
decision. Later phases can swap the rule evaluation for an ML model without
changing the API or database contract.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import yaml

PARAMETERS: tuple[str, ...] = ("ph", "dissolved_oxygen", "turbidity", "temperature")
STATUS_NORMAL = "normal"
STATUS_WARNING = "warning"
STATUS_CRITICAL = "critical"

STATUS_TO_SEVERITY = {
    STATUS_WARNING: "medium",
    STATUS_CRITICAL: "high",
}

THRESHOLDS_FILE = Path(__file__).resolve().parents[1] / "core" / "thresholds.yaml"


@dataclass(frozen=True)
class ThresholdSpec:
    key: str
    label: str
    unit: str
    decimals: int
    min: float | None = None
    max: float | None = None
    warning_min: float | None = None
    warning_max: float | None = None

    def status(self, value: float) -> str:
        if (self.warning_min is not None and value < self.warning_min) or (
            self.warning_max is not None and value > self.warning_max
        ):
            return STATUS_CRITICAL
        if (self.min is not None and value < self.min) or (
            self.max is not None and value > self.max
        ):
            return STATUS_WARNING
        return STATUS_NORMAL

    def format_value(self, value: float) -> str:
        return f"{value:.{self.decimals}f}"

    def with_unit(self, value: float) -> str:
        number = self.format_value(value)
        return f"{number} {self.unit}" if self.unit else number

    def threshold_text(self) -> str:
        if self.min is not None and self.max is not None:
            text = f"{self.format_value(self.min)}–{self.format_value(self.max)}"
            return f"{text} {self.unit}".strip()
        if self.min is not None:
            return f"≥ {self.with_unit(self.min)}"
        if self.max is not None:
            return f"≤ {self.with_unit(self.max)}"
        return ""

    def violation_phrase(self, value: float) -> str:
        if self.min is not None and value < self.min:
            if self.max is not None:
                return (
                    f"{self.label} {self.with_unit(value)} is below the safe range "
                    f"({self.threshold_text()})"
                )
            return (
                f"{self.label} {self.with_unit(value)} is below the minimum safe level "
                f"({self.with_unit(self.min)})"
            )
        if self.max is not None and value > self.max:
            if self.min is not None:
                return (
                    f"{self.label} {self.with_unit(value)} is above the safe range "
                    f"({self.threshold_text()})"
                )
            return (
                f"{self.label} {self.with_unit(value)} is above the safe limit "
                f"({self.with_unit(self.max)})"
            )
        return f"{self.label} {self.with_unit(value)} is outside the normal range ({self.threshold_text()})"


@dataclass(frozen=True)
class ParameterResult:
    parameter: str
    label: str
    value: float
    status: str
    severity: str | None
    threshold_text: str
    message_phrase: str


@lru_cache
def load_thresholds() -> dict[str, ThresholdSpec]:
    raw = yaml.safe_load(THRESHOLDS_FILE.read_text(encoding="utf-8"))
    specs: dict[str, ThresholdSpec] = {}
    for key, cfg in raw["parameters"].items():
        specs[key] = ThresholdSpec(
            key=key,
            label=cfg["label"],
            unit=cfg.get("unit", "") or "",
            decimals=int(cfg.get("decimals", 1)),
            min=cfg.get("min"),
            max=cfg.get("max"),
            warning_min=cfg.get("warning_min"),
            warning_max=cfg.get("warning_max"),
        )
    return specs


def thresholds_payload() -> list[dict]:
    payload = []
    for key in PARAMETERS:
        spec = load_thresholds()[key]
        payload.append(
            {
                "key": spec.key,
                "label": spec.label,
                "unit": spec.unit,
                "decimals": spec.decimals,
                "min": spec.min,
                "max": spec.max,
                "warning_min": spec.warning_min,
                "warning_max": spec.warning_max,
                "threshold_text": spec.threshold_text(),
            }
        )
    return payload


def evaluate_parameter(parameter: str, value: float) -> ParameterResult:
    spec = load_thresholds()[parameter]
    status = spec.status(value)
    return ParameterResult(
        parameter=parameter,
        label=spec.label,
        value=value,
        status=status,
        severity=STATUS_TO_SEVERITY.get(status),
        threshold_text=spec.threshold_text(),
        message_phrase=spec.violation_phrase(value) if status != STATUS_NORMAL else "",
    )


def evaluate_reading(values: dict[str, float]) -> dict[str, ParameterResult]:
    return {param: evaluate_parameter(param, float(values[param])) for param in PARAMETERS}


# ---------------------------------------------------------------------------
# Prototype WQI (0–100, higher is better). Weighted sub-index method adapted
# for the four core parameters; described as a prototype in the report.
# ---------------------------------------------------------------------------

WQI_WEIGHTS = {
    "dissolved_oxygen": 0.35,
    "ph": 0.25,
    "turbidity": 0.25,
    "temperature": 0.15,
}


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, value))


def _score_ph(ph: float) -> float:
    if 6.5 <= ph <= 8.5:
        return 100.0
    distance = (6.5 - ph) if ph < 6.5 else (ph - 8.5)
    return _clamp(100.0 - distance * 40.0)


def _score_do(do: float) -> float:
    return _clamp(do / 6.0 * 100.0)


def _score_turbidity(turbidity: float) -> float:
    if turbidity <= 10.0:
        return 100.0
    return _clamp(100.0 - (turbidity - 10.0) * (100.0 / 90.0))


def _score_temperature(temperature: float) -> float:
    if 15.0 <= temperature <= 30.0:
        return 100.0
    distance = (15.0 - temperature) if temperature < 15.0 else (temperature - 30.0)
    return _clamp(100.0 - distance * 8.0)


def compute_wqi(values: dict[str, float]) -> float:
    scores = {
        "ph": _score_ph(float(values["ph"])),
        "dissolved_oxygen": _score_do(float(values["dissolved_oxygen"])),
        "turbidity": _score_turbidity(float(values["turbidity"])),
        "temperature": _score_temperature(float(values["temperature"])),
    }
    total = sum(scores[key] * WQI_WEIGHTS[key] for key in WQI_WEIGHTS)
    return round(_clamp(total), 1)


def wqi_category(wqi: float) -> str:
    if wqi >= 90:
        return "Excellent"
    if wqi >= 70:
        return "Good"
    if wqi >= 50:
        return "Fair"
    if wqi >= 30:
        return "Poor"
    return "Very poor"
