import { Module } from '@nestjs/common';

import { QueueService } from '../../common/services/queue.service';

import { ProfitsController } from './profits.controller';
import { ProfitsService } from './profits.service';

@Module({
  controllers: [ProfitsController],
  providers: [ProfitsService, QueueService]
})
export class ProfitsModule {}
