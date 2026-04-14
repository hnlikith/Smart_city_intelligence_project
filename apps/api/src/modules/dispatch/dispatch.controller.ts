import { Controller, Get, Post, Body, Request, UseGuards } from '@nestjs/common';
import { DispatchService } from './dispatch.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@Controller('dispatch')
export class DispatchController {
  constructor(private readonly dispatchService: DispatchService) {}

  @UseGuards(JwtAuthGuard)
  @Get('tickets')
  async getTickets(@Request() req) {
    const tenantId = req.user.tenantId;
    return this.dispatchService.getActiveTickets(tenantId);
  }

  // Intentionally leaving this unprotected for demo purposes 
  // so the dashboard can easily trigger it without complex auth logic.
  @Post('green-corridor')
  async triggerGreenCorridor(
    @Body() body: { startLat: number; startLng: number; endLat: number; endLng: number; type?: string }
  ) {
    return this.dispatchService.triggerGreenCorridor(
      body.startLat,
      body.startLng,
      body.endLat,
      body.endLng,
      body.type
    );
  }
}
