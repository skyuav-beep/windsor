import { z } from 'zod';

export const bonusLevelSchema = z.object({
  level: z.number().int().min(1),
  percent: z.number().min(0)
});

export const bonusConfigSchema = z.object({
  mode: z.enum(['sync', 'async']).default('sync'),
  levels: z.array(bonusLevelSchema).max(2),
  minUnit: z.number().min(0)
});

export const withdrawConfigSchema = z.object({
  feeUSD: z.number().min(0),
  minUSD: z.number().min(0),
  dailyCapUSD: z.number().min(0)
});

export const securityConfigSchema = z.object({
  otpRequiredOnPayout: z.boolean().default(true)
});

export const adminUiConfigSchema = z.object({
  themeDefault: z.enum(['dark', 'light', 'system']).default('dark')
});

export const appConfigSchema = z.object({
  bonus: bonusConfigSchema,
  withdraw: withdrawConfigSchema,
  security: securityConfigSchema,
  adminUi: adminUiConfigSchema,
  integrations: z.record(z.any()).optional()
});

export type AppConfig = z.infer<typeof appConfigSchema>;

export const defaultAppConfig: AppConfig = {
  bonus: {
    mode: 'sync',
    levels: [
      { level: 1, percent: 0 },
      { level: 2, percent: 0 }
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
};

export * from './turnstile';
export * from './otp';
export * from './email';
export * from './jobs';
export * from './utils/redis';
