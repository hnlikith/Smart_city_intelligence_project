import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SchemaCronService } from './schema-cron.service';
import { SupabaseModule } from '../../supabase/supabase.module';

@Module({
  imports: [HttpModule, SupabaseModule],
  providers: [SchemaCronService],
})
export class SimulationModule {}
