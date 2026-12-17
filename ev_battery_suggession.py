import os
import joblib
from dotenv import load_dotenv
import pandas as pd
from groq import Groq
load_dotenv()
MY_API_KEY = os.getenv("GROQ_API_KEY")
client = Groq(api_key=MY_API_KEY)
bundle=joblib.load("ev_soh_model.pkl")
model=bundle['model']
model_columns=bundle['columns']
def predict_ev_metrics(user_input: dict, claimed_range_km: float = 350.0) -> dict:
    """Runs ML model for SoH and calculates Real-World Range & Remaining Useful Life."""
    df_input = pd.DataFrame([user_input])
    df_encoded = pd.get_dummies(df_input)
    df_encoded = df_encoded.reindex(columns=model_columns, fill_value=0)

    # Predict State of Health (SoH %)
    predicted_soh = round(float(model.predict(df_encoded)[0]), 1)

    # Real-World Range Calculation
    real_world_range = round((predicted_soh / 100.0) * claimed_range_km)

    # Remaining Useful Life (Industry Standard: 70% SoH = Battery End-of-Life)
    usable_health_left = max(0.0, predicted_soh - 70.0)
    remaining_years = round((usable_health_left / 30.0) * 8.0, 1)
    remaining_km = round((usable_health_left / 30.0) * 160000)

    # Risk Classification
    if predicted_soh >= 85.0:
        risk_level = "Low"
    elif predicted_soh >= 75.0:
        risk_level = "Moderate"
    else:
        risk_level = "High"

    return {
        "predicted_soh": predicted_soh,
        "risk_level": risk_level,
        "real_world_range": real_world_range,
        "claimed_range": claimed_range_km,
        "remaining_years": remaining_years,
        "remaining_km": remaining_km,
    }


def get_ev_ai_suggestion(
    vehicle_model: str,
    pack_capacity_kwh: float,
    battery_age_days: int,
    cycle_count: int,
    avg_daily_distance_km: float,
    fast_charge_ratio: float,
    avg_ambient_temp_c: float,
    service_count: int,
    claimed_range_km: float = 350.0,
):
    # Prepare dictionary for ML prediction
    user_input = {
        "vehicle_model": vehicle_model,
        "pack_capacity_kwh": pack_capacity_kwh,
        "battery_age_days": battery_age_days,
        "cycle_count": cycle_count,
        "avg_daily_distance_km": avg_daily_distance_km,
        "fast_charge_ratio": fast_charge_ratio,
        "avg_ambient_temp_c": avg_ambient_temp_c,
        "service_count": service_count,
    }

    metrics = predict_ev_metrics(user_input, claimed_range_km)
    age_years = round(battery_age_days / 365.0, 1)
    fast_charge_pct = round(fast_charge_ratio * 100)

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
- Vehicle Model: {vehicle_model}
- Battery Pack Capacity: {pack_capacity_kwh} kWh
- Battery Age: {age_years} years ({battery_age_days} days)
- Total Charge Cycles: {cycle_count}
- Average Daily Driving: {avg_daily_distance_km} km/day
- DC Fast Charge Ratio: {fast_charge_pct}%
- Average Ambient Temperature: {avg_ambient_temp_c}°C
- Authorized Service Count: {service_count}
- Predicted State of Health (SoH): {metrics['predicted_soh']}%
- Risk Level: {metrics['risk_level']}
- Real-World Range: {metrics['real_world_range']} km (Claimed: {metrics['claimed_range']} km)
- Remaining Useful Life: {metrics['remaining_years']} years (~{metrics['remaining_km']:,} km left before 70% SoH)
"""
    completion = client.chat.completions.create(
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
        print(content, end="", flush=True)
        full_text += content
    print()

    return {
        "metrics": metrics,
        "ai_report": full_text,
    }


if __name__ == "__main__":
    
    result = get_ev_ai_suggestion(
        vehicle_model="Tata Nexon EV",
        pack_capacity_kwh=40.5,
        battery_age_days=912,
        cycle_count=420,
        avg_daily_distance_km=45.0,
        fast_charge_ratio=0.40,
        avg_ambient_temp_c=32.0,
        service_count=3,
        claimed_range_km=320.0,
    )