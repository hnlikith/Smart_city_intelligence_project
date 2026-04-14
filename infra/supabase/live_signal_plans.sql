-- ============================================================
-- Bangalore Adaptive Traffic Signal Optimization Plans
-- ============================================================

CREATE TABLE IF NOT EXISTS public.signal_plans (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  h3_index text NOT NULL UNIQUE,         -- The intersection hex
  area_name text,                        -- Human-readable zone name
  congestion_level text NOT NULL,        -- Copied from live_traffic_grid
  volume integer NOT NULL DEFAULT 0,
  green_phase_s integer NOT NULL,        -- Computed green phase in seconds
  red_phase_s integer NOT NULL,          -- Computed red phase in seconds
  plan_mode text NOT NULL DEFAULT 'NORMAL', -- NORMAL | SURGE | GREEN_WAVE | EMERGENCY
  computed_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.signal_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Signal plans publicly readable" ON public.signal_plans;
CREATE POLICY "Signal plans publicly readable"
  ON public.signal_plans
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "API Service can write signal plans" ON public.signal_plans;
CREATE POLICY "API Service can write signal plans"
  ON public.signal_plans
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- Enable Supabase Realtime
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'signal_plans'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.signal_plans;
  END IF;
END $$;
