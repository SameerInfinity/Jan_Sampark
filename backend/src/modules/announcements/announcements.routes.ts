import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, pagination, csvEnum, isoDate } from '../../lib/validation.js';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors.js';
import { applyTranslations, langFromEnum, requestLang } from '../../lib/i18n.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { publicFileUrl } from '../../lib/fileUrls.js';
import { logger } from '../../lib/logger.js';
import { authenticate, currentUser, hasPermission, optionalAuth, requirePermission, requireStaff, type AuthUser } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { pushToTopic } from '../../services/push.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { Audience } from '../../generated/prisma/enums.js';

const TYPES = ['GENERAL', 'MEETING', 'EVENT', 'GRIEVANCE_UPDATE', 'INTERNSHIP', 'DEVELOPMENT', 'PUBLIC_SERVICE', 'NOTICE'] as const;

/** Which announcements a viewer may see, based on role and home locality. */
async function audienceFilter(user: AuthUser | undefined): Promise<Prisma.AnnouncementWhereInput> {
  if (!user) return { audience: 'ALL' };
  if (user.role === 'STAFF' || user.role === 'ADMIN') return {};
  const profile = await prisma.citizenProfile.findUnique({ where: { userId: user.id }, select: { localityId: true } });
  const audiences: Audience[] = ['ALL', 'CITIZENS', ...(user.role === 'STUDENT' ? (['STUDENTS'] as const) : [])];
  return {
    OR: [
      { audience: { in: audiences } },
      ...(profile ? [{ audience: 'LOCALITY' as const, localityId: profile.localityId }] : []),
    ],
  };
}

const publicInclude = {
  locality: { select: { id: true, name: true, nameHi: true, nameMr: true } },
  image: { select: { id: true } },
} satisfies Prisma.AnnouncementInclude;

type PublicAnnouncement = Prisma.AnnouncementGetPayload<{ include: typeof publicInclude }>;

function publicView(a: PublicAnnouncement, lang: ReturnType<typeof requestLang>) {
  const t = applyTranslations(a, lang);
  return {
    id: t.id,
    type: t.type,
    title: t.title,
    body: t.body,
    language: t.language,
    isPinned: t.isPinned,
    audience: t.audience,
    locality: a.locality ? { id: a.locality.id, name: a.locality.name } : null,
    imageUrl: a.image ? publicFileUrl(a.image.id) : null,
    publishedAt: t.publishedAt,
    expiresAt: t.expiresAt,
  };
}

// ── Public feed — /api/v1/announcements ─────────────────────────────────────

export const announcementsRouter = Router();
announcementsRouter.use(optionalAuth);

const feedSchema = pagination.extend({ type: z.enum(TYPES).optional() });

announcementsRouter.get('/', async (req, res) => {
  const f = parse(feedSchema, req.query);
  const now = new Date();
  const where: Prisma.AnnouncementWhereInput = {
    AND: [
      { status: 'PUBLISHED' },
      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      f.type ? { type: f.type } : {},
      await audienceFilter(req.user),
    ],
  };
  const [items, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      include: publicInclude,
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.announcement.count({ where }),
  ]);
  const lang = requestLang(req);
  res.json({ items: items.map((a) => publicView(a, lang)), page: f.page, pageSize: f.pageSize, total });
});

announcementsRouter.get('/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const a = await prisma.announcement.findFirst({
    where: {
      AND: [
        { id, status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        await audienceFilter(req.user),
      ],
    },
    include: publicInclude,
  });
  if (!a) throw notFound('Announcement');
  res.json(publicView(a, requestLang(req)));
});

// ── Admin — /api/v1/admin/announcements ─────────────────────────────────────

export const adminAnnouncementsRouter = Router();
adminAnnouncementsRouter.use(
  authenticate,
  requireStaff,
  requirePermission(PERMISSIONS.ANNOUNCEMENTS_CREATE, PERMISSIONS.ANNOUNCEMENTS_PUBLISH),
);

const translation = z.object({ title: z.string().trim().max(200).optional(), body: z.string().trim().max(5000).optional() });

