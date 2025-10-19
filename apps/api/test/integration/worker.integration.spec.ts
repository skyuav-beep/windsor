import { Prisma, PrismaClient, ProfitSource, ProfitStatus, PayoutStatus, UserRole } from '@prisma/client';
import IORedis from 'ioredis';
import { randomBytes } from 'crypto';
import { QueueService } from '../../src/common/services/queue.service';
import { ConfigService } from '@nestjs/config';
import { Queue, QueueOptions, Worker } from 'bullmq';
import {
  buildRedisConnectionConfig,
  defaultAppConfig,
  appConfigSchema,
  BonusDistributeJobPayload,
  ProfitImportJobPayload,
  ProfitImportJobEntry
} from '@windsor/core';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const prisma = new PrismaClient();

const unique = (prefix: string) => `${prefix}-${randomBytes(4).toString('hex')}`;

jest.setTimeout(20000);

describe('Worker end-to-end (profit-import -> bonus-distribute)', () => {
  let redis: IORedis | null = null;
  let queueService: QueueService | null = null;
  let databaseAvailable = false;
  let user1Id: string | null = null;
  let user2Id: string | null = null;
  let user1Email: string | null = null;
  let user2Email: string | null = null;
  let profitImportWorker: Worker<ProfitImportJobPayload> | null = null;
  let bonusDistributeWorker: Worker<BonusDistributeJobPayload> | null = null;
  const cleanup = {
    users: [] as string[],
    windsorAccounts: [] as string[],
    profits: [] as string[],
    bonuses: [] as string[]
  };

  beforeAll(async () => {
    try {
      redis = new IORedis(redisUrl);
      await redis.ping();
      await redis.flushall();
    } catch (error) {
      console.warn('Redis unavailable, skipping worker integration test:', (error as Error).message);
      await redis?.quit();
      redis = null;
      return;
    }

    try {
      await prisma.$connect();
      databaseAvailable = true;
    } catch (error) {
      console.warn('Database unavailable, skipping worker integration test:', (error as Error).message);
      await redis.quit();
      redis = null;
      return;
    }

    const config = {
      get: <T>(key: string, defaultValue?: T) =>
        key === 'REDIS_URL' ? (redisUrl as unknown as T) : (defaultValue as T)
    } as unknown as ConfigService;
    queueService = new QueueService(config);
    const connection = buildRedisConnectionConfig(redisUrl) as QueueOptions['connection'];

    await prisma.setting.upsert({
      where: { key: 'app.config' },
      update: {
        valueJSON: {
          bonus: {
            mode: 'sync',
            levels: [
              { level: 1, percent: 0.1 },
              { level: 2, percent: 0.05 }
            ],
            minUnit: 0.000001
          },
          withdraw: {
            feeUSD: 0,
            minUSD: 0,
            dailyCapUSD: 0
          },
          security: {
            otpRequiredOnPayout: true
          },
          adminUi: {
            themeDefault: 'dark'
          }
        }
      },
      create: {
        key: 'app.config',
        valueJSON: {
          bonus: {
            mode: 'sync',
            levels: [
              { level: 1, percent: 0.1 },
              { level: 2, percent: 0.05 }
            ],
            minUnit: 0.000001
          },
          withdraw: {
            feeUSD: 0,
            minUSD: 0,
            dailyCapUSD: 0
          },
          security: {
            otpRequiredOnPayout: true
          },
          adminUi: {
            themeDefault: 'dark'
          }
        }
      }
    });

    profitImportWorker = new Worker<ProfitImportJobPayload>(
      'profit-import',
      async job => {
        const entries = job.data.entries ?? [];
        const createdIds: string[] = [];
        const failed: { entry: ProfitImportJobEntry; reason: string }[] = [];

        for (const entry of entries) {
          try {
            const user = await prisma.user.findUnique({ where: { email: entry.userEmail } });
            if (!user) {
              failed.push({ entry, reason: 'USER_NOT_FOUND' });
              continue;
            }

            const windsorAccount = await prisma.windsorAccount.findFirst({
              where: { userId: user.id, windsorEmail: entry.windsorEmail }
            });
            if (!windsorAccount) {
              failed.push({ entry, reason: 'WINDSOR_ACCOUNT_NOT_FOUND' });
              continue;
            }

            const profit = await prisma.profitEntry.create({
              data: {
                userId: user.id,
                windsorAccountId: windsorAccount.id,
                amountUSD: new Prisma.Decimal(entry.amountUSD).toDecimalPlaces(6),
                profitDate: new Date(entry.profitDate),
                note: (entry as { note?: string }).note ?? null,
                source: ProfitSource.EXCEL,
                status: ProfitStatus.PROCESSED
              }
            });

            createdIds.push(profit.id);
          } catch (error) {
            failed.push({ entry, reason: (error as Error).message ?? 'UNKNOWN_ERROR' });
          }
        }

        if (createdIds.length > 0) {
          await queueService!.enqueueBonusDistribute({
            profitEntryIds: createdIds,
            requestedAt: new Date().toISOString()
          });
        }

        return { created: createdIds.length, failed };
      },
      { connection }
    );

    bonusDistributeWorker = new Worker<BonusDistributeJobPayload>(
      'bonus-distribute',
      async job => {
        const profitEntryIds = job.data.profitEntryIds ?? [];
        if (profitEntryIds.length === 0) {
          return { distributed: 0 };
        }

        const settingsRow = await prisma.setting.findUnique({ where: { key: 'app.config' } });
        const config =
          settingsRow?.valueJSON != null ? appConfigSchema.parse(settingsRow.valueJSON) : defaultAppConfig;

        const profitEntries = await prisma.profitEntry.findMany({
          where: { id: { in: profitEntryIds } },
          include: {
            user: {
              select: {
                id: true,
                referrerId: true
              }
            }
          }
        });

        let distributedCount = 0;

        for (const entry of profitEntries) {
          distributedCount += await distributeForEntry(entry.id, entry.amountUSD, entry.user.referrerId, config.bonus.levels);
        }

        return { distributed: distributedCount };
      },
      { connection }
    );

    const admin = await prisma.user.create({
      data: {
        email: `${unique('admin')}@example.com`,
        passwordHash: 'hash',
        nickname: 'Admin',
        role: UserRole.ADMIN,
        refCode: unique('REF'),
        emailVerifiedAt: new Date()
      }
    });
    cleanup.users.push(admin.id);

    const user1 = await prisma.user.create({
      data: {
        email: `${unique('user1')}@example.com`,
        passwordHash: 'hash',
        nickname: 'User1',
        role: UserRole.USER,
        refCode: unique('REF1'),
        referrerId: admin.id,
        emailVerifiedAt: new Date()
      }
    });
    cleanup.users.push(user1.id);
    user1Id = user1.id;
    user1Email = user1.email;

    const user2 = await prisma.user.create({
      data: {
        email: `${unique('user2')}@example.com`,
        passwordHash: 'hash',
        nickname: 'User2',
        role: UserRole.USER,
        refCode: unique('REF2'),
        referrerId: user1.id,
        emailVerifiedAt: new Date()
      }
    });
    cleanup.users.push(user2.id);
    user2Id = user2.id;
    user2Email = user2.email;

    const account1 = await prisma.windsorAccount.create({
      data: {
        userId: user1.id,
        windsorEmail: `${unique('windsor1')}@windsor.com`,
        investedAmount: 100,
        currency: 'USD',
        status: 'APPROVED'
      }
    });
    const account2 = await prisma.windsorAccount.create({
      data: {
        userId: user2.id,
        windsorEmail: `${unique('windsor2')}@windsor.com`,
        investedAmount: 50,
        currency: 'USD',
        status: 'APPROVED'
      }
    });
    cleanup.windsorAccounts.push(account1.id, account2.id);
  });

  afterAll(async () => {
    if (profitImportWorker) {
      await profitImportWorker.close();
      profitImportWorker = null;
    }
    if (bonusDistributeWorker) {
      await bonusDistributeWorker.close();
      bonusDistributeWorker = null;
    }
    if (queueService) {
      await queueService.onModuleDestroy();
      queueService = null;
    }
    if (redis) {
      await redis.quit();
      redis = null;
    }

    if (!databaseAvailable) {
      return;
    }

    if (cleanup.bonuses.length) {
      await prisma.bonusPayout.deleteMany({ where: { id: { in: cleanup.bonuses } } });
    }
    if (cleanup.profits.length) {
      await prisma.profitEntry.deleteMany({ where: { id: { in: cleanup.profits } } });
    }
    if (cleanup.windsorAccounts.length) {
      await prisma.windsorAccount.deleteMany({ where: { id: { in: cleanup.windsorAccounts } } });
    }
    if (cleanup.users.length) {
      await prisma.user.deleteMany({ where: { id: { in: cleanup.users } } });
    }

    await prisma.$disconnect();
  });

  it('processes profit import and creates bonus payouts', async () => {
    if (!queueService || !databaseAvailable) {
      console.warn('Required services unavailable, skipping worker integration test.');
      return;
    }
    if (!user1Id || !user2Id || !user1Email || !user2Email) {
      throw new Error('Test users not initialized');
    }
    const account1 = await prisma.windsorAccount.findFirstOrThrow({ where: { userId: user1Id! } });
    const account2 = await prisma.windsorAccount.findFirstOrThrow({ where: { userId: user2Id! } });

    const entries = [
      {
        userEmail: user1Email!,
        windsorEmail: account1.windsorEmail,
        amountUSD: 200,
        profitDate: new Date().toISOString()
      },
      {
        userEmail: user2Email!,
        windsorEmail: account2.windsorEmail,
        amountUSD: 100,
        profitDate: new Date().toISOString()
      }
    ];

    await queueService!.enqueueProfitImport({
      entries,
      requestedBy: 'integration-test',
      requestedAt: new Date().toISOString()
    });

    const bonusQueue = new Queue('bonus-distribute', {
      connection: buildRedisConnectionConfig(redisUrl) as QueueOptions['connection']
    });
    let retries = 0;
    while (retries < 20) {
      const completed = await bonusQueue.getCompleted();
      if (completed.length > 0) {
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
      retries += 1;
    }
    await bonusQueue.close();

    const profits = await prisma.profitEntry.findMany({ where: { source: ProfitSource.EXCEL } });
    const profitIds = profits.map((p: { id: string }) => p.id);
    cleanup.profits.push(...profitIds);
    expect(profits).toHaveLength(entries.length);

    const bonuses = await prisma.bonusPayout.findMany({ where: { profitEntryId: { in: profitIds } } });
    cleanup.bonuses.push(...bonuses.map((b: { id: string }) => b.id));
    expect(bonuses.length).toBeGreaterThan(0);
    bonuses.forEach((bonus: { level: number; status: string }) => {
      expect([1, 2]).toContain(bonus.level);
      expect(bonus.status).toBe('PENDING');
    });
  });
});

async function distributeForEntry(
  profitEntryId: string,
  amountUSD: Prisma.Decimal,
  directReferrerId: string | null | undefined,
  levels: { level: number; percent: number }[]
): Promise<number> {
  let distributed = 0;
  let currentReferrerId = directReferrerId ?? null;

  const sortedLevels = [...levels].sort((a, b) => a.level - b.level).slice(0, 2);

  for (const level of sortedLevels) {
    if (!currentReferrerId) {
      break;
    }

    const referrer = await prisma.user.findUnique({
      where: { id: currentReferrerId },
      select: { id: true, referrerId: true }
    });

    if (!referrer) {
      break;
    }

    if (level.percent > 0) {
      const bonusAmount = new Prisma.Decimal(amountUSD).mul(level.percent).toDecimalPlaces(6);
      const percentDecimal = new Prisma.Decimal(level.percent).toDecimalPlaces(4);

      await prisma.bonusPayout.create({
        data: {
          profitEntryId,
          beneficiaryId: referrer.id,
          level: level.level,
          percent: percentDecimal,
          amountUSD: bonusAmount,
          status: PayoutStatus.PENDING
        }
      });

      distributed += 1;
    }

    currentReferrerId = referrer.referrerId ?? null;
  }

  return distributed;
}
