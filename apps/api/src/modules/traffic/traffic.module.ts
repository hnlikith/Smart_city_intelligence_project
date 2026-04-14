import { Module } from '@nestjs/common';
import { TrafficController } from './traffic.controller';
import { TrafficService } from './traffic.service';
import { MlClientService } from '../../services/ml-client.service';

@Module({
  controllers: [TrafficController],
  providers: [TrafficService, MlClientService],
})
export class TrafficModule {}
