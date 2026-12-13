import { readFile } from 'node:fs/promises';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';

/**
 * Firebase Cloud Messaging integration. Enabled only when a service-account
 * file is configured; otherwise pushes are skipped and users still receive the
 * in-app notification (which the app polls / refreshes).
 */

interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

type Messaging = {
  sendEachForMulticast(msg: unknown): Promise<{ responses: { success: boolean; error?: { code: string } }[] }>;
  send(msg: unknown): Promise<string>;
};

let messagingPromise: Promise<Messaging | null> | null = null;

async function getMessaging(): Promise<Messaging | null> {
  if (!env.FIREBASE_SERVICE_ACCOUNT_PATH) return null;
  messagingPromise ??= (async () => {
    try {
      const credentials = JSON.parse(await readFile(env.FIREBASE_SERVICE_ACCOUNT_PATH!, 'utf8'));
      const { initializeApp, cert } = await import('firebase-admin/app');
      const { getMessaging: messaging } = await import('firebase-admin/messaging');
      const app = initializeApp({ credential: cert(credentials) }, 'jansampark');
      logger.info('Firebase Cloud Messaging enabled');
      return messaging(app) as unknown as Messaging;
    } catch (err) {
      logger.error({ err }, 'Firebase could not be initialised; push notifications disabled');
      return null;
    }
  })();
  return messagingPromise;
}

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

export async function pushToUsers(userIds: string[], message: PushMessage) {
  const messaging = await getMessaging();
  if (!messaging || userIds.length === 0) return;

  const devices = await prisma.deviceToken.findMany({ where: { userId: { in: userIds } }, select: { token: true } });
  const tokens = devices.map((d) => d.token);

  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    try {
      const result = await messaging.sendEachForMulticast({
        tokens: batch,
        notification: { title: message.title, body: message.body },
        data: message.data ?? {},
        android: { priority: 'high', notification: { channelId: 'jansampark_updates' } },
      });
      const stale = batch.filter((_, idx) => {
        const code = result.responses[idx]?.error?.code;
        return code && INVALID_TOKEN_CODES.has(code);
      });
      if (stale.length) await prisma.deviceToken.deleteMany({ where: { token: { in: stale } } });
    } catch (err) {
      logger.warn({ err }, 'Push delivery failed');
    }
  }
}

/** Broadcast to a topic the app subscribes to (all, citizens, students, locality_<id>). */
export async function pushToTopic(topic: string, message: PushMessage) {
  const messaging = await getMessaging();
  if (!messaging) return;
  try {
    await messaging.send({
      topic,
      notification: { title: message.title, body: message.body },
      data: message.data ?? {},
      android: { priority: 'high', notification: { channelId: 'jansampark_announcements' } },
    });
  } catch (err) {
    logger.warn({ err, topic }, 'Topic push failed');
  }
}
