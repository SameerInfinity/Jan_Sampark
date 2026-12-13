import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, pagination } from '../../lib/validation.js';
import { notFound } from '../../lib/errors.js';
import { authenticate, currentUser } from '../../middleware/auth.js';

/** The signed-in user's notification history — /api/v1/notifications */
export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const f = parse(pagination.extend({ unreadOnly: z.enum(['true', 'false']).default('false') }), req.query);
  const where = { userId: user.id, ...(f.unreadOnly === 'true' ? { readAt: null } : {}) };
  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (f.page - 1) * f.pageSize, take: f.pageSize }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  res.json({ items, page: f.page, pageSize: f.pageSize, total, unreadCount });
});

notificationsRouter.get('/unread-count', async (req, res) => {
  const unreadCount = await prisma.notification.count({ where: { userId: currentUser(req).id, readAt: null } });
  res.json({ unreadCount });
});

notificationsRouter.post('/read-all', async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: { userId: currentUser(req).id, readAt: null },
    data: { readAt: new Date() },
  });
  res.json({ updated: result.count });
});

notificationsRouter.post('/:id/read', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const result = await prisma.notification.updateMany({
    where: { id, userId: currentUser(req).id, readAt: null },
    data: { readAt: new Date() },
  });
  if (result.count === 0 && !(await prisma.notification.findFirst({ where: { id, userId: currentUser(req).id } }))) {
    throw notFound('Notification');
  }
  res.json({ ok: true });
});
