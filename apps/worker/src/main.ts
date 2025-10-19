import { Queue, Worker } from 'bullmq';
import { config } from 'dotenv';
import { PrismaClient, Prisma, ProfitSource, ProfitStatus, PayoutStatus } from '@prisma/client';
import {
  appConfigSchema,
  defaultAppConfig,
  BonusDistributeJobPayload,
  ProfitImportJobEntry,
  ProfitImportJobPayload,
  buildRedisConnectionConfig
} from '@windsor/core';

config();

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const connection = { connection: buildRedisConnectionConfig(redisUrl) };

const prisma = new PrismaClient();
const bonusQueue = new Queue<BonusDistributeJobPayload>('bonus-distribute', connection);

const profitImportWorker = new Worker<ProfitImportJobPayload>(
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
            note: entry.note ?? null,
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
      await bonusQueue.add('bonus-distribute', {
        profitEntryIds: createdIds,
        requestedAt: new Date().toISOString()
      });
    }

    console.info('[profit-import] job %s finished: %d created, %d failed', job.id, createdIds.length, failed.length);
    return { created: createdIds.length, failed };
  },
  connection
);

const bonusDistributeWorker = new Worker<BonusDistributeJobPayload>(
  'bonus-distribute',
  async job => {
    const profitEntryIds = job.data.profitEntryIds ?? [];
    if (profitEntryIds.length === 0) {
      return { distributed: 0 };
    }

    const settingsRow = await prisma.setting.findUnique({ where: { key: 'app.config' } });
    const config = settingsRow?.valueJSON ? appConfigSchema.parse(settingsRow.valueJSON) : defaultAppConfig;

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

    console.info('[bonus-distribute] job %s finished: %d entries processed', job.id, distributedCount);
    return { distributed: distributedCount };
  },
  connection
);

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
      const bonusAmount = new Prisma.Decimal(amountUSD)
        .mul(level.percent)
        .toDecimalPlaces(6);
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

const shutdown = async () => {
  await profitImportWorker.close();
  await bonusDistributeWorker.close();
  await bonusQueue.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
