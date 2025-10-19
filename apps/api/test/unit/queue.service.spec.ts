import { ConfigService } from '@nestjs/config';
import { QueueService } from '../../src/common/services/queue.service';
import { Queue } from 'bullmq';

const createConfig = (redisUrl = 'redis://localhost:6379') =>
  ({
    get: <T>(key: string, defaultValue?: T) =>
      (key === 'REDIS_URL' ? (redisUrl as unknown as T) : (defaultValue as T))
  }) as unknown as ConfigService;

describe('QueueService', () => {
  const profitQueueMock = {
    add: jest.fn().mockResolvedValue({ id: 'profit-job' }),
    close: jest.fn().mockResolvedValue(undefined)
  } as unknown as Queue;
  const bonusQueueMock = {
    add: jest.fn().mockResolvedValue({ id: 'bonus-job' }),
    close: jest.fn().mockResolvedValue(undefined)
  } as unknown as Queue;

  const queueFactory = jest.fn((name: string) =>
    name === 'profit-import' ? profitQueueMock : bonusQueueMock
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates queues via factory and enqueues profit import', async () => {
    const service = new QueueService(createConfig(), queueFactory);

    const payload = { entries: [], requestedAt: new Date().toISOString(), requestedBy: 'admin' };
    const result = await service.enqueueProfitImport(payload);

    expect(queueFactory).toHaveBeenCalledWith('profit-import', expect.any(Object));
    expect(profitQueueMock.add).toHaveBeenCalledWith(
      'profit-import',
      payload,
      expect.objectContaining({ attempts: 3 })
    );
    expect(result).toEqual({ id: 'profit-job' });
  });

  it('enqueues bonus distribution jobs', async () => {
    const service = new QueueService(createConfig(), queueFactory);

    const payload = { profitEntryIds: ['a', 'b'], requestedAt: new Date().toISOString() };
    await service.enqueueBonusDistribute(payload);

    expect(bonusQueueMock.add).toHaveBeenCalledWith(
      'bonus-distribute',
      payload,
      expect.objectContaining({ removeOnComplete: true })
    );
  });

  it('closes queues on module destroy', async () => {
    const service = new QueueService(createConfig(), queueFactory);
    await service.onModuleDestroy();

    expect(profitQueueMock.close).toHaveBeenCalled();
    expect(bonusQueueMock.close).toHaveBeenCalled();
  });
});
