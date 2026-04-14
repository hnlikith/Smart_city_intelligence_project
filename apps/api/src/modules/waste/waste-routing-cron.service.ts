import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WasteService } from './waste.service';

@Injectable()
export class WasteRoutingCronService {
  private readonly logger = new Logger(WasteRoutingCronService.name);

  constructor(private readonly wasteService: WasteService) {}

  // Run at 05:00 AM every day
  // Uses cron syntax: Seconds Minutes Hours DayOfMonth Month DayOfWeek
  @Cron('0 0 5 * * *')
  async handleDailyRouting() {
    this.logger.log('Initiating daily scheduled waste route optimization (05:00 AM)');
    try {
      const result = await this.wasteService.generateOptimizedRoutes();
      this.logger.log(`Daily Routing complete: ${JSON.stringify(result)}`);
    } catch (e) {
      this.logger.error(`Failed to execute daily waste routing: ${e.message}`, e.stack);
    }
  }
}
