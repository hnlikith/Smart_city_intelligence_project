# Real-Time Bangalore Traffic Grid Implementation

This plan outlines the architecture for transforming the Smart City Traffic module from static 5-location dropdowns into an interactive, real-time spatial map spanning the entire geographic boundary of Bangalore.

## User Review Required

> [!IMPORTANT]
> Please review the strategy for generating the city grid. I am proposing we use **Uber's H3 Hexagonal Grid system (Resolution 8)**. It splits Bangalore into perfectly uniform honeycomb cells, making ML predictions fast and visually stunning on Leaflet Maps. Alternatively, we could just use a simple grid of Lat/Loc dots. Let me know if H3 is approved!

## Proposed Changes

### 1. Database Layer (Supabase)
We need a place to rapidly store and query the newest live grid states.

#### [NEW] `infra/supabase/live_traffic.sql`
- Create a `live_traffic_grid` table with columns: `grid_id` (H3 index), `lat`, `lng`, `congestion_level`, `volume`, `updated_at`.
- Enable Supabase Realtime for this table so the Next.js UI can listen to changes!

---

### 2. ML Service (FastAPI)
The ML service needs to generate predictions spatially over the bounding box.

#### [MODIFY] `apps/ml-service/requirements.txt`
- Add `h3` library for spatial indexing.
#### [NEW] `apps/ml-service/routers/live_simulation.py`
- Generate an H3 grid covering `Lat: 12.734 to 13.173, Lng: 77.408 to 77.782` (approx ~500 hexagons).
- Add endpoint `/traffic/live-grid` that predicts the traffic for *every* hexagon by passing the current time and a baseline spatial modifier (e.g. IT zones have naturally higher baselines). Add slight gaussian noise to simulate "live" data.

---

### 3. API Gateway (NestJS)
The NestJS API becomes the "engine" that powers the simulation automatically.

#### [MODIFY] `apps/api/package.json`
- Install `@nestjs/schedule` for running Cron jobs.
#### [NEW] `apps/api/src/modules/simulation/schema-cron.service.ts`
- Implement a Cron job running **every 60 seconds**.
- The job hits the ML Service `/traffic/live-grid` endpoint to get the new spatial data for Bangalore.
- It bulk-upserts the predicted hexagon data into Supabase `live_traffic_grid`, updating the `updated_at` timestamp.

---

### 4. Frontend Web (Next.js)
We need to replace the Dropdown text list with a true Command Center map.

#### [MODIFY] `apps/web/package.json`
- Install `h3-js` (to decode hexagons) and configure `react-leaflet`.
#### [MODIFY] `apps/web/src/app/dashboard/traffic/page.tsx`
- Replace the top section with a massive `<MapContainer>` centered on Bangalore.
- Fetch the initial grid load from NestJS.
- Draw Polygons (Hexagons) over the map. Color them Green, Yellow, Orange, Red based on the `congestion_level`.
- Implement a `useEffect` using `supabase.channel` to silently update the color of hexagons whenever the Cron Job updates the database! 

## Open Questions

> [!WARNING]
> Since we temporarily disabled `JwtAuthGuard` earlier, should I completely bypass Tenant authentication for this Live Map feature to speed up development? (i.e. the map acts as a public demonstration mode).

## Verification Plan

### Automated/Manual Testing
1. Run `apps/ml-service` and test the `/traffic/live-grid` via `curl` to ensure it returns hundreds of lat/long predictions in sub-seconds.
2. Run `npm run start:dev` in `apps/api` and monitor the console to verify the 60-second Cron Job successfully executes and logs "Supabase Grid Updated".
3. Open `http://localhost:3000/dashboard/traffic`, verify the map of Bangalore loads. Wait 60 seconds and visually confirm the hexagon colors randomly flow and update without needing a page refresh.
