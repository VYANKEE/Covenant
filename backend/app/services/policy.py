"""Cost-sensitive policy search.

Given loss-given-default and net-interest-margin assumptions, sweep every
threshold over the *held-out test scores* exported from training and return the
threshold that minimises expected cost, plus the confusion matrix it produces.

Nothing here is simulated: it operates on the real out-of-sample predictions.
"""

from __future__ import annotations

import numpy as np

from ..core.errors import MetricsUnavailableError
from .registry import ModelRegistry, registry as default_registry

_MISSING = (
    "Held-out scores have not been exported yet. Run ml/export_metrics.py (or the "
    "export cell at the end of the notebook) to produce model/model_metrics.json."
)


def _test_scores(reg: ModelRegistry) -> tuple[np.ndarray, np.ndarray]:
    metrics = reg.metrics
    if not metrics or "test_scores" not in metrics:
        raise MetricsUnavailableError(_MISSING)

    scores = metrics["test_scores"]
    y_true = np.asarray(scores["y_true"], dtype=np.int8)
    probability = np.asarray(scores["probability"], dtype=np.float64)

    if y_true.shape != probability.shape or y_true.size == 0:
        raise MetricsUnavailableError("Exported test scores are malformed.")
    return y_true, probability


def confusion_at(y_true: np.ndarray, probability: np.ndarray, threshold: float) -> dict:
    predicted = probability >= threshold
    actual = y_true == 1

    tp = int(np.sum(predicted & actual))
    fp = int(np.sum(predicted & ~actual))
    fn = int(np.sum(~predicted & actual))
    tn = int(np.sum(~predicted & ~actual))

    positives = tp + fn
    negatives = tn + fp
    return {
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "tn": tn,
        "recall": tp / positives if positives else 0.0,
        "precision": tp / (tp + fp) if (tp + fp) else 0.0,
        "false_positive_rate": fp / negatives if negatives else 0.0,
        "accuracy": (tp + tn) / y_true.size,
        "approval_rate": float(np.mean(~predicted)),
    }


def optimise(
    lgd: float, nim: float, *, reg: ModelRegistry | None = None, grid: int = 300
) -> dict:
    """Sweep thresholds and return the cost-minimising operating point."""
    reg = reg or default_registry
    y_true, probability = _test_scores(reg)

    thresholds = np.linspace(0.01, 0.90, grid)
    predicted = probability[None, :] >= thresholds[:, None]
    actual = (y_true == 1)[None, :]

    false_negatives = np.sum(~predicted & actual, axis=1)
    false_positives = np.sum(predicted & ~actual, axis=1)
    costs = false_negatives * lgd + false_positives * nim

    best_index = int(np.argmin(costs))
    best_threshold = float(thresholds[best_index])

    naive_index = int(np.argmin(np.abs(thresholds - 0.5)))

    return {
        "lgd": lgd,
        "nim": nim,
        "cost_ratio": lgd / nim if nim else None,
        "optimal_threshold": best_threshold,
        "optimal_cost": float(costs[best_index]),
        "cost_at_half": float(costs[naive_index]),
        "cost_saved_vs_half": float(costs[naive_index] - costs[best_index]),
        "confusion": confusion_at(y_true, probability, best_threshold),
        "curve": [
            {"threshold": float(t), "cost": float(c)}
            for t, c in zip(thresholds[::3], costs[::3])
        ],
        "population": int(y_true.size),
        "base_rate": float(np.mean(y_true)),
    }


def evaluate_threshold(threshold: float, *, reg: ModelRegistry | None = None) -> dict:
    reg = reg or default_registry
    y_true, probability = _test_scores(reg)
    return confusion_at(y_true, probability, threshold)


def band_breakdown(
    approve_threshold: float,
    reject_threshold: float,
    *,
    reg: ModelRegistry | None = None,
) -> list[dict]:
    """Portfolio split across APPROVE / REVIEW / REJECT with realised default rates."""
    reg = reg or default_registry
    y_true, probability = _test_scores(reg)
    total = y_true.size

    bands = [
        ("APPROVE", probability < approve_threshold),
        ("REVIEW", (probability >= approve_threshold) & (probability < reject_threshold)),
        ("REJECT", probability >= reject_threshold),
    ]

    out = []
    for label, mask in bands:
        count = int(np.sum(mask))
        out.append(
            {
                "band": label,
                "count": count,
                "share": count / total if total else 0.0,
                "realised_default_rate": float(np.mean(y_true[mask])) if count else 0.0,
            }
        )
    return out
