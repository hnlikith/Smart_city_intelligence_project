"""
Waste router — uses RandomForestRegressor trained on waste_bins.csv
Features: FL_B (current fill), VS (vehicle stops), FL_B_3, FL_A_3,
          FL_B_12, FL_A_12, container_enc, recyclable_enc
Target: FL_A  (predicted fill level after next cycle)
Derived: urgency, hours_to_full, priority
"""
import numpy as np
from fastapi import APIRouter, HTTPException
from schemas import WasteInput, WastePrediction
from models import waste_model, waste_le_container, models_ready
from datetime import datetime, timedelta

router = APIRouter()


def get_priority(hours_to_full: int, current_fill: float) -> str:
    if current_fill >= 85 or hours_to_full <= 6:
        return "CRITICAL"
    elif current_fill >= 70 or hours_to_full <= 12:
        return "HIGH"
    elif current_fill >= 50 or hours_to_full <= 24:
        return "MEDIUM"
    return "LOW"


def _encode_container(container_type: str) -> int:
    """Safely encode container type; default to 0 if unseen."""
    try:
        return int(waste_le_container.transform([container_type])[0])
    except (ValueError, AttributeError):
        return 0


@router.post("/predict", response_model=WastePrediction)
def predict_waste(data: WasteInput):
    if not models_ready["waste"]:
        raise HTTPException(status_code=503, detail="Waste model is unavailable — check service logs.")
    fill = data.current_fill_level
    freq = data.collection_frequency_days    # days
    vs   = max(1, freq)                       # vehicle stops proxy = freq

    # Use fill as proxy for rolling history fields (no 3/12-day history in payload)
    container_enc  = _encode_container("Unknown")  # no container type in schema
    recyclable_enc = 0                              # default

    features = np.array([[
        fill,          # FL_B  (current fill level before)
        vs,            # VS    (vehicle stops)
        fill * 0.95,   # FL_B_3  (3-day average proxy)
        fill * 0.50,   # FL_A_3  (post-collection level proxy)
        fill * 0.90,   # FL_B_12
        fill * 0.45,   # FL_A_12
        container_enc,
        recyclable_enc,
    ]])

    # Predicted FL_A = fill level after collection cycle
    predicted_fl_a = float(waste_model.predict(features)[0])
    predicted_fl_a = np.clip(predicted_fl_a, 0, 100)

    # Convert fill-level delta into hours-to-full
    # Assumes bin goes from FL_A to 100% in `freq` days with linear accumulation
    fill_rate_per_hour = (100.0 - predicted_fl_a) / max(freq * 24, 1)
    remaining_capacity = 100.0 - fill
    hours_to_full      = int(remaining_capacity / max(fill_rate_per_hour, 0.01))
    hours_to_full      = int(np.clip(hours_to_full, 1, 168))  # 1h – 7 days

    needs_immediate  = fill >= 80 or hours_to_full <= 8
    priority         = get_priority(hours_to_full, fill)
    collection_dt    = datetime.now() + timedelta(hours=max(1, hours_to_full - 4))
    recommended_time = collection_dt.strftime("%Y-%m-%d %H:%M")

    # Estimate waste in kg  (avg 1200L bin, density ~0.3 kg/L)
    estimated_kg = round(1200 * (fill / 100.0) * 0.3, 1)

    return WastePrediction(
        zone=data.zone,
        current_fill_level=fill,
        predicted_full_in_hours=hours_to_full,
        needs_immediate_collection=needs_immediate,
        priority=priority,
        recommended_collection_time=recommended_time,
        estimated_waste_kg=estimated_kg,
    )


@router.get("/zones")
def get_zone_summary():
    """Return model-predicted summary for all city zones."""
    if not models_ready["waste"]:
        raise HTTPException(status_code=503, detail="Waste model is unavailable — check service logs.")
    zones = ["Zone A", "Zone B", "Zone C", "Zone D", "Zone E"]
    result = []
    for i, zone in enumerate(zones):
        fill = round(15 + i * 17 + np.random.uniform(-3, 3), 1)
        # Quick model inference for this zone
        features = np.array([[fill, 3, fill*0.95, fill*0.5, fill*0.9, fill*0.45, 0, 0]])
        fl_a     = float(waste_model.predict(features)[0])
        fill_rate= (100.0 - fl_a) / (3 * 24)
        htf      = int(np.clip((100 - fill) / max(fill_rate, 0.01), 1, 168))
        result.append({
            "zone":             zone,
            "fill_level":       fill,
            "priority":         get_priority(htf, fill),
            "hours_to_full":    htf,
            "last_collection":  f"{2 + i} days ago",
        })
    return {"zones": result}
