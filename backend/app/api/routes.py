"""HTTP surface of the inference service."""

from __future__ import annotations

import logging

from fastapi import APIRouter

from ..config import get_settings
from ..core.errors import MetricsUnavailableError
from ..schemas import (
    ApplicationIn,
    HealthOut,
    ModelInfoOut,
    PolicyRequest,
    ScoreOut,
)
from ..services import policy
from ..services.features import EXAMPLE_APPLICANTS, GROUP_ORDER, feature_catalogue
from ..services.registry import registry
from ..services.scoring import score_application

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api")


@router.get("/health", response_model=HealthOut, tags=["system"])
def health() -> HealthOut:
    settings = get_settings()
    return HealthOut(
        status="ok" if registry.is_ready else "degraded",
        model_loaded=registry.is_ready,
        metrics_loaded=registry.metrics is not None,
        version=settings.api_version,
        detail=registry.load_error,
    )


@router.get("/model", response_model=ModelInfoOut, tags=["model"])
def model_info() -> ModelInfoOut:
    settings = get_settings()
    estimator = type(registry.model).__name__
    base = registry.boosters
    estimator_label = (
        f"{estimator} (isotonic) over XGBoost — {len(base)} calibration folds"
        if base
        else estimator
    )

    return ModelInfoOut(
        name="Covenant Credit Decision Engine",
        version=settings.api_version,
        estimator=estimator_label,
        features=feature_catalogue(),
        groups=list(GROUP_ORDER),
        thresholds={
            "approve_below": registry.approve_threshold,
            "reject_at_or_above": registry.reject_threshold,
        },
        imputation=registry.imputation,
        headline_metrics=registry.headline_metrics,
        cost_assumptions=registry.cost_assumptions,
        examples=list(EXAMPLE_APPLICANTS),
        metrics_available=registry.metrics is not None,
    )


@router.get("/metrics", tags=["model"])
def metrics() -> dict:
    payload = registry.metrics
    if payload is None:
        raise MetricsUnavailableError(
            "Evaluation artefacts have not been exported yet. Run "
            "ml/export_metrics.py to generate model/model_metrics.json."
        )

    # The raw per-row scores are large and only needed server-side.
    trimmed = {key: value for key, value in payload.items() if key != "test_scores"}
    trimmed["bands"] = policy.band_breakdown(
        registry.approve_threshold, registry.reject_threshold
    )
    return trimmed


@router.post("/score", response_model=ScoreOut, tags=["inference"])
def score(application: ApplicationIn) -> ScoreOut:
    result = score_application(application.to_model_payload())
    return ScoreOut(**result)


@router.post("/policy/simulate", tags=["policy"])
def simulate_policy(request: PolicyRequest) -> dict:
    """Re-derive the cost-optimal threshold from real held-out predictions."""
    return policy.optimise(request.lgd, request.nim)
