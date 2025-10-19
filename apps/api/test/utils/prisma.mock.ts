export const createPrismaMock = () => ({
  $connect: jest.fn().mockResolvedValue(undefined),
  $disconnect: jest.fn().mockResolvedValue(undefined),
  $transaction: jest.fn().mockImplementation(async (args: any[]) => Promise.all(args)),
  user: {
    findUnique: jest.fn(),
    update: jest.fn()
  },
  emailVerification: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn()
  },
  setting: {
    findUnique: jest.fn(),
    upsert: jest.fn()
  },
  windsorAccount: {
    create: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn()
  },
  profitEntry: {
    create: jest.fn()
  },
  bonusPayout: {
    findMany: jest.fn(),
    create: jest.fn()
  },
  withdrawalRequest: {
    create: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn()
  },
  announcement: {
    findMany: jest.fn(),
    create: jest.fn()
  },
  ticket: {
    findMany: jest.fn(),
    create: jest.fn()
  }
});
