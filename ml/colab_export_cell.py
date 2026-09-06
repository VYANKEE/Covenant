# ---------------------------------------------------------------------------
# Paste this as the LAST cell of the training notebook, after everything has run.
# It reuses the objects already in memory (no retraining) and writes the
# evaluation artefacts the Covenant web app renders, then downloads them.
# Drop the resulting model_metrics.json into CreditRisk/model/.
# ---------------------------------------------------------------------------

import json

import numpy as np
from sklearn.calibration import calibration_curve
from sklearn.metrics import (
    average_precision_score,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from scipy.stats import ks_2samp


def _ks(y_true, y_prob):
    return float(ks_2samp(y_prob[y_true == 0], y_prob[y_true == 1]).statistic)


def _row(name, y_true, y_prob):
    preds = (y_prob >= 0.5).astype(int)
    return {
        "model": name,
        "auc": float(roc_auc_score(y_true, y_prob)),
        "pr_auc": float(average_precision_score(y_true, y_prob)),
        "ks": _ks(y_true, y_prob),
        "precision": float(precision_score(y_true, preds, zero_division=0)),
        "recall": float(recall_score(y_true, preds, zero_division=0)),
        "f1": float(f1_score(y_true, preds, zero_division=0)),
    }


def _thin(values, keep=240):
    values = np.asarray(values)
    if values.size <= keep:
        return [float(v) for v in values]
    idx = np.linspace(0, values.size - 1, keep).astype(int)
    return [float(v) for v in values[idx]]


y_true = np.asarray(y_test)

fpr, tpr, _ = roc_curve(y_true, calib_probs)
prec, rec, _ = precision_recall_curve(y_true, calib_probs)
cal_true, cal_pred = calibration_curve(y_true, calib_probs, n_bins=10)
raw_true, raw_pred = calibration_curve(y_true, best_probs, n_bins=10)

gain = best_xgb.get_booster().get_score(importance_type="gain")
total_gain = sum(gain.values()) or 1.0

edges = np.linspace(0, 1, 41)
hist_neg, _ = np.histogram(calib_probs[y_true == 0], bins=edges)
hist_pos, _ = np.histogram(calib_probs[y_true == 1], bins=edges)

metrics_payload = {
    "generated_with": "notebook export cell",
    "dataset": {
        "source": "Kaggle - Give Me Some Credit (cs-training.csv)",
        "rows_train": int(len(X_train)),
        "rows_test": int(len(X_test)),
        "base_rate": float(np.mean(y_true)),
        "income_median": float(INCOME_MEDIAN),
        "dependents_mode": float(DEPENDENTS_MODE),
    },
    "comparison": [
        _row("Dummy (majority class)", y_true, dummy_probs),
        _row("Logistic Regression", y_true, logreg_probs),
        _row("Random Forest", y_true, rf_probs),
        _row("XGBoost", y_true, xgb_probs),
        _row("Tuned XGBoost", y_true, best_probs),
        _row("XGBoost + isotonic calibration", y_true, calib_probs),
    ],
    "roc": {"fpr": _thin(fpr), "tpr": _thin(tpr)},
    "pr": {"recall": _thin(rec), "precision": _thin(prec)},
    "calibration": {
        "calibrated": {
            "predicted": [float(v) for v in cal_pred],
            "actual": [float(v) for v in cal_true],
        },
        "raw": {
            "predicted": [float(v) for v in raw_pred],
            "actual": [float(v) for v in raw_true],
        },
    },
    "feature_importance": sorted(
        (
            {"feature": k, "gain": float(v), "share": float(v) / total_gain}
            for k, v in gain.items()
        ),
        key=lambda item: item["gain"],
        reverse=True,
    ),
    "score_distribution": {
        "edges": [float(e) for e in edges],
        "non_default": [int(v) for v in hist_neg],
        "default": [int(v) for v in hist_pos],
    },
    "feature_quantiles": {
        column: {
            "p01": float(X_train[column].quantile(0.01)),
            "p25": float(X_train[column].quantile(0.25)),
            "p50": float(X_train[column].quantile(0.50)),
            "p75": float(X_train[column].quantile(0.75)),
            "p99": float(X_train[column].quantile(0.99)),
        }
        for column in X_train.columns
    },
    "test_scores": {
        "y_true": [int(v) for v in y_true],
        "probability": [round(float(p), 5) for p in calib_probs],
    },
}

with open("model_metrics.json", "w") as fh:
    json.dump(metrics_payload, fh)

print("rows:", metrics_payload["dataset"]["rows_test"])
print("calibrated AUC:", round(metrics_payload["comparison"][-1]["auc"], 4))

from google.colab import files

files.download("model_metrics.json")
