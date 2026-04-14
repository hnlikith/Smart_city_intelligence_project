# Smart City AI Command Center — The Next Level

This plan unites your vision for a real-time smart city map, the new Supabase schema, and an AI Assistant to actively solve municipal infrastructure problems. We are transforming the application from a passive dashboard into an interactive, intelligent command post.

## Goal Description

We will deploy the **Live Traffic Hexagon Grid (H3)** for Bangalore, storing the data in a new **Supabase Realtime schema**. Additionally, we will introduce a **Smart City AI Assistant** (a conversational copilot on the dashboard) that uses our backend ML models to actively monitor incidents, suggest emergency re-routing, and provide actionable insights.

## User Review Required

> [!IMPORTANT]
> **AI Architecture Decision:** For the AI Assistant, do you want to use OpenAI/Gemini to power the chat responses, or would you prefer a rules-based algorithmic "AI Assistant" that just formats our existing ML pipeline alerts? 
> **Map Engine:** I am assuming we proceed with `react-leaflet` and `h3-js` for the map grid.

## Proposed Changes

---

### Database Layer (Supabase)

#### [NEW] `infra/supabase/live_traffic.sql`
- Create the new schema: `live_traffic_grid` with columns (`grid_id`, `lat`, `lng`, `congestion_level`, `volume`, `updated_at`).
- Create an `ai_insights` table to log notifications and AI routing suggestions.
- Enable **Supabase Realtime** on these tables.

---

### Backend Components (NestJS API & FastAPI ML)

#### [MODIFY] `apps/api/src/modules/simulation/schema-cron.service.ts`
- Implement the 60-second cron job to run the live traffic grid simulation and save it to the new Supabase schema.

#### [NEW] `apps/api/src/modules/ai/ai.service.ts`
- Create an endpoint `POST /api/v1/ai/chat` that acts as the "brain" for the dashboard.
- The AI service will check current anomalous tickets, fetch the live H3 grid state, and generate natural language recommendations (e.g., "Warning: Water leak on MG Road. Rerouting emergency services via Indiranagar...").

---

### Frontend Map & AI Assistant (Next.js)

#### [MODIFY] `apps/web/package.json`
- Add `react-leaflet`, `leaflet`, and `h3-js` dependencies for the live city map.

#### [MODIFY] `apps/web/src/app/dashboard/traffic/page.tsx`
- Replace static dropdowns with the **Interactive Leaflet Map**.
- Automatically fetch the live grid and hook into `supabase.channel()` to watch for real-time traffic updates.

#### [NEW] `apps/web/src/components/AiAssistantCopilot.tsx`
- Create a floating Chat/Assistant UI widget that can slide out on the dashboard.
- The Assistant will render the exact **Emergency Routing** visual paths suggested by the ML microservice alongside conversational text.

## Open Questions

> [!WARNING]
> Regarding the interactive map: Do you already have a Mapbox API token, or should we use free OpenStreetMap tiles for the interactive `react-leaflet` grid covering Bangalore?

## Verification Plan

### Automated/Manual Verification
1. **Schema Check:** Execute `live_traffic.sql` in Supabase; verify table creations.
2. **Real-time Map Test:** Start the local NestJS cron job, open the Next.js traffic dashboard, and visually watch the colored grid update automatically every 60 seconds without page reloads.
3. **AI Assistant Demo:** Open the floating AI Copilot window, ask a mock question or trigger an emergency incident, and ensure the AI responds with an actionable routing map and incident context.
