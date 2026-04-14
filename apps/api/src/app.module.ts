import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TrafficModule } from './modules/traffic/traffic.module';
import { WasteModule } from './modules/waste/waste.module';
import { WaterModule } from './modules/water/water.module';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './auth/auth.module';
import { HealthController } from './health.controller';
import { ScheduleModule } from '@nestjs/schedule';
import { SimulationModule } from './modules/simulation/simulation.module';
import { DispatchModule } from './modules/dispatch/dispatch.module';
import { AiModule } from './modules/ai/ai.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    SupabaseModule,
    AuthModule,
    TrafficModule,
    WasteModule,
    WaterModule,
    SimulationModule,
    DispatchModule,
    AiModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
