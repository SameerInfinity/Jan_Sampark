import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, pagination, csvEnum, isoDate, optionalText } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { applyTranslations, localizedName, requestLang, type Lang } from '../../lib/i18n.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { formatDateTime, message } from '../../lib/messages.js';
import { authenticate, currentUser, optionalAuth, requirePermission, requirePublicUser, requireStaff } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { notify } from '../../services/notification.service.js';
import { Prisma } from '../../generated/prisma/client.js';

const TYPES = ['PUBLIC_MEETING', 'JANATA_DARBAR', 'HEALTH_CAMP', 'WORKSHOP', 'PROGRAM', 'OTHER'] as const;

const eventInclude = {
  locality: { select: { id: true, type: true, name: true, nameHi: true, nameMr: true } },
} satisfies Prisma.EventInclude;

type EventRow = Prisma.EventGetPayload<{ include: typeof eventInclude }>;

async function registeredCounts(eventIds: string[]) {
  const rows = await prisma.eventRegistration.groupBy({
    by: ['eventId'],
    where: { eventId: { in: eventIds }, status: { not: 'CANCELLED' } },
    _sum: { attendees: true },
  });
  return new Map(rows.map((r) => [r.eventId, r._sum.attendees ?? 0]));
}

function publicView(e: EventRow, lang: Lang, registered: number, myRegistration: { id: string; attendees: number; status: string } | null) {
  const t = applyTranslations(e, lang);
  const seatsLeft = e.capacity === null ? null : Math.max(0, e.capacity - registered);
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    type: t.type,
    venue: t.venue,
    locality: e.locality ? { id: e.locality.id, name: localizedName(e.locality, lang) } : null,
    startsAt: t.startsAt,
    endsAt: t.endsAt,
    status: t.status,
    capacity: e.capacity,
    registeredCount: registered,
    seatsLeft,
    registrationOpen: e.registrationOpen && e.status === 'PUBLISHED' && e.startsAt > new Date() && seatsLeft !== 0,
    myRegistration,
  };
}

// ── Public — /api/v1/events ─────────────────────────────────────────────────

export const eventsRouter = Router();

const browseSchema = pagination.extend({ when: z.enum(['upcoming', 'past']).default('upcoming') });

eventsRouter.get('/', optionalAuth, async (req, res) => {
  const f = parse(browseSchema, req.query);
  const now = new Date();
  const where: Prisma.EventWhereInput =
    f.when === 'upcoming'
      ? { status: 'PUBLISHED', startsAt: { gte: now } }
      : { status: { in: ['PUBLISHED', 'COMPLETED'] }, startsAt: { lt: now } };
  const [items, total] = await Promise.all([
    prisma.event.findMany({
      where,
      include: eventInclude,
      orderBy: { startsAt: f.when === 'upcoming' ? 'asc' : 'desc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.event.count({ where }),
  ]);
  const counts = await registeredCounts(items.map((e) => e.id));
  const mine = req.user
    ? await prisma.eventRegistration.findMany({
        where: { userId: req.user.id, eventId: { in: items.map((e) => e.id) } },
        select: { id: true, eventId: true, attendees: true, status: true },
      })
    : [];
  const lang = requestLang(req);
  res.json({
    items: items.map((e) => {
      const m = mine.find((r) => r.eventId === e.id);
      return publicView(e, lang, counts.get(e.id) ?? 0, m ? { id: m.id, attendees: m.attendees, status: m.status } : null);
    }),
    page: f.page,
    pageSize: f.pageSize,
    total,
  });
});

eventsRouter.get('/registrations/mine', authenticate, requirePublicUser, async (req, res) => {
  const regs = await prisma.eventRegistration.findMany({
    where: { userId: currentUser(req).id, event: { status: { not: 'DRAFT' } } },
    include: { event: { include: eventInclude } },
    orderBy: { event: { startsAt: 'desc' } },
  });
  const counts = await registeredCounts(regs.map((r) => r.eventId));
  const lang = requestLang(req);
  res.json({
    items: regs.map((r) =>
      publicView(r.event, lang, counts.get(r.eventId) ?? 0, { id: r.id, attendees: r.attendees, status: r.status }),
    ),
  });
});

async function loadPublic(id: string, userId?: string, lang: Lang = 'en') {
  const e = await prisma.event.findFirst({ where: { id, status: { in: ['PUBLISHED', 'COMPLETED', 'CANCELLED'] } }, include: eventInclude });
  if (!e) throw notFound('Event');
  const counts = await registeredCounts([id]);
  const mine = userId ? await prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId: id, userId } } }) : null;
  return publicView(e, lang, counts.get(id) ?? 0, mine ? { id: mine.id, attendees: mine.attendees, status: mine.status } : null);
}

