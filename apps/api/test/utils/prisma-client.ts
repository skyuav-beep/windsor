export enum UserRole {
  USER = 'USER',
  MANAGER = 'MANAGER',
  ADMIN = 'ADMIN',
  OWNER = 'OWNER'
}

export enum AccountStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export enum ProfitSource {
  MANUAL = 'MANUAL',
  EXCEL = 'EXCEL'
}

export enum ProfitStatus {
  PENDING = 'PENDING',
  PROCESSED = 'PROCESSED',
  FAILED = 'FAILED'
}

export enum PayoutStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED'
}

export enum WithdrawalStatus {
  PENDING = 'PENDING',
  PAYING = 'PAYING',
  PAID = 'PAID',
  REJECTED = 'REJECTED'
}

export enum TicketStatus {
  OPEN = 'OPEN',
  ANSWERED = 'ANSWERED',
  CLOSED = 'CLOSED'
}

export enum LedgerType {
  BONUS = 'BONUS',
  ADJUSTMENT = 'ADJUSTMENT',
  WITHDRAWAL = 'WITHDRAWAL'
}

export enum LedgerDirection {
  CREDIT = 'CREDIT',
  DEBIT = 'DEBIT'
}

export enum WalletType {
  BNB = 'BNB',
  USDT = 'USDT'
}

type WhereClause<T> = Partial<{
  id: string;
  id_in: string[];
  email: string;
  userId: string;
  profitEntryId_in: string[];
  key: string;
  source: string;
}>;

const randomId = () => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { randomUUID } = require('crypto');
    return randomUUID();
  } catch {
    return Math.random().toString(36).slice(2);
  }
};

export class PrismaClient {
  private users: Array<any> = [];
  private windsorAccounts: Array<any> = [];
  private profitEntries: Array<any> = [];
  private bonusPayouts: Array<any> = [];
  private settings: Map<string, any> = new Map();

  async $connect(): Promise<void> {
    // no-op for mocked client
  }

