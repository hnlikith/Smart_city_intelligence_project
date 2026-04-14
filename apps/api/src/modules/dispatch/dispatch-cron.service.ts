import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SupabaseService } from '../../supabase/supabase.service';
import * as h3 from 'h3-js';

@Injectable()
export class DispatchCronService {
  private readonly logger = new Logger(DispatchCronService.name);

  constructor(private readonly supabase: SupabaseService) {}

  // Run every 2 seconds to simulate fast movement of emergency vehicle
  @Cron('*/2 * * * * *')
  async handleCron() {
    try {
      const client = this.supabase.getClient();
      
      // Fetch active emergencies
      const { data: emergencies, error } = await client
        .from('active_emergencies')
        .select('*')
        .eq('is_active', true);

      if (error) {
        this.logger.error(`Error fetching active emergencies: ${error.message}`);
        return;
      }

      for (const emergency of emergencies) {
        const path = emergency.path_h3_indexes as string[];
        let currentIndex = emergency.current_hex_index;
        
        // Advance the vehicle
        currentIndex += 1;

        if (currentIndex >= path.length) {
          // Reached destination
          await client.from('active_emergencies')
                      .update({ is_active: false })
                      .eq('id', emergency.id);
          this.logger.log(`Emergency ${emergency.id} reached destination.`);
          continue;
        }

        // Update emergency vehicle position
        await client.from('active_emergencies')
                    .update({ current_hex_index: currentIndex })
                    .eq('id', emergency.id);

        // Preemption logic: clear traffic in current hex and next 2 hexes
        const lookahead = 2;
        const hexesToClear = path.slice(currentIndex, Math.min(currentIndex + lookahead + 1, path.length));

        if (hexesToClear.length > 0) {
          const { error: upsertError } = await client
            .from('live_traffic_grid')
            .upsert(
              hexesToClear.map(hex => {
                const [lat, lng] = h3.cellToLatLng(hex);
                return {
                  h3_index: hex,
                  lat,
                  lng,
                  volume: 0,
                  congestion_level: 'Low', // Overriding it to low for green corridor
                  last_updated: new Date().toISOString()
                };
              }),
              { onConflict: 'h3_index' }
            );
            
          if (upsertError) {
            this.logger.warn(`Failed to preempt traffic for ${emergency.id}: ${upsertError.message}`);
          }
        }
      }
    } catch (e) {
      this.logger.error(`Error in DispatchCronService: ${e.message}`, e.stack);
    }
  }
}
