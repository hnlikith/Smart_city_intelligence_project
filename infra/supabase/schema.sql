-- ============================================================
-- Smart City SaaS — Supabase Database Schema
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Tenants (Cities) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS tenants (
  id          uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  name        text NOT NULL,
  city        text NOT NULL,
  country     text DEFAULT 'India',
  plan        text DEFAULT 'starter' CHECK (plan IN ('starter', 'pro', 'enterprise')),
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- ─── Users ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  email       text UNIQUE NOT NULL,
  role        text DEFAULT 'viewer' CHECK (role IN ('admin', 'operator', 'viewer')),
  tenant_id   uuid REFERENCES tenants(id) ON DELETE SET NULL,
  full_name   text,
  created_at  timestamptz DEFAULT now()
);

-- ─── Traffic Predictions ───────────────────────────────────
CREATE TABLE IF NOT EXISTS traffic_predictions (
  id                uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  tenant_id         uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  location          text NOT NULL,
  hour              int NOT NULL CHECK (hour >= 0 AND hour <= 23),
  day_of_week       int NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  predicted_volume  int NOT NULL,
  confidence        float CHECK (confidence >= 0 AND confidence <= 1),
  congestion_level  text CHECK (congestion_level IN ('Low', 'Moderate', 'High', 'Severe')),
  is_holiday        boolean DEFAULT false,
  temperature       float,
  created_at        timestamptz DEFAULT now()
);

-- ─── Waste Data ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS waste_data (
  id                       uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  tenant_id                uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  zone                     text NOT NULL,
  fill_level               float NOT NULL CHECK (fill_level >= 0 AND fill_level <= 100),
  predicted_full_in_hours  int,
  needs_collection         boolean DEFAULT false,
  priority                 text CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  estimated_waste_kg       float,
  collected_at             timestamptz,
  created_at               timestamptz DEFAULT now()
);

-- ─── Water Data ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS water_data (
  id             uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  tenant_id      uuid REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  sensor_id      text NOT NULL,
  usage          float NOT NULL,
  pressure       float NOT NULL,
  temperature    float,
  ph_level       float,
  anomaly_flag   boolean DEFAULT false,
  anomaly_score  float CHECK (anomaly_score >= 0 AND anomaly_score <= 1),
  anomaly_type   text,
  severity       text CHECK (severity IN ('NONE', 'MEDIUM', 'HIGH', 'CRITICAL')),
  resolved_at    timestamptz,
  created_at     timestamptz DEFAULT now()
);

-- ─── Indexes ────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_traffic_tenant    ON traffic_predictions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_traffic_created   ON traffic_predictions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_traffic_location  ON traffic_predictions(location);

CREATE INDEX IF NOT EXISTS idx_waste_tenant      ON waste_data(tenant_id);
CREATE INDEX IF NOT EXISTS idx_waste_created     ON waste_data(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_waste_zone        ON waste_data(zone);

CREATE INDEX IF NOT EXISTS idx_water_tenant      ON water_data(tenant_id);
CREATE INDEX IF NOT EXISTS idx_water_created     ON water_data(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_water_sensor      ON water_data(sensor_id);
CREATE INDEX IF NOT EXISTS idx_water_anomaly     ON water_data(anomaly_flag) WHERE anomaly_flag = true;

-- ─── Row Level Security ─────────────────────────────────────
ALTER TABLE tenants            ENABLE ROW LEVEL SECURITY;
ALTER TABLE users              ENABLE ROW LEVEL SECURITY;
ALTER TABLE traffic_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE waste_data         ENABLE ROW LEVEL SECURITY;
ALTER TABLE water_data         ENABLE ROW LEVEL SECURITY;

-- Users can only see their own tenant's data
CREATE POLICY "tenant_isolation_traffic" ON traffic_predictions
  FOR ALL USING (tenant_id = (
    SELECT tenant_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "tenant_isolation_waste" ON waste_data
  FOR ALL USING (tenant_id = (
    SELECT tenant_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "tenant_isolation_water" ON water_data
  FOR ALL USING (tenant_id = (
    SELECT tenant_id FROM users WHERE id = auth.uid()
  ));

CREATE POLICY "users_own_profile" ON users
  FOR ALL USING (id = auth.uid());

-- ─── Enable Realtime ────────────────────────────────────────
-- Run in Supabase Dashboard → Database → Replication
-- Or uncomment these:
-- ALTER PUBLICATION supabase_realtime ADD TABLE traffic_predictions;
-- ALTER PUBLICATION supabase_realtime ADD TABLE waste_data;
-- ALTER PUBLICATION supabase_realtime ADD TABLE water_data;

-- ─── Seed Data ──────────────────────────────────────────────
INSERT INTO tenants (id, name, city, plan) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Bangalore City Corporation', 'Bangalore', 'enterprise'),
  ('22222222-2222-2222-2222-222222222222', 'Mumbai Smart City', 'Mumbai', 'pro'),
  ('33333333-3333-3333-3333-333333333333', 'Chennai Corporation', 'Chennai', 'starter')
ON CONFLICT (id) DO NOTHING;

-- Seed traffic predictions (Bangalore)
INSERT INTO traffic_predictions (tenant_id, location, hour, day_of_week, predicted_volume, confidence, congestion_level)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'MG Road',       8, 1, 1842, 0.92, 'Severe'),
  ('11111111-1111-1111-1111-111111111111', 'Brigade Road',  8, 1, 1650, 0.88, 'High'),
  ('11111111-1111-1111-1111-111111111111', 'Whitefield',    9, 1, 1240, 0.85, 'High'),
  ('11111111-1111-1111-1111-111111111111', 'Indiranagar',  18, 1, 1580, 0.90, 'Severe'),
  ('11111111-1111-1111-1111-111111111111', 'Koramangala',  17, 1,  980, 0.82, 'Moderate');

-- Seed waste data (Bangalore)
INSERT INTO waste_data (tenant_id, zone, fill_level, predicted_full_in_hours, needs_collection, priority)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Zone A', 45.2,  72, false, 'LOW'),
  ('11111111-1111-1111-1111-111111111111', 'Zone B', 78.6,  18, true,  'HIGH'),
  ('11111111-1111-1111-1111-111111111111', 'Zone C', 23.1, 120, false, 'LOW'),
  ('11111111-1111-1111-1111-111111111111', 'Zone D', 91.8,   4, true,  'CRITICAL'),
  ('11111111-1111-1111-1111-111111111111', 'Zone E', 61.4,  36, false, 'MEDIUM');

-- Seed water data (Bangalore)
INSERT INTO water_data (tenant_id, sensor_id, usage, pressure, anomaly_flag, anomaly_score, anomaly_type, severity)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-001', 1180.2, 3.21, false, 0.08, NULL,               'NONE'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-002', 3210.0, 3.78, true,  0.91, 'HIGH_CONSUMPTION', 'CRITICAL'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-003',  952.5, 6.82, true,  0.78, 'HIGH_PRESSURE',    'HIGH'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-004', 1090.3, 2.95, false, 0.12, NULL,               'NONE'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-005',  183.1, 3.11, true,  0.85, 'LOW_FLOW',         'HIGH'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-006', 1340.9, 3.55, false, 0.05, NULL,               'NONE'),
  ('11111111-1111-1111-1111-111111111111', 'SENSOR-007', 1015.8, 3.08, false, 0.09, NULL,               'NONE');

-- ─── Link Supabase Auth to Public Users ─────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, tenant_id)
  -- Automatically assign them to Bangalore (demo tenant) for this prototype
  VALUES (new.id, new.email, '11111111-1111-1111-1111-111111111111');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
