from pydantic import BaseModel, Field
from typing import Optional, List


# ─── Traffic ──────────────────────────────────────────────────────────────────

class TrafficInput(BaseModel):
    location: str = Field(..., example="MG Road")
    hour: int = Field(..., ge=0, le=23, example=8)
    day_of_week: int = Field(..., ge=0, le=6, example=1)
    temperature: Optional[float] = Field(None, example=28.5)
    is_holiday: Optional[bool] = Field(False)
    tenant_id: Optional[str] = Field(None)


class TrafficPrediction(BaseModel):
    location: str
    hour: int
    day_of_week: int
    predicted_volume: int
    congestion_level: str
    confidence: float
    peak_hours: list[int]


# ─── Waste ────────────────────────────────────────────────────────────────────

class WasteInput(BaseModel):
    zone: str = Field(..., example="Zone A")
    current_fill_level: float = Field(..., ge=0, le=100, example=72.5)
    collection_frequency_days: int = Field(default=3, example=3)
    population_density: Optional[float] = Field(None, example=5000.0)
    tenant_id: Optional[str] = Field(None)


class WastePrediction(BaseModel):
    zone: str
    current_fill_level: float
    predicted_full_in_hours: int
    needs_immediate_collection: bool
    priority: str
    recommended_collection_time: str
    estimated_waste_kg: float


# ─── Water ─────────────────────────────────────────────────────────────────────

class WaterInput(BaseModel):
    sensor_id: str = Field(..., example="SENSOR-001")
    usage_liters: float = Field(..., example=1250.5)
    pressure_bar: float = Field(..., example=3.2)
    temperature: Optional[float] = Field(None, example=22.0)
    ph_level: Optional[float] = Field(None, ge=0, le=14, example=7.2)
    tenant_id: Optional[str] = Field(None)


class WaterAnalysis(BaseModel):
    sensor_id: str
    usage_liters: float
    pressure_bar: float
    anomaly_flag: bool
    anomaly_score: float
    anomaly_type: Optional[str]
    severity: str
    recommended_action: str


# ─── Live City Snapshot ───────────────────────────────────────────────────────

class HexCell(BaseModel):
    h3_index: str
    lat: float
    lon: float
    predicted_volume: int
    congestion_level: str
    area_name: str
    hour: int
    confidence: float


class CitySnapshot(BaseModel):
    timestamp: str
    hour: int
    day_of_week: int
    total_cells: int
    cells: List[HexCell]
