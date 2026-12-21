#!/usr/bin/env python3
"""
BloodCare ML Microservice (FastAPI)
Endpoints:
  GET  /health
  GET  /metrics
  POST /predict/demand
  POST /predict/donor-availability
  POST /predict/rank-donors
"""

import json
import math
from pathlib import Path
from typing import List, Optional

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ML_ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ML_ROOT / "models"

app = FastAPI(title="BloodCare ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

demand_model = None
donor_model = None
saved_metrics = {}


@app.on_event("startup")
def load_artifacts():
    global demand_model, donor_model, saved_metrics
    demand_path = MODELS_DIR / "demand_model.joblib"
    donor_path = MODELS_DIR / "donor_model.joblib"
    metrics_path = MODELS_DIR / "metrics.json"

    if demand_path.exists():
        demand_model = joblib.load(demand_path)
    if donor_path.exists():
        donor_model = joblib.load(donor_path)
    if metrics_path.exists():
        saved_metrics = json.loads(metrics_path.read_text(encoding="utf-8"))


# ---------- Request Schemas ----------

class DemandRequest(BaseModel):
    hospital_id: str = "HOSP-GGM-001"
    blood_group: str = "O+"
    blood_component: str = "PRBC"
    area: str = "Gurugram"
    month: str = "September"
    dayofweek: int = Field(ge=0, le=6, default=2)
    previous_day_prediction: float = 12.0
    previous_week_demand: float = 80.0
    available_units: float = 20.0
    expiry_units: float = 2.0


class DonorFeatureInput(BaseModel):
    donor_id: Optional[str] = None
    donor_blood_group: str = "O+"
    recipient_blood_group: str = "O+"
    donor_age_years: float = 28.0
    hemoglobin_g_dl: float = 14.0
    recency_months: float = 4.0
    frequency_total_donations: int = 3
    distance_km: Optional[float] = None
    donor_lat: Optional[float] = None
    donor_lon: Optional[float] = None
    eligible_by_sample_rule: int = 1
    blood_group_compatible: int = 1


class RankDonorsRequest(BaseModel):
    hospital_lat: Optional[float] = None
    hospital_lon: Optional[float] = None
    max_radius_km: float = 25.0
    top_k: int = 5
    donors: List[DonorFeatureInput]


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return 2 * r * math.asin(math.sqrt(a))


# ---------- Endpoints ----------

@app.get("/health")
def health():
    return {
        "status": "ok",
        "demand_model_loaded": demand_model is not None,
        "donor_model_loaded": donor_model is not None,
    }


@app.get("/metrics")
def get_metrics():
    return saved_metrics


@app.post("/predict/demand")
def predict_demand(payload: DemandRequest):
    if demand_model is None:
        raise HTTPException(status_code=503, detail="Demand model not loaded. Run train_models.py first.")

    row = pd.DataFrame([payload.model_dump()])
    pred = float(max(0.0, demand_model.predict(row)[0]))
    shortage = max(0.0, pred - payload.available_units)

    return {
        "predicted_units_required": round(pred, 2),
        "available_units": payload.available_units,
        "estimated_shortage": round(shortage, 2),
        "status": "SHORTAGE_RISK" if shortage > 0 else "SUFFICIENT",
    }


@app.post("/predict/donor-availability")
def predict_donor_availability(payload: DonorFeatureInput):
    if donor_model is None:
        raise HTTPException(status_code=503, detail="Donor model not loaded. Run train_models.py first.")

    distance = payload.distance_km if payload.distance_km is not None else 5.0
    row = pd.DataFrame([{
        "donor_blood_group": payload.donor_blood_group,
        "recipient_blood_group": payload.recipient_blood_group,
        "donor_age_years": payload.donor_age_years,
        "hemoglobin_g_dl": payload.hemoglobin_g_dl,
        "recency_months": payload.recency_months,
        "frequency_total_donations": payload.frequency_total_donations,
        "distance_km": distance,
        "eligible_by_sample_rule": payload.eligible_by_sample_rule,
        "blood_group_compatible": payload.blood_group_compatible,
    }])

    prob = float(donor_model.predict_proba(row)[0][1])
    return {
        "donor_id": payload.donor_id,
        "availability_probability": round(prob, 4),
        "likely_available": prob >= 0.5,
    }


@app.post("/predict/rank-donors")
def rank_donors(payload: RankDonorsRequest):
    if donor_model is None:
        raise HTTPException(status_code=503, detail="Donor model not loaded. Run train_models.py first.")

    scored = []
    for d in payload.donors:
        if d.distance_km is not None:
            dist = float(d.distance_km)
        elif (
            payload.hospital_lat is not None
            and payload.hospital_lon is not None
            and d.donor_lat is not None
            and d.donor_lon is not None
        ):
            dist = haversine_km(payload.hospital_lat, payload.hospital_lon, d.donor_lat, d.donor_lon)
        else:
            dist = payload.max_radius_km

        if dist > payload.max_radius_km:
            continue

        row = pd.DataFrame([{
            "donor_blood_group": d.donor_blood_group,
            "recipient_blood_group": d.recipient_blood_group,
            "donor_age_years": d.donor_age_years,
            "hemoglobin_g_dl": d.hemoglobin_g_dl,
            "recency_months": d.recency_months,
            "frequency_total_donations": d.frequency_total_donations,
            "distance_km": dist,
            "eligible_by_sample_rule": d.eligible_by_sample_rule,
            "blood_group_compatible": d.blood_group_compatible,
        }])

        ml_prob = float(donor_model.predict_proba(row)[0][1])
        proximity_score = max(0.0, 1.0 - (dist / max(payload.max_radius_km, 1.0)))
        combined_score = 0.6 * ml_prob + 0.4 * proximity_score

        scored.append({
            "donor_id": d.donor_id,
            "donor_blood_group": d.donor_blood_group,
            "distance_km": round(dist, 2),
            "availability_probability": round(ml_prob, 4),
            "combined_score": round(combined_score, 4),
        })

    scored.sort(key=lambda x: x["combined_score"], reverse=True)
    return {
        "total_within_radius": len(scored),
        "ranked_donors": scored[: payload.top_k],
    }