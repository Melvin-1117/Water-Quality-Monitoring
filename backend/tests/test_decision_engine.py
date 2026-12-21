from app.services.decision_engine import (
    compute_wqi,
    evaluate_parameter,
    evaluate_reading,
    thresholds_payload,
    wqi_category,
)


def test_threshold_band_statuses():
    assert evaluate_parameter("ph", 7.2).status == "normal"
    assert evaluate_parameter("ph", 6.3).status == "warning"
    assert evaluate_parameter("ph", 5.8).status == "critical"
    assert evaluate_parameter("ph", 9.2).status == "critical"

    assert evaluate_parameter("dissolved_oxygen", 6.0).status == "normal"
    assert evaluate_parameter("dissolved_oxygen", 4.5).status == "warning"
    assert evaluate_parameter("dissolved_oxygen", 3.2).status == "critical"
    assert evaluate_parameter("dissolved_oxygen", 4.5).severity == "medium"
    assert evaluate_parameter("dissolved_oxygen", 3.2).severity == "high"

    assert evaluate_parameter("turbidity", 20).status == "normal"
    assert evaluate_parameter("turbidity", 25).status == "normal"
    assert evaluate_parameter("turbidity", 30).status == "warning"
    assert evaluate_parameter("turbidity", 60).status == "critical"

    assert evaluate_parameter("temperature", 28).status == "normal"
    assert evaluate_parameter("temperature", 33).status == "warning"
    assert evaluate_parameter("temperature", 36).status == "critical"


def test_alert_message_contains_value_and_limit():
    result = evaluate_parameter("turbidity", 60)
    assert "60.0 NTU" in result.message_phrase
    assert "25.0 NTU" in result.message_phrase
    assert result.threshold_text == "≤ 25.0 NTU"


def test_wqi_clean_water_is_high_and_polluted_is_lower():
    clean = {"ph": 7.2, "dissolved_oxygen": 6.9, "turbidity": 12.0, "temperature": 28.0}
    polluted = {"ph": 5.9, "dissolved_oxygen": 3.2, "turbidity": 81.0, "temperature": 29.9}
    clean_wqi = compute_wqi(clean)
    polluted_wqi = compute_wqi(polluted)
    assert 90 <= clean_wqi <= 100
    assert polluted_wqi < 70
    assert wqi_category(clean_wqi) == "Excellent"
    assert wqi_category(0) == "Very poor"


def test_evaluate_reading_covers_all_parameters():
    evals = evaluate_reading(
        {"ph": 7.0, "dissolved_oxygen": 7.0, "turbidity": 10.0, "temperature": 28.0}
    )
    assert set(evals) == {"ph", "dissolved_oxygen", "turbidity", "temperature"}
    assert all(item.status == "normal" for item in evals.values())
    assert len(thresholds_payload()) == 4
