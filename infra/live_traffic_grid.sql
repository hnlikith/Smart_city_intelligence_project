-- ============================================================
-- Bangalore Live Traffic Hexagon Grid
-- ============================================================

CREATE TABLE IF NOT EXISTS public.live_traffic_grid (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  h3_index text NOT NULL UNIQUE,     -- The Uber H3 Hexagon ID (e.g. '8861892801fffff')
  lat double precision NOT NULL,     -- Center latitude of the hexagon
  lng double precision NOT NULL,     -- Center longitude of the hexagon
  volume integer NOT NULL DEFAULT 0, -- ML Predicted vehicles/hour
  congestion_level text NOT NULL,    -- Low, Moderate, High, Severe
  last_updated timestamptz DEFAULT now()
);

-- Enable RLS (we unrestrict it for the dashboard map)
ALTER TABLE public.live_traffic_grid ENABLE ROW LEVEL SECURITY;

-- Allow all reads (public map)
CREATE POLICY "Map Grid is openly readable"
  ON public.live_traffic_grid
  FOR SELECT
  USING (true);

-- Allow service keys to upsert data (the NestJS cron job bypassing RLS using service key)
CREATE POLICY "API Service can update grid"
  ON public.live_traffic_grid
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================
-- Enable Supabase Realtime for this table
-- ============================================================
-- Note: You may need to manually enable Realtime via the Supabase Dashboard as well:
-- Database -> Replication -> Click '1 table' -> Enable `live_traffic_grid`
DROP PUBLICATION IF EXISTS supabase_realtime CASCADE;
CREATE PUBLICATION supabase_realtime FOR TABLE public.live_traffic_grid;
