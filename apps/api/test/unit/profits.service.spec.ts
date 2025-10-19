import { PrismaService } from '../../src/prisma/prisma.service';
import { ProfitsService } from '../../src/modules/profits/profits.service';
import { QueueService } from '../../src/common/services/queue.service';

const createPrismaMock = () => ({
  profitEntry: {
    create: jest.fn()
  }
}) as unknown as PrismaService;

const createQueueMock = () => ({
  enqueueProfitImport: jest.fn(),
  enqueueBonusDistribute: jest.fn()
}) as unknown as QueueService;

describe('ProfitsService queue integration', () => {
  let prisma: PrismaService;
  let queue: QueueService;
  let service: ProfitsService;

  beforeEach(() => {
    prisma = createPrismaMock();
    queue = createQueueMock();
    service = new ProfitsService(prisma, queue);
  });

  it('creates manual profit and enqueues bonus distribution', async () => {
    const dto = {
      userId: 'user-1',
      windsorAccountId: 'account-1',
      amountUSD: 10,
      profitDate: '2024-01-01',
      note: 'manual'
    };

    jest.spyOn(prisma.profitEntry, 'create').mockResolvedValue({ id: 'profit-1', ...dto } as any);
    const enqueueSpy = jest.spyOn(queue, 'enqueueBonusDistribute').mockResolvedValue({} as any);

    const result = await service.createManual(dto);

    expect(prisma.profitEntry.create).toHaveBeenCalled();
    expect(result.id).toBe('profit-1');
    expect(enqueueSpy).toHaveBeenCalledWith(
      expect.objectContaining({ profitEntryIds: ['profit-1'] })
    );
  });

  it('enqueues profit import jobs with requester info', async () => {
    jest.spyOn(queue, 'enqueueProfitImport').mockResolvedValue({ id: 'job-1' } as any);

    const payload = {
      entries: [
        {
          userEmail: 'user@example.com',
          windsorEmail: 'windsor@example.com',
          amountUSD: 100,
          profitDate: '2024-01-01'
        }
      ]
    };

    const result = await service.enqueueImport('admin-1', payload as any);

    expect(queue.enqueueProfitImport).toHaveBeenCalledWith(
      expect.objectContaining({
        requestedBy: 'admin-1',
        entries: payload.entries
      })
    );
    expect(result).toEqual({ jobId: 'job-1' });
  });
});
