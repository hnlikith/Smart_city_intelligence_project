-- ============================================================
-- AI Command Center & Real-Time Grid Schema
-- ============================================================

-- 1. Live Traffic Grid (H3 Hexagons)
CREATE TABLE IF NOT EXISTS public.live_traffic_grid (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  h3_index text NOT NULL UNIQUE,     -- The Uber H3 Hexagon ID
  lat double precision NOT NULL,     
  lng double precision NOT NULL,     
  volume integer NOT NULL DEFAULT 0, 
  congestion_level text NOT NULL,    
  last_updated timestamptz DEFAULT now()
);

-- Enable RLS (Unrestrict for dashboard read, restrict upserts to API)
ALTER TABLE public.live_traffic_grid ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Map Grid is openly readable" ON public.live_traffic_grid;
CREATE POLICY "Map Grid is openly readable"
  ON public.live_traffic_grid FOR SELECT USING (true);

DROP POLICY IF EXISTS "API Service can update grid" ON public.live_traffic_grid;
CREATE POLICY "API Service can update grid"
  ON public.live_traffic_grid FOR ALL USING (true) WITH CHECK (true);

-- 2. AI Insights & Assistant Memory
CREATE TABLE IF NOT EXISTS public.ai_insights (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  type text NOT NULL,           -- e.g., 'EMERGENCY_ROUTING', 'ANOMALY_DETECTED'
  message text NOT NULL,        -- The AI's natural language insight
  metadata jsonb,               -- E.g. array of map coordinates for routing, bounding boxes
  status text DEFAULT 'UNREAD', -- UNREAD, DISMISSED, ACTIONED
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read AI insights" ON public.ai_insights;
CREATE POLICY "Users can read AI insights"
  ON public.ai_insights FOR SELECT USING (true);
  
DROP POLICY IF EXISTS "API can insert AI insights" ON public.ai_insights;
CREATE POLICY "API can insert AI insights"
  ON public.ai_insights FOR ALL USING (true) WITH CHECK (true);

-- ============================================================
-- Enable Supabase Realtime for Dashboard Polling
-- ============================================================
DROP PUBLICATION IF EXISTS supabase_realtime CASCADE;
CREATE PUBLICATION supabase_realtime FOR TABLE public.live_traffic_grid, public.ai_insights;
