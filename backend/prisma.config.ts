import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Falls back to the docker-compose development database so a fresh clone works
// without a .env file. Production deployments always set DATABASE_URL.
const DEV_DATABASE_URL = 'postgresql://jansampark:jansampark_dev@localhost:5432/jansampark';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? DEV_DATABASE_URL,
  },
});
