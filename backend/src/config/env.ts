import 'dotenv/config';
import { z } from 'zod';

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Development defaults let a fresh clone run against the docker-compose database
 * without a .env file. In production every secret must be supplied explicitly.
 */
const devDefault = <T extends string>(value: T) => (isProduction ? undefined : value);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),

  DATABASE_URL: z
    .string()
    .min(1)
    .default(devDefault('postgresql://jansampark:jansampark_dev@localhost:5432/jansampark') as string),

  JWT_ACCESS_SECRET: z.string().min(32).default(devDefault('dev-access-secret-change-me-0123456789abcdef') as string),
  JWT_REFRESH_SECRET: z.string().min(32).default(devDefault('dev-refresh-secret-change-me-0123456789abcdef') as string),
  OTP_PEPPER: z.string().min(32).default(devDefault('dev-otp-pepper-change-me-0123456789abcdef') as string),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8080,http://localhost:5000'),

  OTP_DEV_MODE: z
    .enum(['true', 'false'])
    .default(isProduction ? 'false' : 'true')
    .transform((v) => v === 'true'),
  SMS_WEBHOOK_URL: z.string().url().optional().or(z.literal('').transform(() => undefined)),
  SMS_WEBHOOK_TOKEN: z.string().optional(),

  STORAGE_DIR: z.string().default('./storage'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(50).default(10),

  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:\n', z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
};

export type Env = typeof env;
