import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { langFromEnum, type Lang } from '../lib/i18n.js';
import { pushToUsers } from './push.service.js';
import type { NotificationType } from '../generated/prisma/enums.js';

interface NotifyInput {
  userIds: string[];
  type: NotificationType;
  /** Builds the title and body in each recipient's language. */
  build: (lang: Lang) => { title: string; body: string };
  /** Deep-link payload. Values must be strings (FCM requirement). */
  data?: Record<string, string>;
}

/**
 * Stores an in-app notification for each user (their notification history) and
 * sends a push message to their registered devices. Never throws: a failed
 * notification must not fail the business action that triggered it.
 */
export async function notify({ userIds, type, build, data }: NotifyInput) {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  try {
    const users = await prisma.user.findMany({
      where: { id: { in: unique }, isActive: true, deletedAt: null },
      select: { id: true, language: true },
    });

    const byLang = new Map<Lang, string[]>();
    for (const u of users) {
      const lang = langFromEnum(u.language);
      byLang.set(lang, [...(byLang.get(lang) ?? []), u.id]);
    }

    for (const [lang, ids] of byLang) {
      const { title, body } = build(lang);
      await prisma.notification.createMany({
        data: ids.map((userId) => ({ userId, type, title, body, data: data ?? undefined })),
      });
      void pushToUsers(ids, { title, body, data: { type, ...(data ?? {}) } });
    }
  } catch (err) {
    logger.error({ err, type }, 'Failed to create notifications');
  }
}
