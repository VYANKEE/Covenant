"""Model registry: owns loading and holding the trained artefacts.

Everything that touches disk or the pickle lives here, so the rest of the service
can be reasoned about (and swapped) without knowing how the model was persisted.
"""

from __future__ import annotations

import json
import logging
import threading
from pathlib import Path
from typing import Any

from ..config import Settings, get_settings
from ..core.errors import ModelUnavailableError

logger = logging.getLogger(__name__)


class ModelRegistry:
    """Loads the calibrated estimator, its config, and optional eval artefacts."""

    def __init__(self, settings: Settings | None = None) -> None:
        self._settings = settings or get_settings()
        self._lock = threading.Lock()
        self._model: Any | None = None
        self._boosters: list[Any] | None = None
        self._config: dict[str, Any] | None = None
        self._metrics: dict[str, Any] | None = None
        self._load_error: str | None = None

    # ------------------------------------------------------------------ load

    def load(self) -> None:
        """Load artefacts once at startup. Never raises: failures are reported."""
        with self._lock:
            try:
                self._config = self._read_json(self._settings.config_path)
            except Exception as exc:  # pragma: no cover - config is tiny
                self._load_error = f"Could not read model_config.json: {exc}"
                logger.error(self._load_error)
                return

            try:
                import joblib

                self._model = joblib.load(self._settings.model_path)
                logger.info("Loaded model from %s", self._settings.model_path)
            except FileNotFoundError:
                self._load_error = (
                    f"Model file not found at {self._settings.model_path}. "
                    "Copy credit_risk_model.pkl into the model/ directory."
                )
                logger.error(self._load_error)
                return
            except Exception as exc:
                self._load_error = f"Could not deserialise the model: {exc}"
                logger.exception("Model load failed")
                return

            self._validate_model()
            self._boosters = self._collect_boosters()

            if self._settings.metrics_path.exists():
                try:
                    self._metrics = self._read_json(self._settings.metrics_path)
                    logger.info("Loaded evaluation artefacts")
                except Exception as exc:
                    logger.warning("Ignoring unreadable model_metrics.json: %s", exc)
            else:
                logger.info(
                    "No model_metrics.json found — evaluation endpoints will report "
                    "their absence instead of guessing."
                )

    @staticmethod
    def _read_json(path: Path) -> dict[str, Any]:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh)

    def _validate_model(self) -> None:
        """Fail loudly if the pickle does not match the declared feature contract."""
        expected = self.feature_order
        declared = getattr(self._model, "feature_names_in_", None)
        # numpy arrays are ambiguous in a boolean context, so test for None first.
        actual = [str(name) for name in declared] if declared is not None else []
        if actual and actual != expected:
            self._load_error = (
                "Feature order in model_config.json does not match the trained "
                f"estimator. Config: {expected}. Model: {actual}."
            )
            logger.error(self._load_error)
            self._model = None
            return

        if not hasattr(self._model, "predict_proba"):
            self._load_error = "Loaded object has no predict_proba(); it is not a classifier."
            logger.error(self._load_error)
            self._model = None

    def _collect_boosters(self) -> list[Any]:
        """Pull the underlying XGBoost boosters out of the calibration wrapper.

        Used for exact TreeSHAP contributions without adding the `shap` package to
        the serving image. Returns an empty list when the estimator is not
        tree-based, in which case explanations are simply omitted.
        """
        candidates = []
        calibrated = getattr(self._model, "calibrated_classifiers_", None)
        if calibrated:
            for member in calibrated:
                estimator = getattr(member, "estimator", None) or getattr(
                    member, "base_estimator", None
                )
                if estimator is not None:
                    candidates.append(estimator)
        else:
            candidates.append(self._model)

        boosters = []
        for estimator in candidates:
            getter = getattr(estimator, "get_booster", None)
            if callable(getter):
                try:
                    boosters.append(getter())
                except Exception:  # pragma: no cover
                    continue
        return boosters

    # ------------------------------------------------------------- accessors

    @property
    def is_ready(self) -> bool:
        return self._model is not None and self._config is not None

    @property
    def load_error(self) -> str | None:
        return self._load_error

    @property
    def model(self) -> Any:
        if self._model is None:
            raise ModelUnavailableError(
                self._load_error
                or "The scoring model is not loaded. Check the service logs."
            )
        return self._model

    @property
    def boosters(self) -> list[Any]:
        return self._boosters or []

    @property
    def config(self) -> dict[str, Any]:
        if self._config is None:
            raise ModelUnavailableError("model_config.json is not loaded.")
        return self._config

    @property
    def metrics(self) -> dict[str, Any] | None:
        return self._metrics

    @property
    def feature_order(self) -> list[str]:
        return list(self.config.get("feature_order", []))

    @property
    def approve_threshold(self) -> float:
        return float(self.config["approve_threshold"])

    @property
    def reject_threshold(self) -> float:
        return float(self.config["reject_threshold"])

    @property
    def imputation(self) -> dict[str, float]:
        return {
            "MonthlyIncome": float(self.config.get("income_median", 0.0)),
            "NumberOfDependents": float(self.config.get("dependents_mode", 0.0)),
        }

    @property
    def headline_metrics(self) -> dict[str, float]:
        return {
            "auc": float(self.config.get("test_auc", 0.0)),
            "pr_auc": float(self.config.get("test_pr_auc", 0.0)),
            "ks": float(self.config.get("test_ks", 0.0)),
        }

    @property
    def cost_assumptions(self) -> dict[str, float]:
        return {
            "lgd": float(self.config.get("cost_fn", 0.0)),
            "nim": float(self.config.get("cost_fp", 0.0)),
        }


registry = ModelRegistry()
