-- ============================================================
-- Smart City SaaS — Phase 3C Supabase Schema
-- ============================================================
-- HOW TO APPLY:
--   Option A (recommended): Supabase Dashboard → SQL Editor → paste & run
--   Option B: supabase db push  (if using Supabase CLI)
--
-- Tables:
--   • traffic_predictions  — ML traffic volume forecasts per tenant
--   • waste_predictions    — Bin fill-level predictions per tenant
--   • water_data           — SCADA sensor readings & anomaly results
--
-- Security:
--   • Row Level Security (RLS) enabled on all tables
--   • Each tenant can only read/write their own rows
--   • Service-role key (NestJS API) bypasses RLS automatically
-- ============================================================

-- ── Extensions ───────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Tenants (Cities / Organisations) ─────────────────────────
CREATE TABLE IF NOT EXISTS tenants (
  id          uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  name        text NOT NULL,
  city        text NOT NULL,
  country     text DEFAULT 'India',
  plan        text DEFAULT 'starter'
              CHECK (plan IN ('starter', 'pro', 'enterprise')),
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- ── Users (linked to Supabase Auth) ──────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  email       text UNIQUE NOT NULL,
  role        text DEFAULT 'viewer'
              CHECK (role IN ('admin', 'operator', 'viewer')),
  tenant_id   uuid REFERENCES tenants(id) ON DELETE SET NULL,
  full_name   text,
  created_at  timestamptz DEFAULT now()
);

-- ════════════════════════════════════════════════════════════
-- 1. TRAFFIC PREDICTIONS
-- ════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS traffic_predictions (
  id                uuid        DEFAULT uuid_generate_v4() PRIMARY KEY,
  tenant_id         uuid        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  location          text        NOT NULL,
  hour              int         NOT NULL CHECK (hour >= 0 AND hour <= 23),
  day_of_week       int         NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  month             int         CHECK (month >= 1 AND month <= 12),
  predicted_volume  int         NOT NULL,
  confidence        float       CHECK (confidence >= 0 AND confidence <= 1),
  congestion_level  text        CHECK (congestion_level IN ('Low', 'Moderate', 'High', 'Severe')),
  is_holiday        boolean     DEFAULT false,
  temperature       float,                       -- Kelvin (from ML model)
  weather_main      text,                        -- Clear / Rain / Snow …
  created_at        timestamptz DEFAULT now()
);

-- ════════════════════════════════════════════════════════════
-- 2. WASTE PREDICTIONS
-- ════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS waste_predictions (
  id                         uuid        DEFAULT uuid_generate_v4() PRIMARY KEY,
  tenant_id                  uuid        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  zone                       text        NOT NULL,
  current_fill_level         float       NOT NULL CHECK (current_fill_level >= 0 AND current_fill_level <= 100),
  predicted_full_in_hours    int,
  needs_immediate_collection boolean     DEFAULT false,
  priority                   text        CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  recommended_collection_time timestamptz,
  estimated_waste_kg         float,
  collection_frequency_days  int         DEFAULT 3,
  collected_at               timestamptz,        -- set when bin is emptied
  created_at                 timestamptz DEFAULT now()
);

-- ════════════════════════════════════════════════════════════
-- 3. WATER DATA
-- ════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS water_data (
  id                 uuid        DEFAULT uuid_generate_v4() PRIMARY KEY,
  tenant_id          uuid        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  sensor_id          text        NOT NULL,
  usage_liters       float       NOT NULL,
  pressure_bar       float       NOT NULL,
  temperature        float,
  ph_level           float       CHECK (ph_level >= 0 AND ph_level <= 14),
  anomaly_flag       boolean     DEFAULT false,
  anomaly_score      float       CHECK (anomaly_score >= 0 AND anomaly_score <= 1),
  anomaly_type       text,       -- HIGH_CONSUMPTION | LOW_FLOW | HIGH_PRESSURE | LOW_PRESSURE | PH_ANOMALY | SCADA_ANOMALY
  severity           text        CHECK (severity IN ('NONE', 'MEDIUM', 'HIGH', 'CRITICAL')),
  recommended_action text,
  resolved_at        timestamptz,
  created_at         timestamptz DEFAULT now()
);

-- ════════════════════════════════════════════════════════════
-- INDEXES  (tenant_id first — the most common filter)
-- ════════════════════════════════════════════════════════════

-- Traffic
CREATE INDEX IF NOT EXISTS idx_traffic_tenant    ON traffic_predictions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_traffic_created   ON traffic_predictions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_traffic_location  ON traffic_predictions(tenant_id, location);
CREATE INDEX IF NOT EXISTS idx_traffic_hour      ON traffic_predictions(tenant_id, hour);

-- Waste
CREATE INDEX IF NOT EXISTS idx_waste_tenant      ON waste_predictions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_waste_created     ON waste_predictions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_waste_zone        ON waste_predictions(tenant_id, zone);
CREATE INDEX IF NOT EXISTS idx_waste_priority    ON waste_predictions(tenant_id, priority)
  WHERE needs_immediate_collection = true;

