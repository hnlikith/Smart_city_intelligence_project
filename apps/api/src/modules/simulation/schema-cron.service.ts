import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { HttpService } from '@nestjs/axios';
import { SupabaseService } from '../../supabase/supabase.service';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class SchemaCronService {
  private readonly logger = new Logger(SchemaCronService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly supabaseService: SupabaseService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleCron() {
    this.logger.debug('Running live traffic simulation cron job...');
    try {
      // Correct ML endpoint: /live/city-snapshot (returns { cells: [...] })
      const response = await firstValueFrom(
        this.httpService.get('http://localhost:8000/live/city-snapshot'),
      );
      const data = response.data;

      if (!data || !data.cells || data.cells.length === 0) {
        this.logger.warn('No cell data returned from ML service');
        return;
      }

      this.logger.debug(`Fetched ${data.cells.length} cells. Upserting to Supabase...`);

      const client = this.supabaseService.getClient();
      const { error } = await client
        .from('live_traffic_grid')
        .upsert(
          data.cells.map((cell: any) => ({
            h3_index:         cell.h3_index,
            lat:              cell.lat,
            lng:              cell.lon ?? cell.lng ?? 0,
            volume:           cell.predicted_volume ?? cell.volume ?? 0,
            congestion_level: cell.congestion_level,
            last_updated:     new Date().toISOString(),
          })),
          { onConflict: 'h3_index' }
        );

      if (error) {
        this.logger.error(`Supabase upsert error: ${error.message}`, error);
      } else {
        this.logger.log(`live_traffic_grid updated — ${data.cells.length} cells.`);
      }
    } catch (error: any) {
      this.logger.error(`Cron error: ${error.message}`, error.stack);
    }
  }
}
