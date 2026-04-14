import { Module } from '@nestjs/common';
import { DispatchService } from './dispatch.service';
import { DispatchController } from './dispatch.controller';
import { SupabaseModule } from '../../supabase/supabase.module';
import { DispatchCronService } from './dispatch-cron.service';

@Module({
  imports: [SupabaseModule],
  controllers: [DispatchController],
  providers: [DispatchService, DispatchCronService],
  exports: [DispatchService],
})
export class DispatchModule {}
