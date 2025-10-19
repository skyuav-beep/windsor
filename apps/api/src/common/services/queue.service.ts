import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BonusDistributeJobPayload, ProfitImportJobPayload, buildRedisConnectionConfig } from '@windsor/core';
import { Queue, QueueOptions } from 'bullmq';

type QueueFactory = (name: string, options: QueueOptions) => Queue;

const defaultQueueFactory: QueueFactory = (name, options) => new Queue(name, options);

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly options: QueueOptions;
  private readonly profitImportQueue: Queue;
  private readonly bonusDistributeQueue: Queue;

  constructor(
    private readonly config: ConfigService,
    private readonly queueFactory: QueueFactory = defaultQueueFactory
  ) {
    const redisUrl = this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    const connectionOptions = buildRedisConnectionConfig(redisUrl) as QueueOptions['connection'];
    this.options = {
      connection: connectionOptions
    };

    this.profitImportQueue = this.queueFactory('profit-import', this.options);
    this.bonusDistributeQueue = this.queueFactory('bonus-distribute', this.options);
  }

  async enqueueProfitImport(payload: ProfitImportJobPayload) {
    const job = await this.profitImportQueue.add('profit-import', payload, {
      removeOnComplete: true,
      attempts: 3
    });
    this.logger.debug(`Enqueued profit-import job ${job.id}`);
    return job;
  }

  async enqueueBonusDistribute(payload: BonusDistributeJobPayload) {
    const job = await this.bonusDistributeQueue.add('bonus-distribute', payload, {
      removeOnComplete: true,
      attempts: 3
    });
    this.logger.debug(`Enqueued bonus-distribute job ${job.id}`);
    return job;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.profitImportQueue?.close) {
      await this.profitImportQueue.close();
    }
    if (this.bonusDistributeQueue?.close) {
      await this.bonusDistributeQueue.close();
    }
  }
}