const announcementBody = z
  .object({
    type: z.enum(TYPES),
    title: trimmed(4, 200),
    body: trimmed(10, 5000),
    translations: z.object({ hi: translation.optional(), mr: translation.optional() }).nullable().optional(),
    audience: z.enum(['ALL', 'CITIZENS', 'STUDENTS', 'LOCALITY']),
    localityId: uuid.nullable().optional(),
    imageFileId: uuid.nullable().optional(),
    isPinned: z.boolean().default(false),
    sendPush: z.boolean().default(true),
    expiresAt: isoDate.nullable().optional(),
  })
  .refine((v) => v.audience !== 'LOCALITY' || !!v.localityId, { message: 'Choose the village or ward', path: ['localityId'] });

const adminInclude = {
  ...publicInclude,
  createdBy: { select: { id: true, name: true } },
  approvedBy: { select: { id: true, name: true } },
} satisfies Prisma.AnnouncementInclude;

const load = async (id: string) => {
  const a = await prisma.announcement.findUnique({ where: { id }, include: adminInclude });
  if (!a) throw notFound('Announcement');
  return { ...a, imageUrl: a.image ? publicFileUrl(a.image.id) : null };
};

const listSchema = pagination.extend({
  status: csvEnum(['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'ARCHIVED']),
  type: z.enum(TYPES).optional(),
  q: z.string().trim().max(100).optional(),
});

adminAnnouncementsRouter.get('/', async (req, res) => {
  const f = parse(listSchema, req.query);
  const where: Prisma.AnnouncementWhereInput = {
    ...(f.status?.length ? { status: { in: f.status } } : {}),
    ...(f.type ? { type: f.type } : {}),
    ...(f.q ? { title: { contains: f.q, mode: 'insensitive' } } : {}),
  };
  const [items, total, counts] = await Promise.all([
    prisma.announcement.findMany({
      where,
      include: adminInclude,
      orderBy: { updatedAt: 'desc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.announcement.count({ where }),
    prisma.announcement.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  res.json({
    items: items.map((a) => ({ ...a, imageUrl: a.image ? publicFileUrl(a.image.id) : null })),
    page: f.page,
    pageSize: f.pageSize,
    total,
    statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
  });
});

adminAnnouncementsRouter.get('/:id', async (req, res) => {
  res.json(await load(parse(uuid, req.params.id)));
});

async function validateRefs(body: z.infer<typeof announcementBody>) {
  if (body.imageFileId) {
    const file = await prisma.storedFile.findFirst({ where: { id: body.imageFileId, purpose: 'PUBLIC_ASSET' } });
    if (!file || !file.mimeType.startsWith('image/')) throw badRequest('Upload the image again', 'INVALID_IMAGE');
  }
  if (body.localityId && !(await prisma.locality.findUnique({ where: { id: body.localityId } }))) {
    throw badRequest('Select a valid village or ward', 'INVALID_LOCALITY');
  }
}

adminAnnouncementsRouter.post('/', requirePermission(PERMISSIONS.ANNOUNCEMENTS_CREATE, PERMISSIONS.ANNOUNCEMENTS_PUBLISH), async (req, res) => {
  const body = parse(announcementBody, req.body);
  await validateRefs(body);
  const a = await prisma.announcement.create({
    data: {
      ...body,
      translations: body.translations ?? undefined,
      localityId: body.audience === 'LOCALITY' ? body.localityId : null,
      createdById: currentUser(req).id,
    },
  });
  await audit(req, { action: 'announcement.created', entityType: 'Announcement', entityId: a.id, summary: `Drafted “${a.title}”` });
  res.status(201).json(await load(a.id));
});

adminAnnouncementsRouter.put('/:id', async (req, res) => {
  const user = currentUser(req);
  const id = parse(uuid, req.params.id);
  const body = parse(announcementBody, req.body);
  const existing = await load(id);
  const canPublish = hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_PUBLISH);
  if (existing.status === 'PUBLISHED' && !canPublish) throw forbidden('Only a publisher can edit a published announcement');
  if (existing.status === 'ARCHIVED') throw conflict('Archived announcements cannot be edited', 'ARCHIVED');
  await validateRefs(body);
  await prisma.announcement.update({
    where: { id },
    data: { ...body, translations: body.translations === null ? Prisma.DbNull : body.translations, localityId: body.audience === 'LOCALITY' ? body.localityId : null },
  });
  await audit(req, { action: 'announcement.updated', entityType: 'Announcement', entityId: id, summary: `Edited “${body.title}”` });
  res.json(await load(id));
});

adminAnnouncementsRouter.post('/:id/submit', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const a = await load(id);
  if (a.status !== 'DRAFT') throw conflict('Only drafts can be submitted for approval', 'INVALID_TRANSITION');
  await prisma.announcement.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } });
  await audit(req, { action: 'announcement.submitted', entityType: 'Announcement', entityId: id, summary: `Submitted “${a.title}” for approval` });
  res.json(await load(id));
});

/** Recipients for the in-app notification history of an announcement. */
async function recipients(a: { audience: Audience; localityId: string | null }) {
  const where: Prisma.UserWhereInput = { isActive: true, deletedAt: null, role: { in: ['CITIZEN', 'STUDENT'] } };
  if (a.audience === 'STUDENTS') where.role = 'STUDENT';
  if (a.audience === 'LOCALITY') where.citizenProfile = { localityId: a.localityId! };
  return prisma.user.findMany({ where, select: { id: true, language: true } });
}

/**
 * Broadcast: one FCM topic message (scales to any audience size) plus a row in
 * each recipient's notification history, written in batches in the background.
 */
async function broadcast(a: Awaited<ReturnType<typeof load>>) {
  const topic =
    a.audience === 'ALL' ? 'all' : a.audience === 'CITIZENS' ? 'citizens' : a.audience === 'STUDENTS' ? 'students' : `locality_${a.localityId}`;
  if (a.sendPush) {
    await pushToTopic(topic, { title: a.title, body: a.body.slice(0, 180), data: { type: 'ANNOUNCEMENT', announcementId: a.id } });
  }
  const users = await recipients(a);
  const BATCH = 2000;
  for (let i = 0; i < users.length; i += BATCH) {
    await prisma.notification.createMany({
      data: users.slice(i, i + BATCH).map((u) => {
        const t = applyTranslations({ title: a.title, body: a.body, translations: a.translations }, langFromEnum(u.language));
        return {
          userId: u.id,
          type: 'ANNOUNCEMENT' as const,
          title: t.title,
          body: t.body.slice(0, 280),
          data: { announcementId: a.id },
        };
      }),
    });
  }
  return users.length;
}

adminAnnouncementsRouter.post('/:id/publish', requirePermission(PERMISSIONS.ANNOUNCEMENTS_PUBLISH), async (req, res) => {
  const user = currentUser(req);
  const id = parse(uuid, req.params.id);
  const a = await load(id);
  if (a.status === 'PUBLISHED') throw conflict('Already published', 'ALREADY_PUBLISHED');
  if (a.status === 'ARCHIVED') throw conflict('Archived announcements cannot be published', 'ARCHIVED');
  if (a.expiresAt && a.expiresAt <= new Date()) {
    throw conflict('This announcement has already expired. Change the expiry date before publishing.', 'EXPIRED');
  }

  await prisma.announcement.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date(), approvedById: user.id },
  });
  const published = await load(id);
  void broadcast(published)
    .then((count) =>
      audit(req, {
        action: 'announcement.published',
        entityType: 'Announcement',
        entityId: id,
        summary: `Published “${a.title}” to ${count} recipients${a.sendPush ? ' with push notification' : ''}`,
      }),
    )
    .catch((err: unknown) => logger.error({ err, id }, 'Announcement broadcast failed'));
  res.json(published);
});

adminAnnouncementsRouter.post('/:id/archive', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const a = await load(id);
  if (a.status === 'PUBLISHED' && !hasPermission(req.user, PERMISSIONS.ANNOUNCEMENTS_PUBLISH)) throw forbidden();
  await prisma.announcement.update({ where: { id }, data: { status: 'ARCHIVED', isPinned: false } });
  await audit(req, { action: 'announcement.archived', entityType: 'Announcement', entityId: id, summary: `Archived “${a.title}”` });
  res.json(await load(id));
});
