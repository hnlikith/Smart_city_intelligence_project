import { Controller, Post, Get, Body, Query } from '@nestjs/common';
import { WasteService } from './waste.service';
import { PredictWasteDto } from './dto/predict-waste.dto';

@Controller('waste')
export class WasteController {
  constructor(private readonly wasteService: WasteService) {}

  @Post('predict')
  predict(@Body() dto: PredictWasteDto) {
    return this.wasteService.predict(dto);
  }

  @Get('zones')
  getZones() {
    return this.wasteService.getZones();
  }

  @Get('records')
  getRecords(@Query('tenant_id') tenantId: string) {
    return this.wasteService.getRecords(tenantId);
  }

  @Post('dispatch-routes')
  dispatchRoutes() {
    return this.wasteService.generateOptimizedRoutes();
  }
}