  async $disconnect(): Promise<void> {
    // no-op for mocked client
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  $on(_event: string, _callback: (...args: unknown[]) => void): void {
    // no-op
  }

  async $transaction<T>(actions: Array<Promise<T>>): Promise<T[]> {
    return Promise.all(actions);
  }

  setting = {
    upsert: async ({ where, update, create }: any) => {
      const existing = this.settings.get(where.key);
      if (existing) {
        const merged = { ...existing, ...update };
        this.settings.set(where.key, merged);
        return merged;
      }
      const record = { ...create };
      this.settings.set(create.key, record);
      return record;
    },
    findUnique: async ({ where }: any) => {
      return this.settings.get(where.key) ?? null;
    }
  };

  user = {
    create: async ({ data }: any) => {
      const id = data.id ?? randomId();
      const record = { ...data, id, createdAt: data.createdAt ?? new Date(), referrerId: data.referrerId ?? null };
      this.users.push(record);
      return record;
    },
    findMany: async ({ orderBy }: any = {}) => {
      const result = [...this.users];
      if (orderBy?.createdAt === 'asc') {
        result.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      } else if (orderBy?.createdAt === 'desc') {
        result.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      }
      return result;
    },
    findUnique: async ({ where, select }: any) => {
      const user = this.users.find(u => (where.id ? u.id === where.id : u.email === where.email));
      if (!user) {
        return null;
      }
      if (select) {
        const picked: any = {};
        Object.keys(select).forEach(key => {
          if (select[key]) {
            picked[key] = user[key];
          }
        });
        return picked;
      }
      return user;
    },
    findFirst: async ({ where }: any) => {
      return (
        this.users.find(user => {
          if (where?.email && user.email !== where.email) {
            return false;
          }
          if (where?.id && user.id !== where.id) {
            return false;
          }
          return true;
        }) ?? null
      );
    },
    findFirstOrThrow: async (args: any) => {
      const result = await this.user.findFirst(args);
      if (!result) {
        throw new Error('Record not found');
      }
      return result;
    },
    deleteMany: async ({ where }: any) => {
      if (!where?.id?.in) {
        return { count: 0 };
      }
      const ids: string[] = where.id.in;
      const before = this.users.length;
      this.users = this.users.filter(user => !ids.includes(user.id));
      return { count: before - this.users.length };
    }
  };

  windsorAccount = {
    create: async ({ data }: any) => {
      const id = data.id ?? randomId();
      const record = { ...data, id, createdAt: data.createdAt ?? new Date() };
      this.windsorAccounts.push(record);
      return record;
    },
    findFirst: async ({ where }: any) => {
      return (
        this.windsorAccounts.find(account => {
          if (where?.userId && account.userId !== where.userId) {
            return false;
          }
          if (where?.windsorEmail && account.windsorEmail !== where.windsorEmail) {
            return false;
          }
          return true;
        }) ?? null
      );
    },
    findFirstOrThrow: async (args: any) => {
      const result = await this.windsorAccount.findFirst(args);
      if (!result) {
        throw new Error('Record not found');
      }
      return result;
    },
    deleteMany: async ({ where }: any) => {
      if (!where?.id?.in) {
        return { count: 0 };
      }
      const ids: string[] = where.id.in;
      const before = this.windsorAccounts.length;
      this.windsorAccounts = this.windsorAccounts.filter(account => !ids.includes(account.id));
      return { count: before - this.windsorAccounts.length };
    }
  };

  profitEntry = {
    create: async ({ data }: any) => {
      const id = data.id ?? randomId();
      const record = {
        ...data,
        id,
        amountUSD: data.amountUSD,
        profitDate: data.profitDate instanceof Date ? data.profitDate : new Date(data.profitDate)
      };
      this.profitEntries.push(record);
      return record;
    },
    findMany: async ({ where, include }: any = {}) => {
      let result = [...this.profitEntries];
      if (where?.source) {
        result = result.filter(entry => entry.source === where.source);
      }
      if (where?.id?.in) {
        const idSet = new Set(where.id.in);
        result = result.filter(entry => idSet.has(entry.id));
      }
      if (include?.user?.select) {
        result = result.map(entry => {
          const user = this.users.find(u => u.id === entry.userId) ?? null;
          if (!user) {
            return entry;
          }
          const selected: any = {};
          Object.keys(include.user.select).forEach(key => {
            if (include.user.select[key]) {
              selected[key] = user[key];
            }
          });
          return { ...entry, user: selected };
        });
      }
      return result;
    },
    deleteMany: async ({ where }: any) => {
      if (!where?.id?.in) {
        return { count: 0 };
      }
      const ids: string[] = where.id.in;
      const before = this.profitEntries.length;
      this.profitEntries = this.profitEntries.filter(entry => !ids.includes(entry.id));
      return { count: before - this.profitEntries.length };
    }
  };

  bonusPayout = {
    create: async ({ data }: any) => {
      const id = data.id ?? randomId();
      const record = { ...data, id };
      this.bonusPayouts.push(record);
      return record;
    },
    findMany: async ({ where }: any = {}) => {
      let result = [...this.bonusPayouts];
      if (where?.profitEntryId?.in) {
        const idSet = new Set(where.profitEntryId.in);
        result = result.filter(bonus => idSet.has(bonus.profitEntryId));
      }
      return result;
    },
    deleteMany: async ({ where }: any) => {
      if (!where?.id?.in) {
        return { count: 0 };
      }
      const ids: string[] = where.id.in;
      const before = this.bonusPayouts.length;
      this.bonusPayouts = this.bonusPayouts.filter(bonus => !ids.includes(bonus.id));
      return { count: before - this.bonusPayouts.length };
    }
  };
}

export const Prisma = {
  Decimal: class MockDecimal {
    private readonly value: number;

    constructor(value: number | string | MockDecimal) {
      if (value instanceof MockDecimal) {
        this.value = value.value;
      } else {
        this.value = Number(value);
      }
    }

    toDecimalPlaces(_places?: number): MockDecimal {
      return new MockDecimal(this.value);
    }

    toNumber(): number {
      return this.value;
    }

    mul(multiplier: number): MockDecimal {
      return new MockDecimal(this.value * multiplier);
    }
  }
};

export default PrismaClient;
