import { Controller, Post, Body, Get } from '@nestjs/common';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  async chat(@Body() body: { message: string, context?: any }) {
    return this.aiService.processChat(body.message, body.context);
  }

  @Get('insights')
  async getInsights() {
    return this.aiService.getRecentInsights();
  }
}
