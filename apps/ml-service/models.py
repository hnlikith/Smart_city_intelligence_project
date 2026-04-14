"""
models.py — Smart City Intelligence ML Service
===============================================
Trains and caches three production-grade models.

REAL DATASETS (place in apps/ml-service/data/):
  1. traffic_volume.csv              — Metro I-94 traffic dataset
  2. waste_bins.csv                  — Smart Bin IoT fill-level dataset
  3. BATADAL_training_dataset.csv    — SCADA water network dataset

FALLBACK STRATEGY (two-level):
  Level 1 — Missing CSV  : each loader detects absence via os.path.exists()
             and silently switches to a built-in synthetic data generator.
  Level 2 — Training error: the warm-up block wraps every model in its own
             try/except so that a crash in one model (e.g. numpy version
             mismatch, OOM, disk permissions) never kills the whole service.
             Failed models are recorded in `models_ready` (False) so that
             routers can return HTTP 503 instead of an unhandled exception.

Quick status check at runtime:
    from models import models_ready
    # e.g. {"traffic": True, "waste": True, "water": False}
"""

from __future__ import annotations

import logging
import os

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier, RandomForestRegressor
from sklearn.metrics import classification_report, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler

logger = logging.getLogger(__name__)

# ─── Paths ────────────────────────────────────────────────────────────────────

_BASE      = os.path.dirname(__file__)
DATA_DIR   = os.path.join(_BASE, "data")
MODELS_DIR = os.path.join(_BASE, "models")
os.makedirs(DATA_DIR,   exist_ok=True)
os.makedirs(MODELS_DIR, exist_ok=True)

def _path(name: str) -> str:
    return os.path.join(MODELS_DIR, name)

def _data(name: str) -> str:
    return os.path.join(DATA_DIR, name)


# ══════════════════════════════════════════════════════════════════════════════
# 1. TRAFFIC MODEL
# Dataset: traffic_volume.csv  (Metro I-94 — 48,204 rows)
# Fallback: Synthetic hourly sine-wave traffic with weather noise
# ══════════════════════════════════════════════════════════════════════════════

def _build_synthetic_traffic(n: int = 10000) -> pd.DataFrame:
    """Generate realistic synthetic traffic data if CSV is missing."""
    np.random.seed(42)
    hours       = np.random.randint(0, 24, n)
    days        = np.random.randint(0, 7, n)
    months      = np.random.randint(1, 13, n)
    is_weekend  = (days >= 5).astype(int)
    is_rush     = np.isin(hours, [7, 8, 9, 17, 18, 19]).astype(int)
    is_holiday  = (np.random.random(n) < 0.05).astype(int)
    temp        = np.random.uniform(250, 310, n)           # Kelvin
    rain        = np.random.exponential(0.5, n)
    snow        = np.random.exponential(0.1, n)
    clouds      = np.random.randint(0, 100, n)
    weather_enc = np.random.randint(0, 6, n)

    base_volume = (
        1200
        + is_rush  * 800
        - is_holiday * 600
        - is_weekend * 300
        + np.sin((hours - 8) * 0.5) * 400
        + np.random.normal(0, 120, n)
    ).clip(50, 5000).astype(int)

    return pd.DataFrame({
        "hour": hours, "day_of_week": days, "month": months,
        "is_weekend": is_weekend, "is_rush_hour": is_rush,
        "is_holiday": is_holiday, "temp": temp, "rain_1h": rain,
        "snow_1h": snow, "clouds_all": clouds, "weather_enc": weather_enc,
        "traffic_volume": base_volume,
    })


