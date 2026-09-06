"""Inference pipeline: raw application -> probability -> policy decision -> reasons.

The three stages are deliberately separate. Swapping the estimator only touches
`_predict_probability`; changing lending policy only touches `apply_policy`.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import numpy as np
import pandas as pd

from ..core.errors import ScoringError
from .features import FEATURES_BY_NAME
from .registry import ModelRegistry, registry as default_registry

logger = logging.getLogger(__name__)

APPROVE = "APPROVE"
REVIEW = "REVIEW"
REJECT = "REJECT"

BAND_COPY = {
    APPROVE: {
        "headline": "Approve",
        "summary": (
            "Modelled default risk sits below the approval cut-off. Straight-through "
            "processing is the cost-optimal action for this application."
        ),
    },
    REVIEW: {
        "headline": "Refer to review",
        "summary": (
            "Risk falls in the band where automated approval and automated decline "
            "carry comparable expected cost. A human underwriter should adjudicate."
        ),
    },
    REJECT: {
        "headline": "Decline",
        "summary": (
            "Expected loss from approving this application exceeds the margin it "
            "would earn under the configured cost assumptions."
        ),
    },
}


def build_frame(payload: dict[str, float], reg: ModelRegistry) -> pd.DataFrame:
    """Apply the exact preprocessing the model was trained with.

    Missing income / dependents are filled with the *training* median and mode
    that were persisted at fit time — using request-time statistics here would
    silently shift the model's operating point.
    """
    imputation = reg.imputation
    row: dict[str, float] = {}

    for name in reg.feature_order:
        value = payload.get(name)
        if value is None:
            if name not in imputation:
                raise ScoringError(f"'{name}' is required and has no training default.")
            value = imputation[name]
        row[name] = float(value)

    return pd.DataFrame([row], columns=reg.feature_order)


def _predict_probability(frame: pd.DataFrame, reg: ModelRegistry) -> float:
    try:
        proba = reg.model.predict_proba(frame)
    except Exception as exc:  # pragma: no cover - defensive
        logger.exception("predict_proba failed")
        raise ScoringError(f"The model could not score this application: {exc}") from exc

    value = float(np.asarray(proba)[0, 1])
    if not np.isfinite(value):
        raise ScoringError("The model returned a non-finite probability.")
    return value


def apply_policy(
    probability: float, approve_threshold: float, reject_threshold: float
) -> str:
    if probability < approve_threshold:
        return APPROVE
    if probability < reject_threshold:
        return REVIEW
    return REJECT


def _contributions(frame: pd.DataFrame, reg: ModelRegistry) -> list[dict[str, Any]]:
    """Exact TreeSHAP contributions, averaged over the calibration folds.

    Uses XGBoost's native `pred_contribs` so the serving image does not need the
    `shap` package. Returns [] when the estimator is not tree-based.
    """
    boosters = reg.boosters
    if not boosters:
        return []

    try:
        import xgboost as xgb

        matrix = xgb.DMatrix(frame, feature_names=list(frame.columns))
        stacked = [
            np.asarray(booster.predict(matrix, pred_contribs=True))[0]
            for booster in boosters
        ]
        averaged = np.mean(np.vstack(stacked), axis=0)
    except Exception as exc:  # pragma: no cover - explanation is best-effort
        logger.warning("Contribution computation skipped: %s", exc)
        return []

    # Last column is the bias/base term.
    values = averaged[:-1]
    total = float(np.sum(np.abs(values))) or 1.0

    items: list[dict[str, Any]] = []
    for name, contribution in zip(frame.columns, values):
        spec = FEATURES_BY_NAME.get(name)
        contribution = float(contribution)
        items.append(
            {
                "feature": name,
                "label": spec.label if spec else name,
                "value": float(frame.iloc[0][name]),
                "contribution": contribution,
                "share": abs(contribution) / total,
                "direction": "increases" if contribution > 0 else "decreases",
                "reason": (
                    (spec.reason_up if contribution > 0 else spec.reason_down)
                    if spec
                    else name
                ),
            }
        )

    items.sort(key=lambda item: abs(item["contribution"]), reverse=True)
    return items


def score_application(
    payload: dict[str, float],
    *,
    reg: ModelRegistry | None = None,
    explain: bool = True,
) -> dict[str, Any]:
    reg = reg or default_registry
    started = time.perf_counter()

    frame = build_frame(payload, reg)
    probability = _predict_probability(frame, reg)

    approve_threshold = reg.approve_threshold
    reject_threshold = reg.reject_threshold
    band = apply_policy(probability, approve_threshold, reject_threshold)

    contributions = _contributions(frame, reg) if explain else []
    drivers = [c for c in contributions if c["contribution"] > 0][:3]
    mitigants = [c for c in contributions if c["contribution"] < 0][:3]

    costs = reg.cost_assumptions
    lgd, nim = costs["lgd"], costs["nim"]
    expected_loss = probability * lgd
    expected_margin = (1 - probability) * nim

    return {
        "probability": probability,
        "band": band,
        "headline": BAND_COPY[band]["headline"],
        "summary": BAND_COPY[band]["summary"],
        "thresholds": {
            "approve_below": approve_threshold,
            "reject_at_or_above": reject_threshold,
        },
        "economics": {
            "lgd": lgd,
            "nim": nim,
            "expected_loss_per_unit": expected_loss,
            "expected_margin_per_unit": expected_margin,
            "net_expected_value_per_unit": expected_margin - expected_loss,
        },
        "drivers": drivers,
        "mitigants": mitigants,
        "contributions": contributions,
        "inputs_used": frame.iloc[0].to_dict(),
        "latency_ms": round((time.perf_counter() - started) * 1000, 2),
    }
