from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import traffic, waste, water, live_simulation, emergency
from models import models_ready

app = FastAPI(
    title="Smart City ML Service",
    description="Machine learning microservice for traffic prediction, waste optimization, and water anomaly detection",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(traffic.router, prefix="/traffic", tags=["Traffic"])
app.include_router(waste.router, prefix="/waste", tags=["Waste"])
app.include_router(water.router, prefix="/water", tags=["Water"])
app.include_router(emergency.router, prefix="/emergency", tags=["Emergency"])
app.include_router(live_simulation.router, tags=["Live"])


@app.get("/")
def root():
    return {
        "service": "Smart City ML Service",
        "version": "1.0.0",
        "endpoints": [
            "/traffic/predict",
            "/waste/predict",
            "/water/analyze",
            "/docs"
        ]
    }


@app.get("/health")
def health():
    all_ok = all(models_ready.values())
    return {
        "status":  "healthy" if all_ok else "degraded",
        "models":  models_ready,
    }
