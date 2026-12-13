import { prisma } from './lib/prisma.js';
import { logger } from './lib/logger.js';
import { getOfficeSettings } from './services/settings.service.js';

/**
 * Housekeeping that runs inside the API process. For multiple API instances,
 * move these to a single scheduled worker (cron / cloud scheduler).
 */

/** Closes complaints that stayed RESOLVED without citizen feedback past the grace period. */
export async function autoCloseResolvedComplaints() {
  const { autoCloseResolvedDays } = await getOfficeSettings();
  const cutoff = new Date(Date.now() - autoCloseResolvedDays * 86400000);
  const due = await prisma.complaint.findMany({
    where: { status: 'RESOLVED', resolvedAt: { lt: cutoff } },
    select: { id: true },
    take: 500,
  });
  for (const { id } of due) {
    await prisma.$transaction([
      prisma.complaint.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date() } }),
      prisma.complaintEvent.create({
        data: {
          complaintId: id,
          type: 'STATUS_CHANGED',
          fromStatus: 'RESOLVED',
          toStatus: 'CLOSED',
          message: `Closed automatically ${autoCloseResolvedDays} days after resolution`,
        },
      }),
    ]);
  }
  if (due.length) logger.info({ count: due.length }, 'Auto-closed resolved complaints');
}

/** Removes expired OTP challenges and refresh tokens. */
export async function purgeExpiredSecrets() {
  const dayAgo = new Date(Date.now() - 86400000);
  const [otp, tokens] = await Promise.all([
    prisma.otpChallenge.deleteMany({ where: { createdAt: { lt: dayAgo } } }),
    prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
  ]);
  if (otp.count || tokens.count) logger.debug({ otp: otp.count, tokens: tokens.count }, 'Purged expired secrets');
}

export function startJobs() {
  const run = (name: string, fn: () => Promise<void>) => () =>
    fn().catch((err: unknown) => logger.error({ err, job: name }, 'Scheduled job failed'));

  const hourly = setInterval(run('auto-close', autoCloseResolvedComplaints), 60 * 60 * 1000);
  const sixHourly = setInterval(run('purge', purgeExpiredSecrets), 6 * 60 * 60 * 1000);
  setTimeout(run('auto-close', autoCloseResolvedComplaints), 10_000);
  hourly.unref();
  sixHourly.unref();
  return () => {
    clearInterval(hourly);
    clearInterval(sixHourly);
  };
}
