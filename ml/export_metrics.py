"""Export every evaluation artefact the Covenant frontend renders.

Run this at the end of the training notebook (paste the whole file into a final
Colab cell) or, locally, as:

    python ml/export_metrics.py --data cs-training.csv --out model/model_metrics.json

Nothing here is estimated or hardcoded: every number is recomputed from the
held-out test split using the same seed, split and preprocessing as training.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from scipy.stats import ks_2samp
from xgboost import XGBClassifier

RANDOM_STATE = 42
LATE_COLS = [
    "NumberOfTime30-59DaysPastDueNotWorse",
    "NumberOfTimes90DaysLate",
    "NumberOfTime60-89DaysPastDueNotWorse",
]


def ks_stat(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    return float(ks_2samp(y_prob[y_true == 0], y_prob[y_true == 1]).statistic)


def row_metrics(name: str, y_true: np.ndarray, y_prob: np.ndarray) -> dict:
    preds = (y_prob >= 0.5).astype(int)
    return {
        "model": name,
        "auc": float(roc_auc_score(y_true, y_prob)),
        "pr_auc": float(average_precision_score(y_true, y_prob)),
        "ks": ks_stat(y_true, y_prob),
        "precision": float(precision_score(y_true, preds, zero_division=0)),
        "recall": float(recall_score(y_true, preds, zero_division=0)),
        "f1": float(f1_score(y_true, preds, zero_division=0)),
    }


def thin(values: np.ndarray, keep: int = 240) -> list[float]:
    if values.size <= keep:
        return [float(v) for v in values]
    idx = np.linspace(0, values.size - 1, keep).astype(int)
    return [float(v) for v in values[idx]]


def build(data_path: Path) -> dict:
    df = pd.read_csv(data_path, index_col=0)
    df = df[df["age"] > 0]
    df = df[(df[LATE_COLS] < 90).all(axis=1)]

    X = df.drop("SeriousDlqin2yrs", axis=1)
    y = df["SeriousDlqin2yrs"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=RANDOM_STATE
    )

    income_median = float(X_train["MonthlyIncome"].median())
    dependents_mode = float(X_train["NumberOfDependents"].mode()[0])
    for part in (X_train, X_test):
        part["MonthlyIncome"] = part["MonthlyIncome"].fillna(income_median)
        part["NumberOfDependents"] = part["NumberOfDependents"].fillna(dependents_mode)

    y_test_arr = y_test.to_numpy()
    scale_pos_weight = (y_train == 0).sum() / (y_train == 1).sum()

    dummy = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
    dummy_probs = dummy.predict_proba(X_test)[:, 1]

    scaler = StandardScaler()
    logreg = LogisticRegression(max_iter=1000, class_weight="balanced")
    logreg.fit(scaler.fit_transform(X_train), y_train)
    logreg_probs = logreg.predict_proba(scaler.transform(X_test))[:, 1]

    rf = RandomForestClassifier(
        n_estimators=300,
        max_depth=8,
        class_weight="balanced",
        random_state=RANDOM_STATE,
        n_jobs=-1,
    ).fit(X_train, y_train)
    rf_probs = rf.predict_proba(X_test)[:, 1]

    xgb = XGBClassifier(
        n_estimators=300,
        max_depth=4,
        learning_rate=0.03,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale_pos_weight,
        eval_metric="auc",
        random_state=RANDOM_STATE,
    ).fit(X_train, y_train)
    xgb_probs = xgb.predict_proba(X_test)[:, 1]

    final = CalibratedClassifierCV(xgb, method="isotonic", cv=3).fit(X_train, y_train)
    calib_probs = final.predict_proba(X_test)[:, 1]

    return assemble(
        X_train=X_train,
        X_test=X_test,
        y_test=y_test_arr,
        calib_probs=calib_probs,
        raw_probs=xgb_probs,
        comparison=[
            row_metrics("Dummy (majority class)", y_test_arr, dummy_probs),
            row_metrics("Logistic Regression", y_test_arr, logreg_probs),
            row_metrics("Random Forest", y_test_arr, rf_probs),
            row_metrics("XGBoost", y_test_arr, xgb_probs),
            row_metrics("XGBoost + isotonic calibration", y_test_arr, calib_probs),
        ],
        booster_model=xgb,
        income_median=income_median,
        dependents_mode=dependents_mode,
    )


def assemble(
    *,
    X_train,
    X_test,
    y_test,
    calib_probs,
    raw_probs,
    comparison,
    booster_model,
    income_median,
    dependents_mode,
) -> dict:
    """Shape the artefacts. Callable directly from the notebook."""
    y_test = np.asarray(y_test)
    calib_probs = np.asarray(calib_probs)
    raw_probs = np.asarray(raw_probs)

    fpr, tpr, _ = roc_curve(y_test, calib_probs)
    precision, recall, _ = precision_recall_curve(y_test, calib_probs)
    cal_true, cal_pred = calibration_curve(y_test, calib_probs, n_bins=10)
    raw_true, raw_pred = calibration_curve(y_test, raw_probs, n_bins=10)

    importances = booster_model.get_booster().get_score(importance_type="gain")
    total_gain = sum(importances.values()) or 1.0
    feature_importance = sorted(
        (
            {
                "feature": name,
                "gain": float(value),
                "share": float(value) / total_gain,
            }
            for name, value in importances.items()
        ),
        key=lambda item: item["gain"],
        reverse=True,
    )

    edges = np.linspace(0, 1, 41)
    hist_neg, _ = np.histogram(calib_probs[y_test == 0], bins=edges)
    hist_pos, _ = np.histogram(calib_probs[y_test == 1], bins=edges)

    quantiles = {}
    for column in X_train.columns:
        series = X_train[column]
        quantiles[column] = {
            "p01": float(series.quantile(0.01)),
            "p25": float(series.quantile(0.25)),
            "p50": float(series.quantile(0.50)),
            "p75": float(series.quantile(0.75)),
            "p99": float(series.quantile(0.99)),
        }

    return {
        "generated_with": "ml/export_metrics.py",
        "dataset": {
            "source": "Kaggle — Give Me Some Credit (cs-training.csv)",
            "rows_train": int(len(X_train)),
            "rows_test": int(len(X_test)),
            "base_rate": float(np.mean(y_test)),
            "income_median": income_median,
            "dependents_mode": dependents_mode,
        },
        "comparison": comparison,
        "roc": {"fpr": thin(fpr), "tpr": thin(tpr)},
        "pr": {"recall": thin(recall), "precision": thin(precision)},
        "calibration": {
            "calibrated": {"predicted": list(map(float, cal_pred)), "actual": list(map(float, cal_true))},
            "raw": {"predicted": list(map(float, raw_pred)), "actual": list(map(float, raw_true))},
        },
        "feature_importance": feature_importance,
        "score_distribution": {
            "edges": [float(e) for e in edges],
            "non_default": [int(v) for v in hist_neg],
            "default": [int(v) for v in hist_pos],
        },
        "feature_quantiles": quantiles,
        "test_scores": {
            "y_true": [int(v) for v in y_test],
            "probability": [round(float(p), 5) for p in calib_probs],
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("cs-training.csv"))
    parser.add_argument("--out", type=Path, default=Path("model/model_metrics.json"))
    args = parser.parse_args()

    payload = build(args.data)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload), encoding="utf-8")
    print(f"Wrote {args.out} ({args.out.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
