import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, optionalText, pagination, stringList, csvEnum } from '../../lib/validation.js';
import { conflict, forbidden, notFound } from '../../lib/errors.js';
import { applyTranslations, requestLang, type Lang } from '../../lib/i18n.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { authenticate, currentUser, hasPermission, optionalAuth, requirePermission, requireStaff } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { Prisma } from '../../generated/prisma/client.js';

export const SCHEME_DISCLAIMER: Record<Lang, string> = {
  en: 'This information is provided for guidance. Eligibility and benefits are decided by the implementing department; listing a scheme here does not guarantee access to it. Always apply through the official channel.',
  hi: 'यह जानकारी केवल मार्गदर्शन के लिए है। पात्रता और लाभ संबंधित विभाग तय करता है; यहाँ योजना दिखने से लाभ की गारंटी नहीं होती। आवेदन हमेशा आधिकारिक माध्यम से ही करें।',
  mr: 'ही माहिती केवळ मार्गदर्शनासाठी आहे. पात्रता आणि लाभ संबंधित विभाग ठरवतो; येथे योजना दिसल्याने लाभाची हमी मिळत नाही. अर्ज नेहमी अधिकृत मार्गानेच करा.',
};

const publicSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  category: true,
  level: true,
  department: true,
  eligibility: true,
  documentsRequired: true,
  applicationProcess: true,
  officialUrl: true,
  translations: true,
  lastVerifiedAt: true,
  updatedAt: true,
} satisfies Prisma.SchemeSelect;

// ── Public — /api/v1/schemes ────────────────────────────────────────────────

export const schemesRouter = Router();
schemesRouter.use(optionalAuth);

const browseSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  level: z.enum(['CENTRAL', 'STATE', 'LOCAL']).optional(),
});

schemesRouter.get('/', async (req, res) => {
  const f = parse(browseSchema, req.query);
  const lang = requestLang(req);
  const where: Prisma.SchemeWhereInput = {
    status: 'PUBLISHED',
    ...(f.category ? { category: f.category } : {}),
    ...(f.level ? { level: f.level } : {}),
    ...(f.q
      ? { OR: [{ title: { contains: f.q, mode: 'insensitive' } }, { summary: { contains: f.q, mode: 'insensitive' } }] }
      : {}),
  };
  const [items, total, categories] = await Promise.all([
    prisma.scheme.findMany({
      where,
      select: publicSelect,
      orderBy: [{ category: 'asc' }, { title: 'asc' }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.scheme.count({ where }),
    prisma.scheme.groupBy({ by: ['category'], where: { status: 'PUBLISHED' }, _count: { _all: true }, orderBy: { category: 'asc' } }),
  ]);
  res.json({
    items: items.map((s) => {
      const t = applyTranslations(s, lang);
      return { id: t.id, slug: t.slug, title: t.title, summary: t.summary, category: t.category, level: t.level, department: t.department, lastVerifiedAt: t.lastVerifiedAt };
    }),
    categories: categories.map((c) => ({ name: c.category, count: c._count._all })),
    disclaimer: SCHEME_DISCLAIMER[lang],
    page: f.page,
    pageSize: f.pageSize,
    total,
  });
});

schemesRouter.get('/:idOrSlug', async (req, res) => {
  const key = String(req.params.idOrSlug);
  const scheme = await prisma.scheme.findFirst({
    where: { status: 'PUBLISHED', ...(uuid.safeParse(key).success ? { id: key } : { slug: key }) },
    select: publicSelect,
  });
  if (!scheme) throw notFound('Scheme');
  const lang = requestLang(req);
  res.json({ ...applyTranslations(scheme, lang), disclaimer: SCHEME_DISCLAIMER[lang] });
});

// ── Admin — /api/v1/admin/schemes ───────────────────────────────────────────

export const adminSchemesRouter = Router();
adminSchemesRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.SCHEMES_MANAGE, PERMISSIONS.SCHEMES_VERIFY));

const translationBlock = z
  .object({
    title: z.string().trim().max(200).optional(),
    summary: z.string().trim().max(500).optional(),
    description: z.string().trim().max(8000).optional(),
    eligibility: z.array(z.string().trim().max(300)).max(30).optional(),
    documentsRequired: z.array(z.string().trim().max(200)).max(30).optional(),
    applicationProcess: z.string().trim().max(4000).optional(),
  })
  .partial();

const schemeBody = z.object({
  title: trimmed(3, 200),
  summary: trimmed(10, 500),
  description: trimmed(20, 8000),
  category: trimmed(2, 60),
  level: z.enum(['CENTRAL', 'STATE', 'LOCAL']),
  department: trimmed(2, 150),
  eligibility: stringList(30, 300),
  documentsRequired: stringList(30, 200),
  applicationProcess: trimmed(10, 4000),
  officialUrl: z.url().nullable().optional(),
  translations: z.object({ hi: translationBlock.optional(), mr: translationBlock.optional() }).nullable().optional(),
});

const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'scheme';

async function uniqueSlug(title: string, excludeId?: string) {
  const base = slugify(title);
  let slug = base;
  for (let i = 2; await prisma.scheme.findFirst({ where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) } }); i++) {
    slug = `${base}-${i}`;
  }
  return slug;
}

const adminListSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  status: csvEnum(['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED', 'ARCHIVED']),
});

