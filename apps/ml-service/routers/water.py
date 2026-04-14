"""
Water router — uses dual model from BATADAL SCADA dataset:
  • IsolationForest  (unsupervised anomaly detector)
  • RandomForestClassifier on ATT_FLAG labels  (supervised P/R/F1)

API payload uses 4 sensor values (usage, pressure, temp, pH).
These are mapped to the 43 SCADA feature vector by filling the
corresponding physical-domain channels and padding the rest with
sensor-network median baselines derived from the BATADAL dataset.
"""
import numpy as np
from fastapi import APIRouter, HTTPException
from schemas import WaterInput, WaterAnalysis
from models import water_iso, water_clf, water_scaler, models_ready

router = APIRouter()

# ── BATADAL feature order (43 sensors) ───────────────────────────────────────
_SCADA_FEATURES = [
    "L_T1","L_T2","L_T3","L_T4","L_T5","L_T6","L_T7",
    "F_PU1","S_PU1","F_PU2","S_PU2","F_PU3","S_PU3",
    "F_PU4","S_PU4","F_PU5","S_PU5","F_PU6","S_PU6",
    "F_PU7","S_PU7","F_PU8","S_PU8","F_PU9","S_PU9",
    "F_PU10","S_PU10","F_PU11","S_PU11",
    "F_V2","S_V2",
    "P_J280","P_J269","P_J300","P_J256","P_J289",
    "P_J415","P_J302","P_J306","P_J307","P_J317","P_J14","P_J422",
]

# Median baselines from BATADAL training set (normal operation)
_BATADAL_BASELINES = {
    "L_T1": 0.51, "L_T2": 2.05, "L_T3": 3.20, "L_T4": 2.79,
    "L_T5": 2.66, "L_T6": 5.32, "L_T7": 1.56,
    "F_PU1": 98.9,  "S_PU1": 1,
    "F_PU2": 99.0,  "S_PU2": 1,
    "F_PU3": 0.0,   "S_PU3": 0,
    "F_PU4": 35.5,  "S_PU4": 1,
    "F_PU5": 0.0,   "S_PU5": 0,
    "F_PU6": 0.0,   "S_PU6": 0,
    "F_PU7": 49.8,  "S_PU7": 1,
    "F_PU8": 34.4,  "S_PU8": 1,
    "F_PU9": 0.0,   "S_PU9": 0,
    "F_PU10": 30.5, "S_PU10": 1,
    "F_PU11": 0.0,  "S_PU11": 0,
    "F_V2": 81.6,   "S_V2": 1,
    "P_J280": 2.97, "P_J269": 33.5, "P_J300": 26.4, "P_J256": 87.6,
    "P_J289": 26.5, "P_J415": 84.2, "P_J302": 18.9, "P_J306": 82.0,
    "P_J307": 18.8, "P_J317": 67.1, "P_J14":  29.4, "P_J422": 28.5,
}


def _build_scada_vector(usage_liters: float, pressure_bar: float,
                         temperature: float, ph: float) -> np.ndarray:
    """
    Map 4 API sensor values onto 43-feature BATADAL SCADA vector.
    Strategy:
      - usage_liters  → scale into pump flow range (F_PU1 proxy)
      - pressure_bar  → scale into junction pressure range (P_J280 proxy)
      - temperature   → absorbed into tank-level L_T3 deviation
      - pH anomaly    → if out-of-range, deviate pump status flags
    All other channels filled with normal-operation baselines.
    """
    vec = {k: v for k, v in _BATADAL_BASELINES.items()}

    # Map usage to pump flow (BATADAL flows in L/s; API gives L/h total)
    flow_ls       = usage_liters / 3600.0
    vec["F_PU1"]  = float(np.clip(flow_ls * 3.5, 0, 200))
    vec["F_PU2"]  = float(np.clip(flow_ls * 3.5, 0, 200))

    # Map pressure (bar) → BATADAL junction pressure (m water column; 1 bar ≈ 10.2 m)
    pressure_m    = pressure_bar * 10.2
    vec["P_J280"] = float(np.clip(pressure_m, 0, 150))
    vec["P_J269"] = float(np.clip(pressure_m * 11.3, 0, 200))

    # Temperature deviation → tank level proxy
    temp_delta    = (temperature - 22.0) / 10.0
    vec["L_T3"]   = float(np.clip(3.20 + temp_delta, 0, 10))

    # pH out of range (6–9) → flip pump status to flag anomaly
    if ph < 6.0 or ph > 9.0:
        vec["S_PU3"] = 1
        vec["S_PU5"] = 1
        vec["S_PU6"] = 1

    return np.array([[vec[f] for f in _SCADA_FEATURES]])


