import { Injectable } from '@nestjs/common';
import { MlClientService } from '../../services/ml-client.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { PredictWasteDto } from './dto/predict-waste.dto';
import { DispatchService } from '../dispatch/dispatch.service';

@Injectable()
export class WasteService {
  constructor(
    private mlClient: MlClientService,
    private supabase: SupabaseService,
    private dispatchService: DispatchService,
  ) {}

  async predict(dto: PredictWasteDto) {
    const prediction = await this.mlClient.callWastePredict(dto);

    if (dto.tenant_id) {
      await this.supabase.insertRecord('waste_predictions', {
        tenant_id: dto.tenant_id,
        zone: dto.zone,
        current_fill_level: dto.current_fill_level,
        predicted_full_in_hours: prediction.predicted_full_in_hours,
        needs_immediate_collection: prediction.needs_immediate_collection,
        priority: prediction.priority,
      });

      if (prediction.needs_immediate_collection || dto.current_fill_level > 90) {
        await this.dispatchService.createTicket({
          tenantId: dto.tenant_id,
          incidentType: 'WASTE_OVERFLOW',
          priority: prediction.priority === 'Critical' ? 'CRITICAL' : 'MEDIUM',
          location: { zone: dto.zone },
          description: `Waste zone ${dto.zone} needs immediate collection. Current fill level: ${dto.current_fill_level}%. Predicted full in ${prediction.predicted_full_in_hours.toFixed(1)} hours.`,
        });
      }
    }

    return prediction;
  }

  async getZones() {
    return this.mlClient.getWasteZones();
  }

  async getRecords(tenantId: string) {
    return this.supabase.queryRecords('waste_predictions', tenantId);
  }

  async generateOptimizedRoutes() {
    console.log('Generating optimized waste collection routes...');
    const client = this.supabase.getClient();
    
    // 1. Fetch zones needing collection (e.g. > 85% full)
    const { data: wasteBins } = await client
      .from('waste_data')
      .select('*')
      .gt('fill_level', 85);

    if (!wasteBins || wasteBins.length === 0) {
      return { message: 'No zones currently require urgent collection.' };
    }

    // 2. Fetch traffic predictions from ML service
    const trafficSnapshot = await this.mlClient.getCitySnapshot();
    const severeTrafficAreas = trafficSnapshot?.cells
      ?.filter((cell: any) => cell.congestion_level === 'Severe')
      ?.map((cell: any) => cell.area_name) || [];

    const uniqueHotspots = Array.from(new Set<string>(severeTrafficAreas));

    // 3. Create the route plan
    const zonesToCollect = wasteBins.map(w => w.zone).join(', ');
    const avoidInstruction = uniqueHotspots.length > 0 
      ? `AVOID severe traffic zones: ${uniqueHotspots.join(', ')}` 
      : `Traffic is fully clear.`;

    // 4. Dispatch the intelligent ticket
    await this.dispatchService.createTicket({
      tenantId: '11111111-1111-1111-1111-111111111111', // default tenant
      incidentType: 'STATIC_ROUTE_OPTIMIZATION',
      priority: 'HIGH',
      location: { zones: zonesToCollect },
      description: `Daily Garbage Collection Route Generated. Target zones: ${zonesToCollect}. Routing Engine instructions: ${avoidInstruction}`
    });

    return {
      success: true,
      zonesCollected: wasteBins.length,
      trafficHotspotsAvoided: uniqueHotspots.length,
      instructions: avoidInstruction
    };
  }
}