def _train_traffic_model() -> tuple[RandomForestRegressor, LabelEncoder]:
    csv_path = _data("traffic_volume.csv")
    try:
        df = pd.read_csv(csv_path)
        logger.info("🚦 Training traffic model on traffic_volume.csv …")
        df["date_time"]    = pd.to_datetime(df["date_time"])
        df["hour"]         = df["date_time"].dt.hour
        df["day_of_week"]  = df["date_time"].dt.dayofweek
        df["month"]        = df["date_time"].dt.month
        df["is_weekend"]   = (df["day_of_week"] >= 5).astype(int)
        df["is_rush_hour"] = df["hour"].isin([7, 8, 9, 16, 17, 18]).astype(int)
        df["is_holiday"]   = df["holiday"].notna().astype(int)

        le_weather = LabelEncoder()
        df["weather_enc"] = le_weather.fit_transform(df["weather_main"].fillna("Clear"))
        for col in ["temp", "rain_1h", "snow_1h", "clouds_all"]:
            df[col] = df[col].fillna(df[col].median())

        df_model = df[["hour", "day_of_week", "month", "is_weekend", "is_rush_hour",
                        "is_holiday", "temp", "rain_1h", "snow_1h", "clouds_all",
                        "weather_enc", "traffic_volume"]].copy()
    except FileNotFoundError:
        logger.warning("⚠️  traffic_volume.csv not found — using synthetic fallback data.")
        logger.warning("    Download from Kaggle: 'Metro Interstate Traffic Volume'")
        df_model   = _build_synthetic_traffic(10000)
        le_weather = LabelEncoder()
        le_weather.fit(["Clear", "Clouds", "Rain", "Snow", "Mist", "Drizzle"])

    FEATURES = ["hour", "day_of_week", "month", "is_weekend", "is_rush_hour",
                "is_holiday", "temp", "rain_1h", "snow_1h", "clouds_all", "weather_enc"]
    X = df_model[FEATURES].values
    y = df_model["traffic_volume"].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42)
    model = RandomForestRegressor(n_estimators=200, max_depth=20, min_samples_leaf=3,
                                   n_jobs=-1, random_state=42)
    model.fit(X_train, y_train)
    mae = mean_absolute_error(y_test, model.predict(X_test))
    r2  = r2_score(y_test, model.predict(X_test))
    logger.info(f"   Traffic model → MAE={mae:.1f} vehicles/h  |  R²={r2:.4f}")

    joblib.dump(model,      _path("traffic_model.pkl"))
    joblib.dump(le_weather, _path("traffic_le_weather.pkl"))
    return model, le_weather


def get_traffic_model():
    mp = _path("traffic_model.pkl")
    if os.path.exists(mp):
        return joblib.load(mp), joblib.load(_path("traffic_le_weather.pkl"))
    return _train_traffic_model()


# ══════════════════════════════════════════════════════════════════════════════
# 2. WASTE MODEL
# Dataset: waste_bins.csv  (Smart Bin IoT — 4,638 rows)
# Fallback: Synthetic bin fill-level time-series
# ══════════════════════════════════════════════════════════════════════════════

def _build_synthetic_waste(n: int = 5000) -> pd.DataFrame:
    np.random.seed(42)
    container_types   = ["240L", "360L", "660L", "1100L"]
    recyclable_types  = ["General", "Recyclable", "Organic"]

    FL_B   = np.random.uniform(10, 95, n)
    FL_B_3 = np.clip(FL_B - np.random.uniform(5, 25, n), 0, 100)
    FL_A_3 = np.random.uniform(5, 30, n)
    FL_B_12 = np.clip(FL_B - np.random.uniform(15, 50, n), 0, 100)
    FL_A_12 = np.random.uniform(5, 30, n)
    VS = np.random.randint(1, 20, n)

    # Target: fill level after collection (lower is better)
    FL_A = np.clip(
        5 + FL_B * 0.08 + np.random.normal(0, 3, n),
        1, 40
    )

    container_enc  = np.random.randint(0, len(container_types), n)
    recyclable_enc = np.random.randint(0, len(recyclable_types), n)

    return pd.DataFrame({
        "FL_B": FL_B, "VS": VS, "FL_B_3": FL_B_3, "FL_A_3": FL_A_3,
        "FL_B_12": FL_B_12, "FL_A_12": FL_A_12,
        "container_enc": container_enc, "recyclable_enc": recyclable_enc,
        "FL_A": FL_A,
    })


