import { defineConfig } from 'vitest/config';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Integration tests run the real Express app against a separate Postgres
 * database (jansampark_test, created by docker/init-test-db.sql). The schema
 * is migrated once in tests/global-setup.ts; each test file resets the data.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://jansampark:jansampark_dev@localhost:5432/jansampark_test';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      OTP_DEV_MODE: 'true',
      STORAGE_DIR: join(tmpdir(), 'jansampark-test-storage'),
      FIREBASE_SERVICE_ACCOUNT_PATH: '',
    },
    // One database, so test files run one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
