# Smart City ML Service

## Overview
FastAPI microservice providing ML predictions for:
- 🚗 **Traffic** — volume and congestion prediction
- 🗑️ **Waste** — fill-level and collection scheduling
- 🚰 **Water** — anomaly detection using Isolation Forest

## Setup

```bash
cd apps/ml-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## API Docs
Visit `http://localhost:8000/docs` for interactive Swagger UI.

## Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/traffic/predict` | Predict traffic volume for a location |
| GET | `/traffic/history/{location}` | 24h traffic history |
| POST | `/waste/predict` | Predict waste fill timeline |
| GET | `/waste/zones` | Zone status summary |
| POST | `/water/analyze` | Detect water usage anomalies |
| GET | `/water/sensors` | Sensor health summary |

## Example Request

```bash
curl -X POST http://localhost:8000/traffic/predict \
  -H "Content-Type: application/json" \
  -d '{"location": "MG Road", "hour": 8, "day_of_week": 1}'
```