def _train_waste_model() -> tuple[RandomForestRegressor, LabelEncoder]:
    csv_path = _data("waste_bins.csv")
    try:
        df = pd.read_csv(csv_path)
        logger.info("🗑️  Training waste model on waste_bins.csv …")
        df = df.dropna(subset=["FL_A", "FL_B"])

        le_container  = LabelEncoder()
        le_recyclable = LabelEncoder()
        df["container_enc"]  = le_container.fit_transform(df["Container Type"].fillna("Unknown"))
        df["recyclable_enc"] = le_recyclable.fit_transform(df["Recyclable fraction"].fillna("Unknown"))
        for col in ["FL_B_3", "FL_A_3", "FL_B_12", "FL_A_12", "VS"]:
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0)

        df_model = df[["FL_B", "VS", "FL_B_3", "FL_A_3", "FL_B_12", "FL_A_12",
                        "container_enc", "recyclable_enc", "FL_A"]].copy()
    except FileNotFoundError:
        logger.warning("⚠️  waste_bins.csv not found — using synthetic fallback data.")
        logger.warning("    Download from Kaggle: 'Smart Bin Fill Level IoT Dataset'")
        df_model     = _build_synthetic_waste(5000)
        le_container = LabelEncoder()
        le_container.fit(["240L", "360L", "660L", "1100L"])
        le_recyclable = LabelEncoder()
        le_recyclable.fit(["General", "Recyclable", "Organic"])

    FEATURES = ["FL_B", "VS", "FL_B_3", "FL_A_3", "FL_B_12", "FL_A_12",
                "container_enc", "recyclable_enc"]
    X = df_model[FEATURES].values
    y = df_model["FL_A"].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42)
    model = RandomForestRegressor(n_estimators=200, max_depth=15, min_samples_leaf=2,
                                   n_jobs=-1, random_state=42)
    model.fit(X_train, y_train)
    mae = mean_absolute_error(y_test, model.predict(X_test))
    r2  = r2_score(y_test, model.predict(X_test))
    logger.info(f"   Waste model → MAE={mae:.2f}%  |  R²={r2:.4f}")

    joblib.dump(model,        _path("waste_model.pkl"))
    joblib.dump(le_container, _path("waste_le_container.pkl"))
    joblib.dump(le_recyclable, _path("waste_le_recyclable.pkl"))
    return model, le_container


def get_waste_model():
    mp = _path("waste_model.pkl")
    if os.path.exists(mp):
        return joblib.load(mp), joblib.load(_path("waste_le_container.pkl"))
    return _train_waste_model()


# ══════════════════════════════════════════════════════════════════════════════
# 3. WATER ANOMALY MODEL — BATADAL SCADA Dataset
# Fallback: Synthetic SCADA sensor readings with injected attack samples
# ══════════════════════════════════════════════════════════════════════════════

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


def _build_synthetic_scada(n: int = 8761) -> np.ndarray:
    """Generate synthetic SCADA sensor readings similar to BATADAL."""
    np.random.seed(42)
    # Tank levels (L_T1–L_T7): range 0.5–4.0 m
    tanks   = np.random.uniform(0.5, 4.0, (n, 7))
    # Pump flows (F_PU): range 0–150 L/s, status binary
    f_pumps = np.random.uniform(0, 150, (n, 11))
    s_pumps = np.random.randint(0, 2, (n, 11)).astype(float)
    # Valve
    f_v2    = np.random.uniform(0, 100, (n, 1))
    s_v2    = np.random.randint(0, 2, (n, 1)).astype(float)
    # Junction pressures: range 10–80 m
    junc    = np.random.uniform(10, 80, (n, 12))

    cols = np.column_stack([tanks, f_pumps, s_pumps, f_v2, s_v2, junc])
    # Interleave F_PU and S_PU to match schema
    result = np.zeros((n, len(_SCADA_FEATURES)))
    result[:, :7]  = tanks
    for i in range(11):
        result[:, 7 + i*2]     = f_pumps[:, i]
        result[:, 7 + i*2 + 1] = s_pumps[:, i]
    result[:, 29] = f_v2[:, 0]
    result[:, 30] = s_v2[:, 0]
    result[:, 31:] = junc
    return result


