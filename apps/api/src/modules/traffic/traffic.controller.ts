import { Controller, Post, Get, Body, Param, Query } from '@nestjs/common';
import { TrafficService } from './traffic.service';
import { PredictTrafficDto } from './dto/predict-traffic.dto';

@Controller('traffic')
export class TrafficController {
  constructor(private readonly trafficService: TrafficService) {}

  @Post('predict')
  predict(@Body() dto: PredictTrafficDto) {
    return this.trafficService.predict(dto);
  }

  @Get('history/:location')
  getHistory(@Param('location') location: string) {
    return this.trafficService.getHistory(location);
  }

  @Get('records')
  getRecords(@Query('tenant_id') tenantId: string) {
    return this.trafficService.getRecords(tenantId);
  }

  /** GET /api/v1/traffic/city-snapshot — all H3 hexagons across Bangalore */
  @Get('city-snapshot')
  getCitySnapshot() {
    return this.trafficService.getCitySnapshot();
  }

  /** GET /api/v1/traffic/area-history?area=Koramangala */
  @Get('area-history')
  getAreaHistory(@Query('area') area: string) {
    return this.trafficService.getAreaHistory(area || 'MG Road');
  }

  /** POST /api/v1/traffic/optimize-signals — compute adaptive signal plans */
  @Post('optimize-signals')
  optimizeSignals() {
    return this.trafficService.computeSignalPlans();
  }
}
