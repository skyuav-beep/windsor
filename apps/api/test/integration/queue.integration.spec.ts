import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { QueueService } from '../../src/common/services/queue.service';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const redisConnection = (() => {
  try {
    const url = new URL(redisUrl);
    const port = Number(url.port || '6379');
    return {
      host: url.hostname,
      port: Number.isNaN(port) ? 6379 : port,
      ...(url.password ? { password: url.password } : {})
    };
  } catch (err) {
    console.warn('Invalid REDIS_URL, falling back to localhost:6379', err);
    return { host: 'localhost', port: 6379 };
  }
})();

describe('QueueService (integration)', () => {
  let redis: IORedis;
  let service: QueueService;
  let available = true;

  beforeAll(async () => {
    redis = new IORedis(redisUrl);
    try {
      await redis.ping();
      await redis.flushall();
    } catch (error) {
      available = false;
      console.warn('Redis unavailable for integration test:', (error as Error).message);
      await redis.quit();
      return;
    }

    const config = {
      get: <T>(key: string, defaultValue?: T) =>
        key === 'REDIS_URL' ? (redisUrl as unknown as T) : (defaultValue as T)
    } as unknown as ConfigService;

    service = new QueueService(config);
  });

  afterAll(async () => {
    if (!available) {
      return;
    }
    await service.onModuleDestroy();
    await redis.quit();
  });

  const conditionalIt = (description: string, fn: jest.ProvidesCallback) =>
    (available ? it : it.skip)(description, fn);

  conditionalIt('stores profit-import job payload in Redis', async () => {
    const payload = {
      entries: [
        {
          userEmail: 'user@example.com',
          windsorEmail: 'windsor@example.com',
          amountUSD: 123.45,
          profitDate: '2024-01-01'
        }
      ],
      requestedBy: 'admin-1',
      requestedAt: new Date().toISOString()
    };

    const job = await service.enqueueProfitImport(payload);

    const queue = new Queue('profit-import', { connection: redisConnection });
    if (!job.id) {
      throw new Error('Expected BullMQ job to have an id');
    }
    const stored = await queue.getJob(job.id);
    await queue.close();

    expect(stored).toBeTruthy();
    expect(stored?.data).toMatchObject(payload);
  });

  conditionalIt('stores bonus-distribute job payload in Redis', async () => {
    const payload = {
      profitEntryIds: ['p1', 'p2'],
      requestedAt: new Date().toISOString()
    };

    const job = await service.enqueueBonusDistribute(payload);

    const queue = new Queue('bonus-distribute', { connection: redisConnection });
    if (!job.id) {
      throw new Error('Expected BullMQ job to have an id');
    }
    const stored = await queue.getJob(job.id);
    await queue.close();

    expect(stored).toBeTruthy();
    expect(stored?.data).toMatchObject(payload);
  });
});
