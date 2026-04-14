import { Module } from '@nestjs/common';
import { WaterController } from './water.controller';
import { WaterService } from './water.service';
import { MlClientService } from '../../services/ml-client.service';
import { DispatchModule } from '../dispatch/dispatch.module';
import { WaterCronService } from './water-cron.service';
import { SupabaseModule } from '../../supabase/supabase.module';

@Module({
  imports: [DispatchModule, SupabaseModule],
  controllers: [WaterController],
  providers: [WaterService, MlClientService, WaterCronService],
})
export class WaterModule {}