-- Water
CREATE INDEX IF NOT EXISTS idx_water_tenant      ON water_data(tenant_id);
CREATE INDEX IF NOT EXISTS idx_water_created     ON water_data(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_water_sensor      ON water_data(tenant_id, sensor_id);
CREATE INDEX IF NOT EXISTS idx_water_anomaly     ON water_data(tenant_id, anomaly_flag)
  WHERE anomaly_flag = true;

-- ════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ════════════════════════════════════════════════════════════
ALTER TABLE tenants           ENABLE ROW LEVEL SECURITY;
ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE traffic_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE waste_predictions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE water_data         ENABLE ROW LEVEL SECURITY;

-- Helper: resolves the tenant_id of the logged-in user
-- (re-used by every RLS policy below)
CREATE OR REPLACE FUNCTION public.get_tenant_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$
  SELECT tenant_id FROM public.users WHERE id = auth.uid()
$$;

-- Traffic — tenant isolation
DROP POLICY IF EXISTS "tenant_isolation_traffic" ON traffic_predictions;
CREATE POLICY "tenant_isolation_traffic" ON traffic_predictions
  FOR ALL
  USING      (tenant_id = public.get_tenant_id())
  WITH CHECK (tenant_id = public.get_tenant_id());

-- Waste — tenant isolation
DROP POLICY IF EXISTS "tenant_isolation_waste" ON waste_predictions;
CREATE POLICY "tenant_isolation_waste" ON waste_predictions
  FOR ALL
  USING      (tenant_id = public.get_tenant_id())
  WITH CHECK (tenant_id = public.get_tenant_id());

-- Water — tenant isolation
DROP POLICY IF EXISTS "tenant_isolation_water" ON water_data;
CREATE POLICY "tenant_isolation_water" ON water_data
  FOR ALL
  USING      (tenant_id = public.get_tenant_id())
  WITH CHECK (tenant_id = public.get_tenant_id());

-- Users — own profile only
DROP POLICY IF EXISTS "users_own_profile" ON users;
CREATE POLICY "users_own_profile" ON users
  FOR ALL USING (id = auth.uid());

-- ════════════════════════════════════════════════════════════
-- SEED DATA  (safe to re-run — ON CONFLICT DO NOTHING)
-- ════════════════════════════════════════════════════════════
INSERT INTO tenants (id, name, city, plan) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Bangalore City Corporation', 'Bangalore', 'enterprise'),
  ('22222222-2222-2222-2222-222222222222', 'Mumbai Smart City',          'Mumbai',    'pro'),
  ('33333333-3333-3333-3333-333333333333', 'Chennai Corporation',        'Chennai',   'starter')
ON CONFLICT (id) DO NOTHING;

-- Traffic seed (Bangalore)
INSERT INTO traffic_predictions
  (tenant_id, location, hour, day_of_week, predicted_volume, confidence, congestion_level)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'MG Road',       8, 1, 1842, 0.92, 'Severe'),
  ('11111111-1111-1111-1111-111111111111', 'Brigade Road',  8, 1, 1650, 0.88, 'High'),
  ('11111111-1111-1111-1111-111111111111', 'Whitefield',    9, 1, 1240, 0.85, 'High'),
  ('11111111-1111-1111-1111-111111111111', 'Indiranagar',  18, 1, 1580, 0.90, 'Severe'),
  ('11111111-1111-1111-1111-111111111111', 'Koramangala',  17, 1,  980, 0.82, 'Moderate');

-- Waste seed (Bangalore)
INSERT INTO waste_predictions
  (tenant_id, zone, current_fill_level, predicted_full_in_hours, needs_immediate_collection, priority)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Zone A',  45.2,  72, false, 'LOW'),
  ('11111111-1111-1111-1111-111111111111', 'Zone B',  78.6,  18, true,  'HIGH'),
  ('11111111-1111-1111-1111-111111111111', 'Zone C',  23.1, 120, false, 'LOW'),
  ('11111111-1111-1111-1111-111111111111', 'Zone D',  91.8,   4, true,  'CRITICAL'),
  ('11111111-1111-1111-1111-111111111111', 'Zone E',  61.4,  36, false, 'MEDIUM');

-- Water seed (Bangalore)
INSERT INTO water_data
  (tenant_id, sensor_id, usage_liters, pressure_bar, anomaly_flag, anomaly_score, anomaly_type, severity)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-001', 1180.2, 3.21, false, 0.08, NULL,               'NONE'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-002', 3210.0, 3.78, true,  0.91, 'HIGH_CONSUMPTION', 'CRITICAL'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-003',  952.5, 6.82, true,  0.78, 'HIGH_PRESSURE',    'HIGH'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-004', 1090.3, 2.95, false, 0.12, NULL,               'NONE'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-005',  183.1, 3.11, true,  0.85, 'LOW_FLOW',         'HIGH'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-006', 1340.9, 3.55, false, 0.05, NULL,               'NONE'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-007', 1015.8, 3.08, false, 0.09, NULL,               'NONE');

-- ════════════════════════════════════════════════════════════
-- AUTH TRIGGER — auto-creates public.users row on Supabase signup
-- ════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, tenant_id)
  VALUES (
    new.id,
    new.email,
    '11111111-1111-1111-1111-111111111111'   -- default: Bangalore demo tenant
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ════════════════════════════════════════════════════════════
-- REALTIME  (uncomment to enable live dashboard updates)
-- ════════════════════════════════════════════════════════════
-- ALTER PUBLICATION supabase_realtime ADD TABLE traffic_predictions;
-- ALTER PUBLICATION supabase_realtime ADD TABLE waste_predictions;
-- ALTER PUBLICATION supabase_realtime ADD TABLE water_data;