eventsRouter.get('/:id', optionalAuth, async (req, res) => {
  res.json(await loadPublic(parse(uuid, req.params.id), req.user?.id, requestLang(req)));
});

eventsRouter.post('/:id/register', authenticate, requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  const id = parse(uuid, req.params.id);
  const { attendees } = parse(z.object({ attendees: z.coerce.number().int().min(1).max(10).default(1) }), req.body);

  await prisma.$transaction(async (tx) => {
    // Lock the event row so two people cannot take the last seats at once.
    await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${id}::uuid FOR UPDATE`;
    const event = await tx.event.findUnique({ where: { id } });
    if (!event || event.status !== 'PUBLISHED') throw notFound('Event');
    if (!event.registrationOpen || event.startsAt <= new Date()) throw conflict('Registration for this event is closed', 'REGISTRATION_CLOSED');

    const existing = await tx.eventRegistration.findUnique({ where: { eventId_userId: { eventId: id, userId: user.id } } });
    if (existing && existing.status !== 'CANCELLED') throw conflict('You are already registered for this event', 'ALREADY_REGISTERED');

    if (event.capacity !== null) {
      const taken = await tx.eventRegistration.aggregate({
        where: { eventId: id, status: { not: 'CANCELLED' } },
        _sum: { attendees: true },
      });
      const left = event.capacity - (taken._sum.attendees ?? 0);
      if (left < attendees) throw conflict(left > 0 ? `Only ${left} seats are left` : 'This event is full', 'EVENT_FULL');
    }

    if (existing) {
      await tx.eventRegistration.update({ where: { id: existing.id }, data: { status: 'REGISTERED', attendees } });
    } else {
      await tx.eventRegistration.create({ data: { eventId: id, userId: user.id, attendees } });
    }
  });
  res.status(201).json(await loadPublic(id, user.id, requestLang(req)));
});

eventsRouter.delete('/:id/register', authenticate, requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  const id = parse(uuid, req.params.id);
  const reg = await prisma.eventRegistration.findUnique({ where: { eventId_userId: { eventId: id, userId: user.id } } });
  if (!reg || reg.status === 'CANCELLED') throw notFound('Registration');
  await prisma.eventRegistration.update({ where: { id: reg.id }, data: { status: 'CANCELLED' } });
  res.json(await loadPublic(id, user.id, requestLang(req)));
});

// ── Admin — /api/v1/admin/events ────────────────────────────────────────────

export const adminEventsRouter = Router();
adminEventsRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.EVENTS_MANAGE));

const translation = z.object({ title: z.string().trim().max(200).optional(), description: z.string().trim().max(5000).optional() });

const eventBody = z
  .object({
    title: trimmed(4, 200),
    description: trimmed(10, 5000),
    translations: z.object({ hi: translation.optional(), mr: translation.optional() }).nullable().optional(),
    type: z.enum(TYPES),
    venue: trimmed(3, 200),
    localityId: uuid.nullable().optional(),
    startsAt: isoDate,
    endsAt: isoDate.nullable().optional(),
    capacity: z.coerce.number().int().min(1).max(100000).nullable().optional(),
    registrationOpen: z.boolean().default(true),
  })
  .refine((v) => !v.endsAt || v.endsAt > v.startsAt, { message: 'End time must be after the start time', path: ['endsAt'] });

const listSchema = pagination.extend({
  status: csvEnum(['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED']),
  when: z.enum(['upcoming', 'past', 'all']).default('all'),
});

adminEventsRouter.get('/', async (req, res) => {
  const f = parse(listSchema, req.query);
  const now = new Date();
  const where: Prisma.EventWhereInput = {
    ...(f.status?.length ? { status: { in: f.status } } : {}),
    ...(f.when === 'upcoming' ? { startsAt: { gte: now } } : f.when === 'past' ? { startsAt: { lt: now } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.event.findMany({
      where,
      include: { ...eventInclude, createdBy: { select: { id: true, name: true } } },
      orderBy: { startsAt: f.when === 'past' ? 'desc' : 'asc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.event.count({ where }),
  ]);
  const counts = await registeredCounts(items.map((e) => e.id));
  res.json({ items: items.map((e) => ({ ...e, registeredCount: counts.get(e.id) ?? 0 })), page: f.page, pageSize: f.pageSize, total });
});

async function loadAdmin(id: string) {
  const e = await prisma.event.findUnique({
    where: { id },
    include: {
      ...eventInclude,
      createdBy: { select: { id: true, name: true } },
      registrations: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              phone: true,
              citizenProfile: { select: { locality: { select: { name: true } } } },
            },
          },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      },
    },
  });
  if (!e) throw notFound('Event');
  const active = e.registrations.filter((r) => r.status !== 'CANCELLED');
  return {
    ...e,
    registeredCount: active.reduce((s, r) => s + r.attendees, 0),
    registrations: e.registrations.map((r) => ({
      id: r.id,
      attendees: r.attendees,
      status: r.status,
      createdAt: r.createdAt,
      user: { id: r.user.id, name: r.user.name, phone: r.user.phone, locality: r.user.citizenProfile?.locality.name ?? null },
    })),
  };
}

adminEventsRouter.get('/:id', async (req, res) => {
  res.json(await loadAdmin(parse(uuid, req.params.id)));
});

adminEventsRouter.post('/', async (req, res) => {
  const body = parse(eventBody, req.body);
  const publish = req.query.publish === 'true';
  if (publish && body.startsAt < new Date()) throw badRequest('The start time must be in the future', 'START_IN_PAST');
  const e = await prisma.event.create({
    data: { ...body, translations: body.translations ?? undefined, status: publish ? 'PUBLISHED' : 'DRAFT', createdById: currentUser(req).id },
  });
  await audit(req, { action: 'event.created', entityType: 'Event', entityId: e.id, summary: `Created event “${e.title}”` });
  res.status(201).json(await loadAdmin(e.id));
});

adminEventsRouter.put('/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(eventBody, req.body);
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) throw notFound('Event');
  if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') throw conflict('This event can no longer be edited', 'EVENT_LOCKED');
  await prisma.event.update({ where: { id }, data: { ...body, translations: body.translations === null ? Prisma.DbNull : body.translations } });
  await audit(req, { action: 'event.updated', entityType: 'Event', entityId: id, summary: `Edited event “${body.title}”` });
  res.json(await loadAdmin(id));
});

adminEventsRouter.post('/:id/publish', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const e = await prisma.event.findUnique({ where: { id } });
  if (!e) throw notFound('Event');
  if (e.status !== 'DRAFT') throw conflict('Only draft events can be published', 'INVALID_TRANSITION');
  if (e.startsAt < new Date()) throw badRequest('The start time must be in the future', 'START_IN_PAST');
  await prisma.event.update({ where: { id }, data: { status: 'PUBLISHED' } });
  await audit(req, { action: 'event.published', entityType: 'Event', entityId: id, summary: `Published event “${e.title}”` });
  res.json(await loadAdmin(id));
});

adminEventsRouter.post('/:id/cancel', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const { reason } = parse(z.object({ reason: optionalText(500) }), req.body);
  const e = await prisma.event.findUnique({ where: { id }, include: { registrations: { where: { status: 'REGISTERED' } } } });
  if (!e) throw notFound('Event');
  if (e.status === 'CANCELLED' || e.status === 'COMPLETED') throw conflict('This event is already closed', 'INVALID_TRANSITION');
  await prisma.event.update({ where: { id }, data: { status: 'CANCELLED', registrationOpen: false } });
  await audit(req, {
    action: 'event.cancelled',
    entityType: 'Event',
    entityId: id,
    summary: `Cancelled event “${e.title}”${reason ? `: ${reason}` : ''}`,
  });
  await notify({
    userIds: e.registrations.map((r) => r.userId),
    type: 'EVENT_UPDATE',
    build: (l) => {
      const m = message('eventCancelled', l, { title: e.title, when: formatDateTime(e.startsAt, l) });
      return reason ? { ...m, body: `${m.body} ${{ en: 'Reason', hi: 'कारण', mr: 'कारण' }[l]}: ${reason}` } : m;
    },
    data: { eventId: id },
  });
  res.json(await loadAdmin(id));
});

adminEventsRouter.post('/:id/complete', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const e = await prisma.event.findUnique({ where: { id } });
  if (!e) throw notFound('Event');
  if (e.status !== 'PUBLISHED') throw conflict('Only published events can be completed', 'INVALID_TRANSITION');
  await prisma.event.update({ where: { id }, data: { status: 'COMPLETED', registrationOpen: false } });
  res.json(await loadAdmin(id));
});

/** Mark attendance at the venue. */
adminEventsRouter.patch('/:id/registrations/:registrationId', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const registrationId = parse(uuid, req.params.registrationId);
  const { status } = parse(z.object({ status: z.enum(['REGISTERED', 'ATTENDED', 'CANCELLED']) }), req.body);
  const reg = await prisma.eventRegistration.findFirst({ where: { id: registrationId, eventId: id } });
  if (!reg) throw notFound('Registration');
  await prisma.eventRegistration.update({ where: { id: registrationId }, data: { status } });
  res.json(await loadAdmin(id));
});
