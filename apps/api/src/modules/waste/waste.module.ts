import { Module } from '@nestjs/common';
import { WasteController } from './waste.controller';
import { WasteService } from './waste.service';
import { MlClientService } from '../../services/ml-client.service';
import { DispatchModule } from '../dispatch/dispatch.module';
import { WasteRoutingCronService } from './waste-routing-cron.service';
import { SupabaseModule } from '../../supabase/supabase.module';

@Module({
  imports: [DispatchModule, SupabaseModule],
  controllers: [WasteController],
  providers: [WasteService, MlClientService, WasteRoutingCronService],
})
export class WasteModule {}

