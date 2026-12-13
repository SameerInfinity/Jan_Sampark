import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { startJobs } from './jobs.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info(`Jan Sampark API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  if (env.OTP_DEV_MODE) logger.warn('OTP dev mode is ON — verification codes are logged and returned by the API');
});
const stopJobs = startJobs();

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  stopJobs();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => logger.error({ reason }, 'Unhandled promise rejection'));
