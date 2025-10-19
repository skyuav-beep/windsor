import { PrismaClient, UserRole } from '@prisma/client';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();

async function main() {
  await prisma.setting.upsert({
    where: { key: 'app.config' },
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
        withdraw: { feeUSD: 3, minUSD: 50, dailyCapUSD: 5000 },
        security: { otpRequiredOnPayout: true },
        adminUi: { themeDefault: 'dark' }
      }
    },
    update: {}
  });

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com';
  const passwordHash = process.env.SEED_ADMIN_PW_HASH ?? 'REPLACE_WITH_ARGON2_HASH';

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      nickname: 'Admin',
      role: UserRole.ADMIN,
      refCode: randomBytes(4).toString('hex'),
      emailVerifiedAt: new Date()
    }
  });
}

main()
  .catch(err => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
