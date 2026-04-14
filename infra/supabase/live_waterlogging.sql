-- ============================================================
-- Bangalore Live Traffic - Waterlogging Preemption Schema
-- ============================================================

CREATE TABLE IF NOT EXISTS public.waterlogging_events (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  h3_index text NOT NULL UNIQUE,     -- The affected hexagon
  water_level_mm integer NOT NULL DEFAULT 0,
  is_flooded boolean NOT NULL DEFAULT false,
  cleared_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.waterlogging_events ENABLE ROW LEVEL SECURITY;

-- Allow all reads (public map needs to read)
DROP POLICY IF EXISTS "Map can read waterlogging" ON public.waterlogging_events;
CREATE POLICY "Map can read waterlogging"
  ON public.waterlogging_events
  FOR SELECT
  USING (true);

-- Allow service keys to upsert data (nestjs backend)
DROP POLICY IF EXISTS "API Service can update waterlogging" ON public.waterlogging_events;
CREATE POLICY "API Service can update waterlogging"
  ON public.waterlogging_events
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
    WHERE pubname = 'supabase_realtime' AND tablename = 'waterlogging_events'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.waterlogging_events;
  END IF;
END $$;
