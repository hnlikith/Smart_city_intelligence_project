import { Injectable, Logger } from '@nestjs/common';
import { MlClientService } from '../../services/ml-client.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { AnalyzeWaterDto } from './dto/analyze-water.dto';
import { DispatchService } from '../dispatch/dispatch.service';

@Injectable()
export class WaterService {
  private readonly logger = new Logger(WaterService.name);

  constructor(
    private mlClient: MlClientService,
    private supabase: SupabaseService,
    private dispatchService: DispatchService,
  ) {}

  async analyze(dto: AnalyzeWaterDto) {
    const result = await this.mlClient.callWaterAnalyze(dto);

    if (dto.tenant_id) {
      await this.supabase.insertRecord('water_data', {
        tenant_id: dto.tenant_id,
        sensor_id: dto.sensor_id,
        usage_liters: dto.usage_liters,
        pressure_bar: dto.pressure_bar,
        anomaly_flag: result.anomaly_flag,
        anomaly_score: result.anomaly_score,
        severity: result.severity,
      });

      if (result.anomaly_flag) {
        await this.dispatchService.createTicket({
          tenantId: dto.tenant_id,
          incidentType: 'WATER_ANOMALY',
          priority: result.severity === 'Critical' ? 'CRITICAL' : 'MEDIUM',
          location: { sensor_id: dto.sensor_id },
          description: `Water anomaly detected at sensor ${dto.sensor_id}. Score: ${result.anomaly_score.toFixed(2)}. Severity: ${result.severity}.`,
        });
      }
    }

    return result;
  }

  async getSensors() {
    return this.mlClient.getWaterSensors();
  }

  async getRecords(tenantId: string) {
    return this.supabase.queryRecords('water_data', tenantId);
  }

  async triggerMonsoon(hexes: string[]) {
    this.logger.log(`Simulating flash flood for hexes: ${hexes.join(', ')}`);
    const client = this.supabase.getClient();

    for (const hex of hexes) {
      await client.from('waterlogging_events').upsert({
        h3_index: hex,
        water_level_mm: Math.floor(Math.random() * 300) + 150, // 150mm to 450mm
        is_flooded: true,
        updated_at: new Date().toISOString()
      }, { onConflict: 'h3_index' });

      await this.dispatchService.createTicket({
        tenantId: '11111111-1111-1111-1111-111111111111',
        incidentType: 'FLASH_FLOOD',
        priority: 'CRITICAL',
        location: { h3_index: hex },
        description: `Severe waterlogging detected in H3 grid ${hex}. Requesting immediate water clearance task force.`
      });
    }

    return { success: true, message: 'Monsoon simulated', floodedHexes: hexes };
  }

  async triggerPipeBurst(hex: string) {
    this.logger.log(`Simulating pipe burst anomaly for hex: ${hex}`);
    const client = this.supabase.getClient();

    // Simulate statistical anomaly: high supply, low metered consumption = huge loss
    const pushedWater = Math.floor(Math.random() * 20000) + 50000; // 50k - 70k liters
    const consumedWater = Math.floor(Math.random() * 5000) + 1000;   // 1k - 6k liters
    const estimatedLoss = pushedWater - consumedWater;

    await client.from('pipe_burst_events').upsert({
      h3_index: hex,
      water_pushed_l: pushedWater,
      water_consumed_l: consumedWater,
      estimated_loss_l: estimatedLoss,
      is_active: true,
      updated_at: new Date().toISOString()
    }, { onConflict: 'h3_index' });

    await this.dispatchService.createTicket({
      tenantId: '11111111-1111-1111-1111-111111111111',
      incidentType: 'UNDERGROUND_PIPE_BURST',
      priority: 'CRITICAL',
      location: { h3_index: hex },
      description: `Massive NRW anomaly detected in H3 grid ${hex}. Supply: ${pushedWater}L. Metered Consumption: ${consumedWater}L. Estimated Loss: ${estimatedLoss}L. Requesting immediate underground engineering crew.`
    });

    return { 
      success: true, 
      message: 'Pipe burst anomaly generated', 
      h3_index: hex,
      details: { pushedWater, consumedWater, estimatedLoss }
    };
  }
}


