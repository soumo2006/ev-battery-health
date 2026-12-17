import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import joblib
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq
from pydantic import BaseModel, Field, field_validator

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

MODEL_PATH = BASE_DIR / "ev_soh_model.pkl"
if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model file not found at {MODEL_PATH}")

bundle = joblib.load(MODEL_PATH)
model = bundle["model"]
model_columns: List[str] = list(bundle["columns"])

# Extract exact vehicle_model categories learned during training
VEHICLE_MODELS: List[str] = [
    col.replace("vehicle_model_", "", 1)
    for col in model_columns
    if col.startswith("vehicle_model_")
]

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
groq_client: Optional[Groq] = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

app = FastAPI(
    title="VoltDoom EV Telemetry & Survival API",
    description="Predictive EV Battery Survival & Buyer Intelligence HUD Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TelemetryInput(BaseModel):
    vehicle_model: str = Field(..., description="Vehicle archetype matching model columns")
    pack_capacity_kwh: float = Field(..., gt=0, le=300, description="Battery pack capacity in kWh")
    claimed_range_km: float = Field(350.0, gt=0, le=1500, description="Claimed OEM range in km")
    battery_age_days: int = Field(..., ge=0, le=10000, description="Vehicle/battery age in days")
    cycle_count: int = Field(..., ge=0, le=20000, description="Total charge cycles")
    avg_daily_distance_km: float = Field(..., ge=0, le=2000, description="Average daily driving distance in km")
    fast_charge_ratio: float = Field(..., ge=0.0, le=1.0, description="DC fast-charge ratio (0.0 to 1.0)")
    avg_ambient_temp_c: float = Field(..., ge=-40.0, le=65.0, description="Average ambient temperature in °C")
    service_count: int = Field(..., ge=0, le=100, description="Scheduled BMS & battery health checkups")

    @field_validator("vehicle_model")
    @classmethod
    def validate_vehicle_model(cls, value: str) -> str:
        if value not in VEHICLE_MODELS:
            raise ValueError(f"vehicle_model must be one of: {', '.join(VEHICLE_MODELS)}")
        return value


def compute_verdict(predicted_soh: float) -> Dict[str, Any]:
    if predicted_soh >= 85.0:
        return {
            "risk_level": "Low",
            "verdict": "BUY",
            "verdict_detail": "NOMINAL CELL INTEGRITY",
            "is_below_eol": False,
        }
    elif predicted_soh >= 75.0:
        return {
            "risk_level": "Moderate",
            "verdict": "NEGOTIATE",
            "verdict_detail": "MODERATE CAPACITY FADE",
            "is_below_eol": False,
        }
    elif predicted_soh >= 70.0:
        return {
            "risk_level": "High",
            "verdict": "AVOID / CRITICAL",
            "verdict_detail": "APPROACHING 70% EOL CLIFF",
            "is_below_eol": False,
        }
    else:
        return {
            "risk_level": "High",
            "verdict": "AVOID / DOOMSDAY CLIFF",
            "verdict_detail": "BELOW 70% END-OF-LIFE THRESHOLD",
            "is_below_eol": True,
        }


def predict_ev_metrics(user_input: dict, claimed_range_km: float = 350.0) -> dict:
    """Runs ML model for SoH and calculates Real-World Range & Remaining Useful Life."""
    df_input = pd.DataFrame([user_input])
    df_encoded = pd.get_dummies(df_input)
    df_encoded = df_encoded.reindex(columns=model_columns, fill_value=0)

    # Predict State of Health (SoH %)
    raw_pred = float(model.predict(df_encoded)[0])
    predicted_soh = round(max(0.0, min(100.0, raw_pred)), 1)

    # Real-World Range Calculation
    real_world_range = round((predicted_soh / 100.0) * claimed_range_km)
    range_loss_km = round(claimed_range_km - real_world_range)
    range_retention_pct = round((real_world_range / claimed_range_km) * 100.0, 1) if claimed_range_km > 0 else 0.0

    # Remaining Useful Life (Industry Standard: 70% SoH = Battery End-of-Life)
    usable_health_left = round(max(0.0, predicted_soh - 70.0), 1)
    remaining_years = round((usable_health_left / 30.0) * 8.0, 1)
    remaining_km = round((usable_health_left / 30.0) * 160000)

    verdict_info = compute_verdict(predicted_soh)

    return {
        "predicted_soh": predicted_soh,
        "risk_level": verdict_info["risk_level"],
        "verdict": verdict_info["verdict"],
        "verdict_detail": verdict_info["verdict_detail"],
        "is_below_eol": verdict_info["is_below_eol"],
        "eol_threshold": 70.0,
        "usable_health_left": usable_health_left,
        "real_world_range": real_world_range,
        "claimed_range": round(claimed_range_km),
        "range_loss_km": range_loss_km,
        "range_retention_pct": range_retention_pct,
        "remaining_years": remaining_years,
        "remaining_km": remaining_km,
    }


def parse_ai_sections(markdown_text: str) -> List[Dict[str, Any]]:
    """Parses the 6 structured markdown headings from Groq output into structured sections."""
    sections: List[Dict[str, Any]] = []
    pattern = re.compile(r"^##\s+(.+)$", re.MULTILINE)
    matches = list(pattern.finditer(markdown_text))

    for i, match in enumerate(matches):
        heading = match.group(1).strip()
        start = match.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(markdown_text)
        body = markdown_text[start:end].strip()
        bullets = []
        for line in body.splitlines():
            cleaned = line.strip()
            if cleaned.startswith(("- ", "* ", "• ")):
                bullets.append(cleaned[2:].strip())
            elif cleaned:
                bullets.append(cleaned)
        sections.append({"title": heading, "bullets": bullets})

    return sections


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "online",
        "model_loaded": model is not None,
        "has_scaler": False,
        "feature_count": len(model_columns),
        "vehicle_models": VEHICLE_MODELS,
        "groq_configured": groq_client is not None,
    }


