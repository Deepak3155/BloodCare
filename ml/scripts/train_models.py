#!/usr/bin/env python3
"""
BloodCare Production Model Trainer
Trains and exports:
  1. ml/models/demand_model.joblib  (GradientBoostingRegressor)
  2. ml/models/donor_model.joblib   (LogisticRegression, balanced)
  3. ml/models/metrics.json         (Evaluation summary)
"""

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    r2_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

SEED = 42
ML_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ML_ROOT / "data"
MODELS_DIR = ML_ROOT / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)


def smape(y_true, y_pred) -> float:
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    denom = np.abs(y_true) + np.abs(y_pred)
    mask = denom != 0
    return float(np.mean(2.0 * np.abs(y_pred[mask] - y_true[mask]) / denom[mask]) * 100.0)


def train_demand_model() -> dict:
    csv_path = DATA_DIR / "demand.csv"
    df = pd.read_csv(csv_path)

    # Normalize target column name if needed
    if "unit_required" in df.columns and "units_required" not in df.columns:
        df = df.rename(columns={"unit_required": "units_required"})

    df["date"] = pd.to_datetime(df["date"], dayfirst=True, errors="coerce")
    df = df.dropna(subset=["date", "units_required"]).sort_values("date").reset_index(drop=True)
    df["dayofweek"] = df["date"].dt.dayofweek

    numeric_features = [
        "previous_day_prediction",
        "previous_week_demand",
        "available_units",
        "expiry_units",
        "dayofweek",
    ]
    categorical_features = [
        "hospital_id",
        "blood_group",
        "blood_component",
        "area",
        "month",
    ]
    feature_cols = numeric_features + categorical_features

    # Chronological 80/20 split (no leakage)
    split_idx = int(len(df) * 0.8)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]

    X_train, y_train = train_df[feature_cols], train_df["units_required"].astype(float)
    X_test, y_test = test_df[feature_cols], test_df["units_required"].astype(float)

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "numeric",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="median")),
                    ("scaler", StandardScaler()),
                ]),
                numeric_features,
            ),
            (
                "categorical",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="most_frequent")),
                    ("encoder", OneHotEncoder(handle_unknown="ignore")),
                ]),
                categorical_features,
            ),
        ]
    )

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", GradientBoostingRegressor(random_state=SEED)),
    ])

    pipeline.fit(X_train, y_train)
    preds = np.clip(pipeline.predict(X_test), 0, None)

    metrics = {
        "model": "GradientBoostingRegressor",
        "train_records": int(len(X_train)),
        "test_records": int(len(X_test)),
        "MAE": round(float(mean_absolute_error(y_test, preds)), 4),
        "RMSE": round(float(np.sqrt(mean_squared_error(y_test, preds))), 4),
        "sMAPE": round(smape(y_test, preds), 4),
        "R2": round(float(r2_score(y_test, preds)), 4),
    }

    joblib.dump(pipeline, MODELS_DIR / "demand_model.joblib")
    print(f"[OK] Saved demand_model.joblib | R2={metrics['R2']} RMSE={metrics['RMSE']} MAE={metrics['MAE']}")
    return metrics


def train_donor_model() -> dict:
    csv_path = DATA_DIR / "donor_recipient_matching_dataset.csv"
    df = pd.read_csv(csv_path)

    categorical_features = [
        "donor_blood_group",
        "recipient_blood_group",
    ]
    numeric_features = [
        "donor_age_years",
        "hemoglobin_g_dl",
        "recency_months",
        "frequency_total_donations",
        "distance_km",
        "eligible_by_sample_rule",
        "blood_group_compatible",
    ]
    feature_cols = categorical_features + numeric_features
    target_col = "historical_donation_response"

    train_df = df[df["split"] == "train"]
    test_df = df[df["split"] == "test"]

    X_train, y_train = train_df[feature_cols], train_df[target_col].astype(int)
    X_test, y_test = test_df[feature_cols], test_df[target_col].astype(int)

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "numeric",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="median")),
                    ("scaler", StandardScaler()),
                ]),
                numeric_features,
            ),
            (
                "categorical",
                Pipeline([
                    ("imputer", SimpleImputer(strategy="most_frequent")),
                    ("encoder", OneHotEncoder(handle_unknown="ignore")),
                ]),
                categorical_features,
            ),
        ]
    )

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("classifier", LogisticRegression(max_iter=2000, class_weight="balanced", random_state=SEED)),
    ])

    pipeline.fit(X_train, y_train)
    preds = pipeline.predict(X_test)
    probs = pipeline.predict_proba(X_test)[:, 1]

    metrics = {
        "model": "LogisticRegression (balanced)",
        "train_records": int(len(X_train)),
        "test_records": int(len(X_test)),
        "Accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "Precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
        "Recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
        "F1": round(float(f1_score(y_test, preds, zero_division=0)), 4),
        "ROC_AUC": round(float(roc_auc_score(y_test, probs)), 4),
    }

    joblib.dump(pipeline, MODELS_DIR / "donor_model.joblib")
    print(f"[OK] Saved donor_model.joblib  | Recall={metrics['Recall']} F1={metrics['F1']} ROC-AUC={metrics['ROC_AUC']}")
    return metrics


def main():
    demand_metrics = train_demand_model()
    donor_metrics = train_donor_model()

    report = {
        "demand_forecasting": demand_metrics,
        "donor_availability": donor_metrics,
    }
    metrics_path = MODELS_DIR / "metrics.json"
    metrics_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"[OK] Saved metrics report to {metrics_path}")


if __name__ == "__main__":
    main()