import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SupabaseService } from '../../supabase/supabase.service';
import * as h3 from 'h3-js';

@Injectable()
export class WaterCronService {
  private readonly logger = new Logger(WaterCronService.name);

  constructor(private readonly supabase: SupabaseService) {}

  // Run every 10 seconds to ensure flooded grids remain blocked
  // even if the ML traffic simulation tries to predict normal flow
  @Cron('*/10 * * * * *')
  async handleCron() {
    try {
      const client = this.supabase.getClient();
      
      const { data: floods, error } = await client
        .from('waterlogging_events')
        .select('*')
        .eq('is_flooded', true);

      if (error) {
        this.logger.error(`Error fetching waterlogging events: ${error.message}`);
        return;
      }

      if (floods && floods.length > 0) {
        const hexesToClear = floods.map(f => f.h3_index);
        
        // Impose maximum congestion on flooded hexes
        const { error: upsertError } = await client
          .from('live_traffic_grid')
          .upsert(
            hexesToClear.map(hex => {
              const [lat, lng] = h3.cellToLatLng(hex);
              return {
                h3_index: hex,
                lat,
                lng,
                volume: 2400, // Massive bottleneck volume
                congestion_level: 'Severe',
                last_updated: new Date().toISOString()
              };
            }),
            { onConflict: 'h3_index' }
          );
          
        if (upsertError) {
          this.logger.warn(`Failed to override traffic for flooded hexes: ${upsertError.message}`);
        } else {
          this.logger.debug(`Applied severe flood bottleneck to ${floods.length} hexes.`);
        }
      }
    } catch (e) {
      this.logger.error(`Error in WaterCronService: ${e.message}`, e.stack);
    }
  }
}
