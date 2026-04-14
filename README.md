# 🏙️ Smart City Intelligence SaaS

> **Multi-tenant SaaS platform for city intelligence** — AI-powered traffic prediction, waste optimization, and water anomaly detection.

[![CI](https://github.com/your-org/smart-city-saas/actions/workflows/ci.yml/badge.svg)](https://github.com/your-org/smart-city-saas/actions)

---

## 🏗️ Architecture

```
Client (Next.js Dashboard)
        ↓
API Gateway (NestJS + TypeScript) — Port 4000
        ↓
ML Service (FastAPI + scikit-learn) — Port 8000
        ↓
Supabase (PostgreSQL + Auth + Realtime)
```

## 📁 Monorepo Structure

```
smart-city-saas/
├── apps/
│   ├── web/           # Next.js 14 frontend dashboard
│   ├── api/           # NestJS backend (TypeScript)
│   └── ml-service/    # FastAPI ML microservice (Python)
├── infra/
│   └── supabase/      # SQL schema + migrations
├── .github/
│   └── workflows/     # CI/CD (GitHub Actions)
└── docker-compose.yml
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js 20+
- Python 3.11+
- A [Supabase](https://supabase.com) project

### Step 1 — Clone & install root deps
```bash
git clone https://github.com/your-org/smart-city-saas.git
cd smart-city-saas
```

### Step 2 — Setup Supabase
1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run `infra/supabase/schema.sql`
3. Enable **Realtime** for `traffic_predictions`, `waste_data`, `water_data`

### Step 3 — Start Services (Windows One-Command)
For Windows users, we've provided a single PowerShell script that spins up all three services in parallel windows:

```powershell
.\start.ps1
```

> **Note:** If scripts are disabled on your machine, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` first.

✅ **Open the endpoints:**
- Dashboard: http://localhost:3000
- API Health: http://localhost:4000/api/v1/health
- ML OpenAPI Docs: http://localhost:8000/docs

---
### Alternative: Start Services Manually (Mac/Linux/Windows)

If you prefer to run them individually, use these copy-paste commands in separate terminals:

**Terminal 1 (ML Service):**
```bash
cd apps/ml-service
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Terminal 2 (API Gateway):**
```bash
cd apps/api
npm install
npm run start:dev
```

**Terminal 3 (Next.js Dashboard):**
```bash
cd apps/web
npm install
npm run dev
```

---

## 🤖 ML Service Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/traffic/predict` | Predict traffic volume & congestion |
| GET | `/traffic/history/{location}` | 24-hour traffic history |
| POST | `/waste/predict` | Waste fill-level forecasting |
| GET | `/waste/zones` | Zone status summary |
| POST | `/water/analyze` | Isolation Forest anomaly detection |
| GET | `/water/sensors` | Sensor health summary |

**Example — Traffic:**
```bash
curl -X POST http://localhost:8000/traffic/predict \
  -H "Content-Type: application/json" \
  -d '{"location": "MG Road", "hour": 8, "day_of_week": 1, "temperature": 28}'
```

**Example — Water Anomaly:**
```bash
curl -X POST http://localhost:8000/water/analyze \
  -H "Content-Type: application/json" \
  -d '{"sensor_id": "SENSOR-002", "usage_liters": 3200, "pressure_bar": 3.8}'
```

---

## 🐳 Docker

```bash
cp .env.example .env    # fill in Supabase credentials
docker-compose up --build
```

Services:
- ML Service → http://localhost:8000
- API → http://localhost:4000
- Web → http://localhost:3000

---

## 🗄️ Database Schema

| Table | Purpose |
|-------|---------|
| `tenants` | Multi-tenant city registry |
| `users` | Users with role-based access |
| `traffic_predictions` | ML prediction history |
| `waste_data` | Zone fill-level records |
| `water_data` | Sensor readings & anomalies |

**Row Level Security (RLS)** ensures strict tenant data isolation — each city only sees its own data.

---

## 🧑‍💼 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, React, Recharts |
| Backend | NestJS, TypeScript, Passport JWT |
| ML | FastAPI, scikit-learn (RandomForest, Isolation Forest) |
| Database | Supabase (PostgreSQL + Realtime) |
| Auth | Supabase Auth + JWT |
| DevOps | Docker, GitHub Actions, Turborepo |
| Deploy | Vercel (web), Railway (api), Docker (ml) |

---

## 📈 ML Models

| Module | Model | Purpose |
|--------|-------|---------|
| Traffic | `RandomForestRegressor` | Predict vehicle volume from time/location/weather |
| Waste | `RandomForestRegressor` | Predict hours until bin is full |
| Water | `IsolationForest` | Detect anomalous sensor readings |

Models are trained on synthetic data at startup and cached to `apps/ml-service/models/`.

---

## 🔐 Multi-Tenancy

- Each **city** is a tenant (`tenant_id` on every table)
- PostgreSQL **RLS policies** ensure cross-tenant data isolation
- NestJS middleware validates Supabase JWT and passes `tenant_id` to all queries
- Supports starter / pro / enterprise plans

---

## 📊 Dashboard Pages

| Route | Page |
|-------|------|
| `/dashboard` | Overview with KPIs, charts, alerts |
| `/dashboard/traffic` | Traffic prediction + 24h chart |
| `/dashboard/waste` | Waste zones + collection scheduler |
| `/dashboard/water` | Water sensor anomaly detection |
| `/dashboard/analytics` | Cross-module insights + radar chart |
| `/dashboard/settings` | Tenant config + service health |

---

## 🎤 Interview Pitch

> *"I built a multi-tenant SaaS platform for smart city intelligence using Node.js, TypeScript,
> and Supabase, integrating machine learning microservices for traffic prediction, waste
> optimization, and water anomaly detection, with real-time analytics dashboards built in
> Next.js. The system uses PostgreSQL Row Level Security for strict tenant isolation, a separate
> FastAPI ML service for clean architecture, and GitHub Actions for CI/CD."*

---

## 📄 License

MIT © 2025 Smart City Intelligence
