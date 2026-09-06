"""End-to-end checks against the real model artefacts."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import create_app

VALID = {
    "RevolvingUtilizationOfUnsecuredLines": 0.35,
    "age": 41,
    "NumberOfTime30-59DaysPastDueNotWorse": 0,
    "DebtRatio": 0.42,
    "MonthlyIncome": 6100,
    "NumberOfOpenCreditLinesAndLoans": 7,
    "NumberOfTimes90DaysLate": 0,
    "NumberRealEstateLoansOrLines": 1,
    "NumberOfTime60-89DaysPastDueNotWorse": 0,
    "NumberOfDependents": 2,
}


@pytest.fixture(scope="module")
def client():
    with TestClient(create_app()) as test_client:
        yield test_client


def test_health_reports_loaded_model(client):
    body = client.get("/api/health").json()
    assert body["model_loaded"] is True, body.get("detail")
    assert body["status"] == "ok"


def test_model_info_exposes_ten_features(client):
    body = client.get("/api/model").json()
    assert len(body["features"]) == 10
    assert body["thresholds"]["approve_below"] < body["thresholds"]["reject_at_or_above"]
    assert 0 < body["headline_metrics"]["auc"] <= 1


def test_score_returns_calibrated_probability_and_band(client):
    body = client.post("/api/score", json=VALID).json()
    assert 0.0 <= body["probability"] <= 1.0
    assert body["band"] in {"APPROVE", "REVIEW", "REJECT"}
    assert body["contributions"], "TreeSHAP contributions should be present"
    assert body["latency_ms"] > 0


def test_riskier_profile_scores_higher():
    with TestClient(create_app()) as client:
        safe = client.post(
            "/api/score",
            json={**VALID, "RevolvingUtilizationOfUnsecuredLines": 0.02, "age": 65},
        ).json()["probability"]
        risky = client.post(
            "/api/score",
            json={
                **VALID,
                "RevolvingUtilizationOfUnsecuredLines": 0.98,
                "NumberOfTimes90DaysLate": 3,
                "age": 24,
            },
        ).json()["probability"]
        assert risky > safe


def test_missing_income_falls_back_to_training_median(client):
    payload = {k: v for k, v in VALID.items() if k != "MonthlyIncome"}
    payload["MonthlyIncome"] = None
    body = client.post("/api/score", json=payload).json()
    info = client.get("/api/model").json()
    assert body["inputs_used"]["MonthlyIncome"] == info["imputation"]["MonthlyIncome"]


def test_out_of_range_input_is_rejected_cleanly(client):
    response = client.post("/api/score", json={**VALID, "age": 7})
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "invalid_input"
    assert any(item["field"].endswith("age") for item in body["error"]["details"])


def test_unknown_field_is_rejected(client):
    response = client.post("/api/score", json={**VALID, "creditScore": 700})
    assert response.status_code == 422


def test_policy_simulation_or_clear_absence(client):
    response = client.post("/api/policy/simulate", json={"lgd": 0.6, "nim": 0.05})
    if response.status_code == 404:
        assert response.json()["error"]["code"] == "metrics_unavailable"
    else:
        body = response.json()
        assert 0 < body["optimal_threshold"] < 1
        assert body["confusion"]["tp"] >= 0
