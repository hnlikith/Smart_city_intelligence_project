import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SupabaseService } from '../../supabase/supabase.service';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly supabaseService: SupabaseService,
  ) {}

  async processChat(message: string, context?: any) {
    this.logger.log(`Processing AI chat: "${message}"`);
    const norm = message.toLowerCase();

    try {
      // INTENT: EMERGENCY / AMBULANCE / ROUTE
      if (norm.includes('emergency') || norm.includes('ambulance') || norm.includes('green corridor') || norm.includes('route')) {
        return await this.handleEmergencyRoute();
      }

      // INTENT: TRAFFIC / CONGESTION / GRID
      if (norm.includes('traffic') || norm.includes('congestion') || norm.includes('grid') || norm.includes('hotspot')) {
        return await this.handleTrafficStatus();
      }

      // INTENT: FLOOD / WATERLOGGING / MONSOON
      if (norm.includes('flood') || norm.includes('waterlog') || norm.includes('monsoon') || norm.includes('rain')) {
        return await this.handleFloodStatus();
      }

      // INTENT: PIPE / WATER LEAK / BURST / NRW
      if (norm.includes('pipe') || norm.includes('leak') || norm.includes('burst') || norm.includes('water loss') || norm.includes('nrw')) {
        return await this.handlePipeBurstStatus();
      }

      // INTENT: WASTE / GARBAGE / COLLECTION
      if (norm.includes('waste') || norm.includes('garbage') || norm.includes('bin') || norm.includes('collection') || norm.includes('truck')) {
        return await this.handleWasteStatus();
      }

      // INTENT: SIGNAL / TRAFFIC LIGHT
      if (norm.includes('signal') || norm.includes('light') || norm.includes('intersection') || norm.includes('green wave')) {
        return await this.handleSignalStatus();
      }

      // INTENT: STATUS / HEALTH / OVERVIEW / GREETING
      if (norm.includes('status') || norm.includes('overview') || norm.includes('summary') || norm.includes('report') || norm.includes('hello') || norm.includes('hi')) {
        return await this.handleCityOverview();
      }

      // FALLBACK: Try Ollama, gracefully degrade to built-in help
      return await this.tryOllamaOrFallback(message);

    } catch (e: any) {
      this.logger.error(`AI processing error: ${e.message}`, e.stack);
      return { reply: '⚠️ City sensors briefly went offline. Please try again in a moment.' };
    }
  }

  // ─── Intent Handlers ────────────────────────────────────────────────────────

  private async handleEmergencyRoute() {
    try {
      const response = await firstValueFrom(
        this.httpService.post('http://localhost:8000/emergency/route', {
          start_lat: 12.9716, start_lng: 77.5946,
          end_lat: 12.9352,   end_lng: 77.6245,
          vehicle_type: 'Ambulance'
        })
      );
      const rd = response.data;
      const distance = rd?.distance_km?.toFixed(1) ?? '~8';
      const eta      = rd?.eta_minutes?.toFixed(0)  ?? '~12';

      await this.logInsight('EMERGENCY_ROUTING', 'Emergency route plotted via AI Copilot.', rd);

      return {
        reply: `🚨 **Green Corridor Activated!**\n\nRoute: MG Road → Koramangala\n📍 Distance: ${distance} km\n⏱ ETA: ${eta} mins\n\nAll traffic signals along the path have been preempted. The route has been injected into your city map. Surrounding H3 cells are being cleared of congestion.`,
        action: 'DRAW_ROUTE',
        data: rd,
      };
    } catch {
      return {
        reply: `🚨 **Emergency Routing Ready**\n\nUse the **Emergency Green Corridor** panel on the map to dispatch an ambulance between any two Bangalore landmarks. The system will automatically:\n• Calculate the optimal H3 hex path\n• Preempt traffic lights along the route\n• Clear surrounding grid cells to Low congestion`,
      };
    }
  }

  private async handleTrafficStatus() {
    try {
      const response = await firstValueFrom(
        this.httpService.get('http://localhost:8000/live/city-snapshot')
      );
      const cells    = response.data?.cells ?? [];
      const severe   = cells.filter((c: any) => c.congestion_level === 'Severe');
      const high     = cells.filter((c: any) => c.congestion_level === 'High');
      const moderate = cells.filter((c: any) => c.congestion_level === 'Moderate');
      const low      = cells.filter((c: any) => c.congestion_level === 'Low');
      const totalVol = cells.reduce((s: number, c: any) => s + (c.predicted_volume ?? 0), 0);
      const worst    = Array.from(new Set(severe.map((c: any) => c.area_name))).slice(0, 3).join(', ') || 'None';
      const emoji    = severe.length > 10 ? '🔴' : severe.length > 5 ? '🟠' : '🟢';

      return {
        reply: `${emoji} **Live Bangalore Traffic Report**\n\n` +
          `📊 City-wide Volume: **${totalVol.toLocaleString()}** veh/hr across ${cells.length} H3 zones\n\n` +
          `🔴 Severe: ${severe.length} zones\n` +
          `🟠 High:   ${high.length} zones\n` +
          `🟡 Moderate: ${moderate.length} zones\n` +
          `🟢 Low:    ${low.length} zones\n\n` +
          `⚠️ **Worst hotspots:** ${worst}\n\n` +
          `_Grid refreshes every 30 seconds from the ML service._`,
      };
    } catch {
      return {
        reply: `🚦 **Traffic Module Active**\n\nThe live ML grid covers ~200 H3 hexagons across Bangalore at Resolution 8. It refreshes every 30 seconds. Check the city map for real-time colour-coded congestion.`,
      };
    }
  }

  private async handleFloodStatus() {
    const client = this.supabaseService.getClient();
    const { data: floods } = await client.from('waterlogging_events').select('*').eq('is_flooded', true);

    if (!floods || floods.length === 0) {
      return { reply: `⛈️ **Flood Status: All Clear**\n\nNo active waterlogging events detected across Bangalore. Use the **Flash Flood Simulation** panel to test the system's monsoon preemption response.` };
    }

    return {
      reply: `⛈️ **ACTIVE FLOOD WARNINGS: ${floods.length} zones**\n\n` +
        floods.slice(0, 3).map((f: any) =>
          `🌊 Hex \`${f.h3_index.slice(-6)}\` — Water level: ${f.water_level_mm}mm`
        ).join('\n') +
        `\n\n⚠️ Traffic automatically rerouted around flooded zones. Clearance crews dispatched.`,
    };
  }

  private async handlePipeBurstStatus() {
    const client = this.supabaseService.getClient();
    const { data: bursts } = await client.from('pipe_burst_events').select('*').eq('is_active', true);

    if (!bursts || bursts.length === 0) {
      return { reply: `🚰 **Water Infrastructure: No Active Leaks**\n\nAll pipe sectors show normal Supply vs. Consumption ratios. Use the **Pipe Burst Simulation** panel to trigger an NRW anomaly drill.` };
    }

    const totalLoss = bursts.reduce((s: number, b: any) => s + b.estimated_loss_l, 0);
    return {
      reply: `💥 **CRITICAL: ${bursts.length} Pipe Burst(s) Detected**\n\n` +
        `💧 Total estimated NRW loss: **${totalLoss.toLocaleString()} litres**\n\n` +
        bursts.slice(0, 3).map((b: any) =>
          `🔴 Hex \`${b.h3_index.slice(-6)}\` — Loss: ${b.estimated_loss_l.toLocaleString()}L`
        ).join('\n') +
        `\n\nEngineering crews dispatched to all affected coordinates.`,
    };
  }

  private async handleWasteStatus() {
    const client = this.supabaseService.getClient();
    const { data: bins } = await client
      .from('waste_data')
      .select('*')
      .gt('fill_level', 75)
      .order('fill_level', { ascending: false });

    if (!bins || bins.length === 0) {
      return { reply: `♻️ **Waste Collection: All Zones Normal**\n\nNo bins above 75% capacity. The 5AM daily cron generates optimised routes automatically. Use the **Waste Routing Panel** to trigger manually.` };
    }

    const critical = bins.filter((b: any) => b.fill_level > 90);
    return {
      reply: `♻️ **Waste Status Report**\n\n` +
        `🗑 **${bins.length} zones** above 75% capacity\n` +
        `⚠️ **${critical.length} zones** critically full (>90%)\n\n` +
        bins.slice(0, 4).map((b: any) =>
          `${b.fill_level > 90 ? '🔴' : '🟠'} ${b.zone}: ${b.fill_level.toFixed(0)}% full`
        ).join('\n') +
        `\n\nActivate the **Waste Routing Panel** to dispatch traffic-aware trucks now.`,
    };
  }

  private async handleSignalStatus() {
    const client = this.supabaseService.getClient();
    const { data: plans } = await client
      .from('signal_plans')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(200);

    if (!plans || plans.length === 0) {
      return { reply: `🚦 **Signal Intelligence: No plans computed yet**\n\nClick **"Optimise All City Signals"** in the dashboard. It reads the live congestion grid and assigns extended green phases to gridlocked junctions.` };
    }

    const surge   = plans.filter((p: any) => p.plan_mode === 'SURGE').length;
    const normal  = plans.filter((p: any) => p.plan_mode === 'NORMAL').length;
    const updated = new Date(plans[0].updated_at).toLocaleTimeString('en-IN');

    return {
      reply: `🚦 **Adaptive Signal Plan Active**\n\n` +
        `Last computed: ${updated} IST\n` +
        `📍 Total intersections: ${plans.length}\n` +
        `🟠 SURGE mode (90s green): ${surge} junctions\n` +
        `🟢 NORMAL mode (45s green): ${normal} junctions\n\n` +
        `Surge mode extends green phases at congested intersections to dissolve traffic buildup before it cascades.`,
    };
  }

  private async handleCityOverview() {
    try {
      const response = await firstValueFrom(
        this.httpService.get('http://localhost:8000/live/city-snapshot')
      );
      const cells  = response.data?.cells ?? [];
      const severe = cells.filter((c: any) => c.congestion_level === 'Severe').length;
      const status = severe > 10 ? '🔴 High Activity' : severe > 3 ? '🟠 Moderate Activity' : '🟢 Calm';

      return {
        reply: `🏙️ **Bangalore Smart City Command Center**\n\n` +
          `**City Status: ${status}**\n\n` +
          `Situational awareness across:\n` +
          `🚦 Traffic — ${cells.length} live H3 zones, ${severe} severe hotspots\n` +
          `🚨 Emergency — Green Corridor dispatch ready\n` +
          `⛈️ Floods — Monsoon preemption active\n` +
          `🚰 Water — NRW pipe burst detection online\n` +
          `♻️ Waste — Traffic-aware routing engine ready\n` +
          `🔦 Signals — Adaptive timing engine available\n\n` +
          `Ask me anything about any of these systems!`,
      };
    } catch {
      return {
        reply: `🏙️ **Bangalore Smart City Copilot Online**\n\nI have situational awareness across:\n🚦 Traffic congestion\n🚨 Emergency green corridors\n⛈️ Flash flood preemption\n🚰 Pipe burst (NRW) detection\n♻️ Waste collection routing\n🔦 Adaptive signal timing\n\nWhat would you like to know?`,
      };
    }
  }

  private async tryOllamaOrFallback(message: string): Promise<{ reply: string }> {
    try {
      const tagsRes = await firstValueFrom(this.httpService.get('http://127.0.0.1:11434/api/tags'));
      const models  = tagsRes.data?.models ?? [];
      if (models.length === 0) throw new Error('No Ollama models installed');
      const model = models[0].name;

      const response = await firstValueFrom(
        this.httpService.post('http://127.0.0.1:11434/api/generate', {
          model,
          prompt: `You are a Smart City AI Copilot for Bangalore. Answer concisely.\n\nUser: ${message}\nAI:`,
          stream: false,
        })
      );
      return { reply: response.data.response };
    } catch {
      this.logger.warn('Ollama unavailable — returning built-in help menu.');
      return {
        reply: `🏙️ I'm your **Bangalore Smart City Copilot!** Here's what I can help with:\n\n` +
          `🚦 \`How is traffic in Bangalore?\`\n` +
          `🚨 \`Trigger an emergency ambulance route\`\n` +
          `⛈️ \`Are there any active floods?\`\n` +
          `🚰 \`Check for pipe bursts / water leaks\`\n` +
          `♻️ \`Waste collection status\`\n` +
          `🔦 \`Traffic signal optimisation status\`\n` +
          `📊 \`City overview\``,
      };
    }
  }

  // ─── Utilities ──────────────────────────────────────────────────────────────

  async getRecentInsights() {
    const client = this.supabaseService.getClient();
    const { data } = await client
      .from('ai_insights')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);
    return data || [];
  }

  private async logInsight(type: string, message: string, metadata: any) {
    const client = this.supabaseService.getClient();
    await client.from('ai_insights').insert([{ type, message, metadata }]);
  }
}