def _train_water_model() -> tuple[IsolationForest, RandomForestClassifier, StandardScaler]:
    csv_path = _data("BATADAL_training_dataset.csv")
    try:
        df = pd.read_csv(csv_path)
        logger.info("💧 Training water anomaly model on BATADAL SCADA dataset …")
        # Strip whitespace from column names (BATADAL CSVs sometimes have spaces)
        df.columns = df.columns.str.strip()
        df = df.dropna(subset=_SCADA_FEATURES)
        X_normal = df[_SCADA_FEATURES].values
    except FileNotFoundError:
        logger.warning("⚠️  BATADAL_training_dataset.csv not found — using synthetic SCADA fallback.")
        logger.warning("    Download from Kaggle: 'BATADAL dataset'")
        X_normal = _build_synthetic_scada(8761)

    scaler   = StandardScaler()
    X_scaled = scaler.fit_transform(X_normal)

    # ── a) IsolationForest — learns normal operational envelope ──────────────
    iso_forest = IsolationForest(n_estimators=200, contamination=0.05, random_state=42, n_jobs=-1)
    iso_forest.fit(X_scaled)
    logger.info(f"   IsolationForest trained on {len(X_normal)} SCADA readings.")

    # ── b) Supervised RF — synthetic attack injection ────────────────────────
    np.random.seed(42)
    n_synth  = int(len(X_normal) * 0.12)
    idx      = np.random.choice(len(X_normal), n_synth, replace=False)
    X_attack = X_scaled[idx].copy()

    tank_cols  = list(range(0, 7))
    pump_cols  = list(range(7, 29, 2))
    press_cols = list(range(31, 43))

    X_attack[:, tank_cols]  += np.random.uniform(2.0, 5.0,  (n_synth, len(tank_cols)))
    X_attack[:, pump_cols]  *= np.random.uniform(-0.5, 0.1, (n_synth, len(pump_cols)))
    X_attack[:, press_cols] += np.random.uniform(3.0, 10.0, (n_synth, len(press_cols)))

    X_clf = np.vstack([X_scaled, X_attack])
    y_clf = np.concatenate([np.zeros(len(X_scaled)), np.ones(n_synth)]).astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X_clf, y_clf, test_size=0.15, random_state=42, stratify=y_clf
    )
    clf = RandomForestClassifier(n_estimators=200, max_depth=20, class_weight="balanced",
                                  n_jobs=-1, random_state=42)
    clf.fit(X_train, y_train)

    unique_classes = np.unique(y_test)
    tnames = ["Normal", "Attack"] if len(unique_classes) == 2 else ["Normal"]
    y_pred = clf.predict(X_test)
    report = classification_report(y_test, y_pred, target_names=tnames,
                                   labels=unique_classes.tolist() if len(unique_classes) < 2 else [0, 1])
    logger.info(f"   BATADAL RF Classifier:\n{report}")

    joblib.dump(iso_forest, _path("water_iso_forest.pkl"))
    joblib.dump(clf,        _path("water_rf_classifier.pkl"))
    joblib.dump(scaler,     _path("water_scaler.pkl"))
    return iso_forest, clf, scaler


def get_water_model():
    iso_path = _path("water_iso_forest.pkl")
    if os.path.exists(iso_path):
        return (
            joblib.load(iso_path),
            joblib.load(_path("water_rf_classifier.pkl")),
            joblib.load(_path("water_scaler.pkl")),
        )
    return _train_water_model()


# ══════════════════════════════════════════════════════════════════════════════
# Singleton warm-up at import time
# ══════════════════════════════════════════════════════════════════════════════

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)

# Tracks which models loaded successfully.
# Routers and the /health endpoint consume this dict.
models_ready: dict[str, bool] = {
    "traffic": False,
    "waste":   False,
    "water":   False,
}

# ── Traffic ──────────────────────────────────────────────────────────────────
try:
    traffic_model, traffic_le_weather = get_traffic_model()
    models_ready["traffic"] = True
    logger.info("✅ Traffic model ready.")
except Exception as exc:  # noqa: BLE001
    logger.error(f"❌ Traffic model failed to load — service will return 503 for /traffic/* : {exc}")
    traffic_model      = None  # type: ignore[assignment]
    traffic_le_weather = None  # type: ignore[assignment]

# ── Waste ─────────────────────────────────────────────────────────────────────
try:
    waste_model, waste_le_container = get_waste_model()
    models_ready["waste"] = True
    logger.info("✅ Waste model ready.")
except Exception as exc:  # noqa: BLE001
    logger.error(f"❌ Waste model failed to load — service will return 503 for /waste/* : {exc}")
    waste_model        = None  # type: ignore[assignment]
    waste_le_container = None  # type: ignore[assignment]

# ── Water ─────────────────────────────────────────────────────────────────────
try:
    water_iso, water_clf, water_scaler = get_water_model()
    models_ready["water"] = True
    logger.info("✅ Water model ready.")
except Exception as exc:  # noqa: BLE001
    logger.error(f"❌ Water model failed to load — service will return 503 for /water/* : {exc}")
    water_iso    = None  # type: ignore[assignment]
    water_clf    = None  # type: ignore[assignment]
    water_scaler = None  # type: ignore[assignment]

# ── Final summary ─────────────────────────────────────────────────────────────
loaded = [k for k, v in models_ready.items() if v]
failed = [k for k, v in models_ready.items() if not v]

if failed:
    logger.warning(
        f"⚠️  Smart City ML Service started in DEGRADED mode — "
        f"loaded: {loaded or 'none'} | failed: {failed}"
    )
else:
    logger.info("✅ All three Smart City ML models are ready.")
