import { Controller, Post, Get, Body, Query } from '@nestjs/common';
import { WaterService } from './water.service';
import { AnalyzeWaterDto } from './dto/analyze-water.dto';

@Controller('water')
export class WaterController {
  constructor(private readonly waterService: WaterService) {}

  @Post('analyze')
  analyze(@Body() dto: AnalyzeWaterDto) {
    return this.waterService.analyze(dto);
  }

  @Get('sensors')
  getSensors() {
    return this.waterService.getSensors();
  }

  @Get('records')
  getRecords(@Query('tenant_id') tenantId: string) {
    return this.waterService.getRecords(tenantId);
  }

  @Post('simulate-monsoon')
  simulateMonsoon(@Body() dto: { hexes: string[] }) {
    return this.waterService.triggerMonsoon(dto.hexes);
  }

  @Post('simulate-burst')
  simulateBurst(@Body() dto: { hex: string }) {
    return this.waterService.triggerPipeBurst(dto.hex);
  }
}
