import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'Smart City API',
      timestamp: new Date().toISOString(),
    };
  }
}