@app.get("/api/metadata")
def get_metadata() -> Dict[str, Any]:
    return {
        "vehicle_models": VEHICLE_MODELS,
        "model_columns": model_columns,
        "eol_threshold": 70.0,
    }


@app.post("/api/predict")
def predict_endpoint(payload: TelemetryInput) -> Dict[str, Any]:
    user_input = {
        "vehicle_model": payload.vehicle_model,
        "pack_capacity_kwh": payload.pack_capacity_kwh,
        "battery_age_days": payload.battery_age_days,
        "cycle_count": payload.cycle_count,
        "avg_daily_distance_km": payload.avg_daily_distance_km,
        "fast_charge_ratio": payload.fast_charge_ratio,
        "avg_ambient_temp_c": payload.avg_ambient_temp_c,
        "service_count": payload.service_count,
    }
    return predict_ev_metrics(user_input, payload.claimed_range_km)


@app.post("/api/suggest")
def suggest_endpoint(payload: TelemetryInput) -> Dict[str, Any]:
    if groq_client is None:
        raise HTTPException(
            status_code=503,
            detail="GROQ_API_KEY is not configured in .env. Please add a valid key to enable AI Diagnostic Briefs.",
        )

    user_input = {
        "vehicle_model": payload.vehicle_model,
        "pack_capacity_kwh": payload.pack_capacity_kwh,
        "battery_age_days": payload.battery_age_days,
        "cycle_count": payload.cycle_count,
        "avg_daily_distance_km": payload.avg_daily_distance_km,
        "fast_charge_ratio": payload.fast_charge_ratio,
        "avg_ambient_temp_c": payload.avg_ambient_temp_c,
        "service_count": payload.service_count,
    }

    metrics = predict_ev_metrics(user_input, payload.claimed_range_km)
    age_years = round(payload.battery_age_days / 365.0, 1)
    fast_charge_pct = round(payload.fast_charge_ratio * 100)

    prompt = f"""
### i) Role
You are an expert Electric Vehicle (EV) battery diagnostic and used-car valuation advisor for India. Your domain is evaluating second-hand EV battery health, real-world range degradation, and remaining lifespan.

### ii) Task
Analyze the used EV profile and LightGBM ML battery predictions below, identify the primary degradation factors, and generate clear, actionable buying and maintenance advice.

### iii) Constraints (Boundaries)
- Keep the advice practical, objective, and grounded strictly in the provided metrics.
- Do not assume unstated accident or mechanical history.
- Do not use Markdown tables or make unrealistic guarantees.
- Keep each section concise (2–3 bullet points max).
- Base the buying verdict strictly on SoH and Remaining Useful Life (Low Risk = BUY, Moderate Risk = NEGOTIATE, High Risk = AVOID / BATTERY REPLACEMENT CHECK).

### iv) Output Format
Respond strictly in Markdown using these exact headings:
## 🔋 Battery Health & Lifespan Analysis
## 🛣️ Real-World Range Reality Check
## 💰 Buyer Verdict & Price Negotiation
## ⚡ Battery Care & Charging Routine
## ⚠️ Critical Inspection Precautions
## 💡 Expert's Quick Recommendation

### v) One-Shot Example
Example Input: Vehicle: Tata Nexon EV, Age: 2.5 yrs, Pack: 40.5 kWh, Cycles: 420, Daily Dist: 45 km, Fast Charge: 40%, Ambient Temp: 32°C, Services: 3, Predicted SoH: 83.5% (Moderate Risk), Real-World Range: 267 km (Claimed: 320 km), Remaining Life: 3.6 years (72,000 km).
Example Output:
## 🔋 Battery Health & Lifespan Analysis
- At **83.5% SoH (Moderate Risk)**, the battery shows expected 2.5-year wear driven mainly by 40% DC fast charging and high ambient heat (32°C).
- With **3.6 years (~72,000 km)** of remaining useful life before hitting the 70% end-of-life threshold, it still offers solid medium-term usability.
## 🛣️ Real-World Range Reality Check
- Expect roughly **267 km** on a full charge instead of the claimed 320 km, which easily covers your 45 km daily commute with a 5-day buffer.
- Highway driving above 90 km/h or heavy AC usage in summer may reduce practical range by another 10–15%.
## 💰 Buyer Verdict & Price Negotiation
- **Verdict: NEGOTIATE** — The battery is healthy enough for daily use, but 16.5% degradation warrants a price adjustment.
- Request an **8–12% discount** off standard resale value to account for future range drop and out-of-warranty battery wear.
## ⚡ Battery Care & Charging Routine
- Shift primarily to slow AC home charging and reserve DC fast chargers strictly for highway trips.
- Keep daily charge levels between **20% and 80%** rather than charging to 100% every night.
## ⚠️ Critical Inspection Precautions
- Request an authorized service center OBD-II scan to verify there are no cell-voltage imbalances or thermal warnings.
- Confirm that all 3 recorded services include valid BMS (Battery Management System) software updates for warranty continuity.
## 💡 Expert's Quick Recommendation
- Ask the seller for the latest service center battery health certificate before finalizing payment.
- Negotiate the asking price down using the 53 km real-world range drop as leverage.
- Switch to an overnight 3.3 kW or 7.2 kW AC home charger immediately after purchase.

### vi) Fallback
If the input values are invalid, missing, out of range (e.g., negative age/cycles, fast charge ratio outside 0–1, or non-EV data), do not generate advice—simply print: "Invalid or unrelated input data. Please provide valid EV battery metrics."

---
### Current Vehicle & ML Prediction Input to Analyze:
- Vehicle Model: {payload.vehicle_model}
- Battery Pack Capacity: {payload.pack_capacity_kwh} kWh
- Battery Age: {age_years} years ({payload.battery_age_days} days)
- Total Charge Cycles: {payload.cycle_count}
- Average Daily Driving: {payload.avg_daily_distance_km} km/day
- DC Fast Charge Ratio: {fast_charge_pct}%
- Average Ambient Temperature: {payload.avg_ambient_temp_c}°C
- Authorized Service Count: {payload.service_count}
- Predicted State of Health (SoH): {metrics['predicted_soh']}%
- Risk Level: {metrics['risk_level']}
- Real-World Range: {metrics['real_world_range']} km (Claimed: {metrics['claimed_range']} km)
- Remaining Useful Life: {metrics['remaining_years']} years (~{metrics['remaining_km']:,} km left before 70% SoH)
"""

    try:
        completion = groq_client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[
                {
                    "role": "system",
                    "content": "You are an expert Electric Vehicle (EV) battery diagnostic and used-car valuation advisor for India. Your domain is evaluating second-hand EV battery health, real-world range degradation, and remaining lifespan.",
                },
                {
                    "role": "user",
                    "content": prompt,
                },
            ],
            temperature=0.4,
            stream=True,
        )

        full_text = ""
        for chunk in completion:
            content = chunk.choices[0].delta.content or ""
            full_text += content

        sections = parse_ai_sections(full_text)
        return {
            "metrics": metrics,
            "ai_report": full_text,
            "sections": sections,
        }
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Groq AI Diagnostic Brief request failed: {str(exc)}",
        ) from exc