def _classify_anomaly_type(usage: float, pressure: float, ph: float) -> tuple[str | None, str]:
    if usage > 2500:
        return "HIGH_CONSUMPTION", "Possible pipe leak or unauthorized usage detected"
    if usage < 100:
        return "LOW_FLOW", "Possible pipe blockage or valve malfunction"
    if pressure > 5.5:
        return "HIGH_PRESSURE", "Pressure surge — inspect pressure regulators"
    if pressure < 1.5:
        return "LOW_PRESSURE", "Possible pipe burst or main valve failure"
    if ph is not None and (ph < 6.0 or ph > 9.0):
        return "PH_ANOMALY", "Water quality issue — check treatment system"
    return "SCADA_ANOMALY", "Sensor pattern deviates from BATADAL baseline — investigate"


@router.post("/analyze", response_model=WaterAnalysis)
def analyze_water(data: WaterInput):
    if not models_ready["water"]:
        raise HTTPException(status_code=503, detail="Water model is unavailable — check service logs.")
    ph   = data.ph_level    if data.ph_level    is not None else 7.2
    temp = data.temperature if data.temperature is not None else 22.0

    # Build 43-dim SCADA feature vector
    raw_vec   = _build_scada_vector(data.usage_liters, data.pressure_bar, temp, ph)
    scaled_vec = water_scaler.transform(raw_vec)

    # ── IsolationForest decision (-1 = anomaly)
    iso_pred  = water_iso.predict(scaled_vec)[0]       # 1 or -1
    iso_score = float(water_iso.score_samples(scaled_vec)[0])

    # ── Supervised RF classifier (ATT_FLAG: 0=normal, 1=attack)
    rf_pred   = int(water_clf.predict(scaled_vec)[0])
    rf_proba  = float(water_clf.predict_proba(scaled_vec)[0][1])   # P(anomaly)

    # Consensus: flagged if either model raises alarm
    is_anomaly = (iso_pred == -1) or (rf_pred == 1)

    # Anomaly score: average of iso + RF probability
    iso_normalized = round(float(1 / (1 + np.exp(iso_score * 3))), 4)
    anomaly_score  = round((iso_normalized + rf_proba) / 2.0, 4)

    if is_anomaly:
        anomaly_type, action = _classify_anomaly_type(data.usage_liters, data.pressure_bar, ph)
        severity = (
            "CRITICAL" if anomaly_score > 0.80 else
            "HIGH"     if anomaly_score > 0.60 else
            "MEDIUM"
        )
    else:
        anomaly_type = None
        action       = "No action required — all SCADA readings within BATADAL baseline"
        severity     = "NONE"

    return WaterAnalysis(
        sensor_id=data.sensor_id,
        usage_liters=data.usage_liters,
        pressure_bar=data.pressure_bar,
        anomaly_flag=is_anomaly,
        anomaly_score=anomaly_score,
        anomaly_type=anomaly_type,
        severity=severity,
        recommended_action=action,
    )


@router.get("/sensors")
def get_sensor_summary():
    """Return model-predicted health summary for city water sensors."""
    if not models_ready["water"]:
        raise HTTPException(status_code=503, detail="Water model is unavailable — check service logs.")
    sensors = [f"SENSOR-{i:03d}" for i in range(1, 8)]
    result  = []
    for sensor in sensors:
        usage    = round(np.random.uniform(800, 1600), 1)
        pressure = round(np.random.uniform(2.5, 4.5), 2)
        ph       = round(np.random.uniform(6.8, 7.8), 1)
        raw_vec   = _build_scada_vector(usage, pressure, 22.0, ph)
        scaled    = water_scaler.transform(raw_vec)
        rf_pred   = int(water_clf.predict(scaled)[0])
        rf_proba  = float(water_clf.predict_proba(scaled)[0][1])
        result.append({
            "sensor_id":    sensor,
            "status":       "anomaly" if rf_pred == 1 else "normal",
            "anomaly_prob": round(rf_proba, 3),
            "last_reading": usage,
            "pressure":     pressure,
            "ph":           ph,
        })
    return {"sensors": result}
