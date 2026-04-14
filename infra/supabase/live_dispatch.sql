-- ============================================================
-- Bangalore Live Traffic - Active Emergencies schema
-- ============================================================

CREATE TABLE IF NOT EXISTS public.active_emergencies (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  type text NOT NULL, -- e.g., 'AMBULANCE', 'FIRE_TRUCK'
  path_h3_indexes jsonb NOT NULL, -- Array of H3 indexes representing the full path
  current_hex_index integer NOT NULL DEFAULT 0, -- Current position in the path array
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.active_emergencies ENABLE ROW LEVEL SECURITY;

-- Allow all reads (public map needs to read)
DROP POLICY IF EXISTS "Map can read emergencies" ON public.active_emergencies;
CREATE POLICY "Map can read emergencies"
  ON public.active_emergencies
  FOR SELECT
  USING (true);

-- Allow service keys to upsert data (nestjs backend)
DROP POLICY IF EXISTS "API Service can update emergencies" ON public.active_emergencies;
CREATE POLICY "API Service can update emergencies"
  ON public.active_emergencies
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
    WHERE pubname = 'supabase_realtime' AND tablename = 'active_emergencies'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.active_emergencies;
  END IF;
END $$;
