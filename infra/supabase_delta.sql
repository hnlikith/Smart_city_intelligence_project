-- ============================================================
-- Smart City SaaS — Database Schema Delta
-- Run this in Supabase SQL Editor if you already ran the old schema
-- ============================================================

-- 1. Traffic Predictions: Add new columns
ALTER TABLE traffic_predictions 
ADD COLUMN IF NOT EXISTS month int CHECK (month >= 1 AND month <= 12),
ADD COLUMN IF NOT EXISTS weather_main text;

-- 2. Waste Predictions: Rename table and columns, add new columns
ALTER TABLE waste_data RENAME TO waste_predictions;

-- Note: In older PostgreSQL, we rename columns individually.
ALTER TABLE waste_predictions RENAME COLUMN fill_level TO current_fill_level;
ALTER TABLE waste_predictions RENAME COLUMN needs_collection TO needs_immediate_collection;

ALTER TABLE waste_predictions 
ADD COLUMN IF NOT EXISTS recommended_collection_time timestamptz,
ADD COLUMN IF NOT EXISTS collection_frequency_days int DEFAULT 3;

-- 3. Water Data: Rename columns, add new columns
ALTER TABLE water_data RENAME COLUMN usage TO usage_liters;
ALTER TABLE water_data RENAME COLUMN pressure TO pressure_bar;
ALTER TABLE water_data ADD COLUMN IF NOT EXISTS recommended_action text;

-- 4. Rebuild Indexes to match Phase 3C spec (using composite indexes with tenant_id)
DROP INDEX IF EXISTS idx_traffic_location;
CREATE INDEX IF NOT EXISTS idx_traffic_location  ON traffic_predictions(tenant_id, location);
CREATE INDEX IF NOT EXISTS idx_traffic_hour      ON traffic_predictions(tenant_id, hour);

DROP INDEX IF EXISTS idx_waste_zone;
CREATE INDEX IF NOT EXISTS idx_waste_zone        ON waste_predictions(tenant_id, zone);
CREATE INDEX IF NOT EXISTS idx_waste_priority    ON waste_predictions(tenant_id, priority)
  WHERE needs_immediate_collection = true;

DROP INDEX IF EXISTS idx_water_sensor;
CREATE INDEX IF NOT EXISTS idx_water_sensor      ON water_data(tenant_id, sensor_id);

DROP INDEX IF EXISTS idx_water_anomaly;
CREATE INDEX IF NOT EXISTS idx_water_anomaly     ON water_data(tenant_id, anomaly_flag)
  WHERE anomaly_flag = true;

-- 5. Helper function for RLS
CREATE OR REPLACE FUNCTION public.get_tenant_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$
  SELECT tenant_id FROM public.users WHERE id = auth.uid()
$$;

-- Replace existing policies to use this function
DROP POLICY IF EXISTS "tenant_isolation_traffic" ON traffic_predictions;
CREATE POLICY "tenant_isolation_traffic" ON traffic_predictions
  FOR ALL
  USING      (tenant_id = public.get_tenant_id())
  WITH CHECK (tenant_id = public.get_tenant_id());

DROP POLICY IF EXISTS "tenant_isolation_waste" ON waste_predictions;
CREATE POLICY "tenant_isolation_waste" ON waste_predictions
  FOR ALL
  USING      (tenant_id = public.get_tenant_id())
  WITH CHECK (tenant_id = public.get_tenant_id());

DROP POLICY IF EXISTS "tenant_isolation_water" ON water_data;
CREATE POLICY "tenant_isolation_water" ON water_data
  FOR ALL
  USING      (tenant_id = public.get_tenant_id())
  WITH CHECK (tenant_id = public.get_tenant_id());
