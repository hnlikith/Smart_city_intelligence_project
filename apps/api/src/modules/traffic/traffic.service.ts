import { Injectable, Logger } from '@nestjs/common';
import { MlClientService } from '../../services/ml-client.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { PredictTrafficDto } from './dto/predict-traffic.dto';

// ── Signal timing constants (seconds) ──────────────────────────────────────
const PHASE_MAP: Record<string, { green: number; red: number; mode: string }> = {
  Low:      { green: 45, red: 20, mode: 'NORMAL' },
  Moderate: { green: 55, red: 25, mode: 'NORMAL' },
  High:     { green: 75, red: 15, mode: 'SURGE'  },
  Severe:   { green: 90, red: 10, mode: 'SURGE'  },
};

@Injectable()
export class TrafficService {
  private readonly logger = new Logger(TrafficService.name);

  constructor(
    private mlClient: MlClientService,
    private supabase: SupabaseService,
  ) {}

  async predict(dto: PredictTrafficDto) {
    // Call ML service
    const prediction = await this.mlClient.callTrafficPredict(dto);

    // Persist to Supabase if tenant_id is provided
    if (dto.tenant_id) {
      await this.supabase.insertRecord('traffic_predictions', {
        tenant_id: dto.tenant_id,
        location: dto.location,
        hour: dto.hour,
        day_of_week: dto.day_of_week,
        predicted_volume: prediction.predicted_volume,
        confidence: prediction.confidence,
        congestion_level: prediction.congestion_level,
      });
    }

    return prediction;
  }

  async getHistory(location: string) {
    return this.mlClient.getTrafficHistory(location);
  }

  async getRecords(tenantId: string) {
    return this.supabase.queryRecords('traffic_predictions', tenantId);
  }

  /** Live city-wide H3 snapshot for all ~200 Bangalore hexagons */
  async getCitySnapshot() {
    return this.mlClient.getCitySnapshot();
  }

  /** 24-hour ML history for a named Bangalore area using real IST time */
  async getAreaHistory(area: string) {
    return this.mlClient.getAreaHistory(area);
  }

  /**
   * Computes adaptive signal timing plans for every hex cell in the live grid.
   * Severe / High congestion cells get longer green phases and shorter reds to prevent gridlock.
   * Results are upserted to `signal_plans` for realtime map overlay.
   */
  async computeSignalPlans() {
    this.logger.log('Computing adaptive signal plans from live grid…');
    const snapshot = await this.mlClient.getCitySnapshot();

    if (!snapshot?.cells?.length) {
      return { message: 'No live grid data available from ML service.' };
    }

    const client = this.supabase.getClient();

    const plans = snapshot.cells.map((cell: any) => {
      const phase = PHASE_MAP[cell.congestion_level] ?? PHASE_MAP.Low;
      return {
        h3_index:        cell.h3_index,
        area_name:       cell.area_name,
        congestion_level: cell.congestion_level,
        volume:          cell.predicted_volume ?? 0,
        green_phase_s:   phase.green,
        red_phase_s:     phase.red,
        plan_mode:       phase.mode,
        computed_at:     new Date().toISOString(),
        updated_at:      new Date().toISOString(),
      };
    });

    const { error } = await client
      .from('signal_plans')
      .upsert(plans, { onConflict: 'h3_index' });

    if (error) {
      this.logger.error(`Failed to upsert signal plans: ${error.message}`);
      throw error;
    }

    const surgeCells  = plans.filter(p => p.plan_mode === 'SURGE').length;
    const normalCells = plans.filter(p => p.plan_mode === 'NORMAL').length;

    this.logger.log(`Signal plans computed: ${plans.length} cells | Surge: ${surgeCells} | Normal: ${normalCells}`);

    return {
      success: true,
      totalIntersections: plans.length,
      surgeOverrides:     surgeCells,
      normalPhase:        normalCells,
      summary:            `${surgeCells} intersections switched to SURGE mode. ${normalCells} running NORMAL timing.`,
    };
  }
}