adminSchemesRouter.get('/', async (req, res) => {
  const f = parse(adminListSchema, req.query);
  const where: Prisma.SchemeWhereInput = {
    ...(f.status?.length ? { status: { in: f.status } } : {}),
    ...(f.q ? { title: { contains: f.q, mode: 'insensitive' } } : {}),
  };
  const [items, total, counts] = await Promise.all([
    prisma.scheme.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { createdBy: { select: { id: true, name: true } }, verifiedBy: { select: { id: true, name: true } } },
    }),
    prisma.scheme.count({ where }),
    prisma.scheme.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  res.json({ items, page: f.page, pageSize: f.pageSize, total, statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) });
});

const load = async (id: string) => {
  const scheme = await prisma.scheme.findUnique({
    where: { id },
    include: { createdBy: { select: { id: true, name: true } }, verifiedBy: { select: { id: true, name: true } } },
  });
  if (!scheme) throw notFound('Scheme');
  return scheme;
};

adminSchemesRouter.get('/:id', async (req, res) => {
  res.json(await load(parse(uuid, req.params.id)));
});

adminSchemesRouter.post('/', requirePermission(PERMISSIONS.SCHEMES_MANAGE), async (req, res) => {
  const user = currentUser(req);
  const body = parse(schemeBody, req.body);
  const scheme = await prisma.scheme.create({
    data: { ...body, translations: body.translations ?? undefined, slug: await uniqueSlug(body.title), createdById: user.id },
  });
  await audit(req, { action: 'scheme.created', entityType: 'Scheme', entityId: scheme.id, summary: `Drafted scheme “${scheme.title}”` });
  res.status(201).json(await load(scheme.id));
});

/**
 * Editing a published scheme keeps it live only when the editor can also
 * verify; otherwise it goes back for verification so unverified information
 * is never shown to the public.
 */
adminSchemesRouter.put('/:id', requirePermission(PERMISSIONS.SCHEMES_MANAGE), async (req, res) => {
  const user = currentUser(req);
  const id = parse(uuid, req.params.id);
  const body = parse(schemeBody, req.body);
  const existing = await load(id);
  const canVerify = hasPermission(user, PERMISSIONS.SCHEMES_VERIFY);
  const status = existing.status === 'PUBLISHED' && !canVerify ? 'PENDING_APPROVAL' : existing.status;

  await prisma.scheme.update({
    where: { id },
    data: {
      ...body,
      translations: body.translations === null ? Prisma.DbNull : body.translations,
      slug: body.title !== existing.title ? await uniqueSlug(body.title, id) : undefined,
      status,
      ...(status === 'PUBLISHED' ? { lastVerifiedAt: new Date(), verifiedById: user.id } : {}),
    },
  });
  await audit(req, {
    action: 'scheme.updated',
    entityType: 'Scheme',
    entityId: id,
    summary: `Edited scheme “${body.title}”${status !== existing.status ? ' and sent it for re-verification' : ''}`,
  });
  res.json(await load(id));
});

async function moveScheme(id: string, allowedFrom: string[], to: 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED' | 'DRAFT', verifierId?: string) {
  const scheme = await load(id);
  if (!allowedFrom.includes(scheme.status)) {
    throw conflict(`A ${scheme.status.toLowerCase().replace('_', ' ')} scheme cannot be moved to ${to.toLowerCase().replace('_', ' ')}`, 'INVALID_TRANSITION');
  }
  await prisma.scheme.update({
    where: { id },
    data: { status: to, ...(to === 'PUBLISHED' ? { lastVerifiedAt: new Date(), verifiedById: verifierId } : {}) },
  });
  return scheme;
}

adminSchemesRouter.post('/:id/submit', requirePermission(PERMISSIONS.SCHEMES_MANAGE), async (req, res) => {
  const id = parse(uuid, req.params.id);
  const s = await moveScheme(id, ['DRAFT'], 'PENDING_APPROVAL');
  await audit(req, { action: 'scheme.submitted', entityType: 'Scheme', entityId: id, summary: `Submitted “${s.title}” for verification` });
  res.json(await load(id));
});

adminSchemesRouter.post('/:id/verify', requirePermission(PERMISSIONS.SCHEMES_VERIFY), async (req, res) => {
  const id = parse(uuid, req.params.id);
  const s = await moveScheme(id, ['DRAFT', 'PENDING_APPROVAL', 'ARCHIVED', 'PUBLISHED'], 'PUBLISHED', currentUser(req).id);
  await audit(req, { action: 'scheme.verified', entityType: 'Scheme', entityId: id, summary: `Verified and published “${s.title}”` });
  res.json(await load(id));
});

adminSchemesRouter.post('/:id/return', requirePermission(PERMISSIONS.SCHEMES_VERIFY), async (req, res) => {
  const id = parse(uuid, req.params.id);
  const { reason } = parse(z.object({ reason: optionalText(500) }), req.body);
  const s = await moveScheme(id, ['PENDING_APPROVAL'], 'DRAFT');
  await audit(req, {
    action: 'scheme.returned',
    entityType: 'Scheme',
    entityId: id,
    summary: `Returned “${s.title}” to draft${reason ? `: ${reason}` : ''}`,
  });
  res.json(await load(id));
});

adminSchemesRouter.post('/:id/archive', async (req, res) => {
  const id = parse(uuid, req.params.id);
  if (!hasPermission(req.user, PERMISSIONS.SCHEMES_VERIFY) && !hasPermission(req.user, PERMISSIONS.SCHEMES_MANAGE)) throw forbidden();
  const s = await moveScheme(id, ['DRAFT', 'PENDING_APPROVAL', 'PUBLISHED'], 'ARCHIVED');
  await audit(req, { action: 'scheme.archived', entityType: 'Scheme', entityId: id, summary: `Archived “${s.title}”` });
  res.json(await load(id));
});
