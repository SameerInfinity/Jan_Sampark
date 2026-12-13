import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from '../vitest.config.js';

/** Applies the Prisma migrations to the test database before any test runs. */
export default function setup() {
  if (!/_test\b/.test(TEST_DATABASE_URL)) {
    throw new Error(`Refusing to run tests against ${TEST_DATABASE_URL}: the database name must end in _test`);
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
