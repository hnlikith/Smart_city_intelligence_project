-- ============================================================
-- Bangalore Live Water - Pipe Burst Anomaly Monitoring Schema
-- ============================================================

CREATE TABLE IF NOT EXISTS public.pipe_burst_events (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  h3_index text NOT NULL UNIQUE,     -- The affected hexagon zone
  water_pushed_l integer NOT NULL,   -- Supply pushed from reservoir
  water_consumed_l integer NOT NULL, -- Legitimate consumption metered
  estimated_loss_l integer NOT NULL, -- Difference representing leak magnitude
  is_active boolean NOT NULL DEFAULT true,
  cleared_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pipe_burst_events ENABLE ROW LEVEL SECURITY;

-- Allow all reads (public map needs to read)
DROP POLICY IF EXISTS "Map can read pipe_bursts" ON public.pipe_burst_events;
CREATE POLICY "Map can read pipe_bursts"
  ON public.pipe_burst_events
  FOR SELECT
  USING (true);

-- Allow service keys to upsert data (nestjs backend)
DROP POLICY IF EXISTS "API Service can update pipe_bursts" ON public.pipe_burst_events;
CREATE POLICY "API Service can update pipe_bursts"
  ON public.pipe_burst_events
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- Enable Supabase Realtime for this table
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'pipe_burst_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pipe_burst_events;
  END IF;
END $$;
