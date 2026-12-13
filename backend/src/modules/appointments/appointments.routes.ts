import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, optionalText, pagination, csvEnum, isoDate } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { nextReference } from '../../lib/references.js';
import { requestLang, type Lang } from '../../lib/i18n.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { formatDateTime, istDateStamp, message } from '../../lib/messages.js';
import { authenticate, currentUser, requirePermission, requirePublicUser, requireStaff } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { notify } from '../../services/notification.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AppointmentStatus } from '../../generated/prisma/enums.js';

const REASONS = ['GRIEVANCE_FOLLOW_UP', 'PERSONAL_MEETING', 'DELEGATION', 'INVITATION', 'DOCUMENT_SUPPORT', 'OTHER'] as const;
const STATUSES = ['REQUESTED', 'CONFIRMED', 'RESCHEDULED', 'REJECTED', 'CANCELLED', 'COMPLETED'] as const;
const ACTIVE: AppointmentStatus[] = ['REQUESTED', 'CONFIRMED', 'RESCHEDULED'];
const MAX_ACTIVE_REQUESTS = 3;

export const appointmentReasonLabel: Record<(typeof REASONS)[number], Record<Lang, string>> = {
  GRIEVANCE_FOLLOW_UP: { en: 'Follow-up on a complaint', hi: 'शिकायत पर अनुवर्ती', mr: 'तक्रारीचा पाठपुरावा' },
  PERSONAL_MEETING: { en: 'Personal meeting', hi: 'व्यक्तिगत भेंट', mr: 'वैयक्तिक भेट' },
  DELEGATION: { en: 'Delegation / group meeting', hi: 'प्रतिनिधिमंडल / समूह भेंट', mr: 'शिष्टमंडळ / गट भेट' },
  INVITATION: { en: 'Invitation to an event', hi: 'कार्यक्रम का निमंत्रण', mr: 'कार्यक्रमाचे निमंत्रण' },
  DOCUMENT_SUPPORT: { en: 'Letter or document support', hi: 'पत्र या दस्तावेज़ सहायता', mr: 'पत्र किंवा कागदपत्र सहाय्य' },
  OTHER: { en: 'Other', hi: 'अन्य', mr: 'इतर' },
};

const include = {
  slot: true,
  relatedComplaint: { select: { id: true, trackingId: true, title: true, status: true } },
} satisfies Prisma.AppointmentInclude;

type Row = Prisma.AppointmentGetPayload<{ include: typeof include }>;

const citizenView = (a: Row, lang: Lang) => ({
  id: a.id,
  referenceNo: a.referenceNo,
  reason: a.reason,
  reasonLabel: appointmentReasonLabel[a.reason][lang],
  purpose: a.purpose,
  preferredDate: a.preferredDate,
  slot: a.slot ? { id: a.slot.id, startsAt: a.slot.startsAt, endsAt: a.slot.endsAt, location: a.slot.location } : null,
  peopleCount: a.peopleCount,
  relatedComplaint: a.relatedComplaint,
  status: a.status,
  scheduledAt: a.scheduledAt,
  location: a.location,
  officeNote: a.officeNote,
  canCancel: ACTIVE.includes(a.status),
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
});

/** Remaining capacity per slot, counting requests that are still active. */
async function slotUsage(slotIds: string[]) {
  const rows = await prisma.appointment.groupBy({
    by: ['slotId'],
    where: { slotId: { in: slotIds }, status: { in: ACTIVE } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.slotId!, r._count._all]));
}

// ── Citizen — /api/v1/appointments ──────────────────────────────────────────

export const appointmentsRouter = Router();
appointmentsRouter.use(authenticate, requirePublicUser);

appointmentsRouter.get('/slots', async (req, res) => {
  const { from, to } = parse(z.object({ from: isoDate.optional(), to: isoDate.optional() }), req.query);
  const start = from && from > new Date() ? from : new Date();
  const end = to ?? new Date(start.getTime() + 21 * 86400000);
  const slots = await prisma.appointmentSlot.findMany({
    where: { isActive: true, startsAt: { gte: start, lte: end } },
    orderBy: { startsAt: 'asc' },
  });
  const used = await slotUsage(slots.map((s) => s.id));
  res.json({
    items: slots.map((s) => ({
      id: s.id,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      location: s.location,
      capacity: s.capacity,
      available: Math.max(0, s.capacity - (used.get(s.id) ?? 0)),
    })),
    reasons: REASONS.map((r) => ({ value: r, label: appointmentReasonLabel[r][requestLang(req)] })),
  });
});

const requestSchema = z.object({
  reason: z.enum(REASONS),
  purpose: trimmed(10, 1500),
  preferredDate: isoDate,
  slotId: uuid.nullable().optional(),
  peopleCount: z.coerce.number().int().min(1).max(20).default(1),
  relatedComplaintId: uuid.nullable().optional(),
});

appointmentsRouter.post('/', async (req, res) => {
  const user = currentUser(req);
  const body = parse(requestSchema, req.body);

  // Compare calendar days in India Standard Time, whatever the server's time zone.
  if (istDateStamp(body.preferredDate) < istDateStamp()) throw badRequest('Choose today or a later date', 'DATE_IN_PAST');

  const active = await prisma.appointment.count({ where: { citizenId: user.id, status: { in: ACTIVE } } });
  if (active >= MAX_ACTIVE_REQUESTS) {
    throw conflict(`You can have at most ${MAX_ACTIVE_REQUESTS} open appointment requests`, 'TOO_MANY_ACTIVE');
  }
  if (body.relatedComplaintId) {
    const own = await prisma.complaint.findFirst({ where: { id: body.relatedComplaintId, citizenId: user.id } });
    if (!own) throw badRequest('Select one of your complaints', 'INVALID_COMPLAINT');
  }

  let preferredDate = body.preferredDate;
  if (body.slotId) {
    const slot = await prisma.appointmentSlot.findFirst({ where: { id: body.slotId, isActive: true, startsAt: { gt: new Date() } } });
    if (!slot) throw badRequest('This time slot is no longer available', 'INVALID_SLOT');
    const used = (await slotUsage([slot.id])).get(slot.id) ?? 0;
    if (used >= slot.capacity) throw conflict('This time slot is full. Please choose another.', 'SLOT_FULL');
    preferredDate = new Date(istDateStamp(slot.startsAt)); // the slot's IST calendar day
  }

  const appointment = await prisma.$transaction(async (tx) =>
    tx.appointment.create({
      data: {
        referenceNo: await nextReference('APT', tx),
        citizenId: user.id,
        reason: body.reason,
        purpose: body.purpose,
        preferredDate,
        slotId: body.slotId ?? null,
        peopleCount: body.peopleCount,
        relatedComplaintId: body.relatedComplaintId ?? null,
      },
      include,
    }),
  );
  res.status(201).json(citizenView(appointment, requestLang(req)));
});

appointmentsRouter.get('/', async (req, res) => {
  const items = await prisma.appointment.findMany({
    where: { citizenId: currentUser(req).id },
    include,
    orderBy: { createdAt: 'desc' },
  });
  const lang = requestLang(req);
  res.json({ items: items.map((a) => citizenView(a, lang)), total: items.length });
});

async function ownAppointment(citizenId: string, id: string) {
  const a = await prisma.appointment.findFirst({
    where: { citizenId, ...(uuid.safeParse(id).success ? { id } : { referenceNo: id.toUpperCase() }) },
    include,
  });
  if (!a) throw notFound('Appointment');
  return a;
}

appointmentsRouter.get('/:id', async (req, res) => {
  res.json(citizenView(await ownAppointment(currentUser(req).id, String(req.params.id)), requestLang(req)));
});

appointmentsRouter.post('/:id/cancel', async (req, res) => {
  const user = currentUser(req);
  const a = await ownAppointment(user.id, String(req.params.id));
  if (!ACTIVE.includes(a.status)) throw conflict('This appointment can no longer be cancelled', 'CANNOT_CANCEL');
  await prisma.appointment.update({ where: { id: a.id }, data: { status: 'CANCELLED' } });
  res.json(citizenView(await ownAppointment(user.id, a.id), requestLang(req)));
});

// ── Admin — /api/v1/admin/appointments ──────────────────────────────────────

export const adminAppointmentsRouter = Router();
adminAppointmentsRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.APPOINTMENTS_MANAGE));

const adminInclude = {
  ...include,
  citizen: {
    select: {
      id: true,
      name: true,
      phone: true,
      citizenProfile: { select: { address: true, locality: { select: { id: true, name: true, type: true } } } },
    },
  },
  handledBy: { select: { id: true, name: true } },
} satisfies Prisma.AppointmentInclude;

const adminListSchema = pagination.extend({
  status: csvEnum(STATUSES),
  from: isoDate.optional(),
  to: isoDate.optional(),
  q: z.string().trim().max(100).optional(),
});

adminAppointmentsRouter.get('/', async (req, res) => {
  const f = parse(adminListSchema, req.query);
  const dateField = { gte: f.from, lte: f.to ? new Date(f.to.getTime() + 86400000 - 1) : undefined };
  const where: Prisma.AppointmentWhereInput = {
    ...(f.status?.length ? { status: { in: f.status } } : {}),
    ...(f.from || f.to ? { OR: [{ scheduledAt: dateField }, { scheduledAt: null, preferredDate: dateField }] } : {}),
    ...(f.q
      ? {
          AND: [
            {
              OR: [
                { referenceNo: { contains: f.q, mode: 'insensitive' } },
                { citizen: { name: { contains: f.q, mode: 'insensitive' } } },
                { purpose: { contains: f.q, mode: 'insensitive' } },
              ],
            },
          ],
        }
      : {}),
  };
  const [items, total, counts] = await Promise.all([
    prisma.appointment.findMany({
      where,
      include: adminInclude,
      orderBy: [{ status: 'asc' }, { preferredDate: 'asc' }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.appointment.count({ where }),
    prisma.appointment.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  res.json({
    items: items.map((a) => ({ ...a, reasonLabel: appointmentReasonLabel[a.reason].en })),
    page: f.page,
    pageSize: f.pageSize,
    total,
    statusCounts: Object.fromEntries(STATUSES.map((s) => [s, counts.find((c) => c.status === s)?._count._all ?? 0])),
  });
});

async function loadAdmin(id: string) {
  const a = await prisma.appointment.findFirst({
    where: uuid.safeParse(id).success ? { id } : { referenceNo: id.toUpperCase() },
    include: adminInclude,
  });
  if (!a) throw notFound('Appointment');
  return { ...a, reasonLabel: appointmentReasonLabel[a.reason].en };
}

adminAppointmentsRouter.get('/:id', async (req, res) => {
  res.json(await loadAdmin(String(req.params.id)));
});

const scheduleSchema = z.object({
  scheduledAt: isoDate,
  location: trimmed(3, 200),
  officeNote: optionalText(1000),
  internalNote: optionalText(1000),
});

async function schedule(req: Request, mode: 'confirm' | 'reschedule') {
  const user = currentUser(req);
  const body = parse(scheduleSchema, req.body);
  const a = await loadAdmin(String(req.params.id));
  if (!ACTIVE.includes(a.status)) throw conflict('This appointment is already closed', 'INVALID_TRANSITION');
  if (mode === 'confirm' && a.status !== 'REQUESTED') throw conflict('Use reschedule for an appointment that is already confirmed', 'ALREADY_CONFIRMED');
  if (mode === 'reschedule' && a.status === 'REQUESTED') throw conflict('Confirm the request first; reschedule is for a time already given', 'NOT_CONFIRMED');
  if (mode === 'reschedule' && !body.officeNote) throw badRequest('Tell the citizen why the time changed', 'NOTE_REQUIRED');
  if (body.scheduledAt < new Date()) throw badRequest('Choose a time in the future', 'TIME_IN_PAST');

  const status = mode === 'confirm' ? 'CONFIRMED' : 'RESCHEDULED';
  await prisma.appointment.update({
    where: { id: a.id },
    data: {
      status,
      scheduledAt: body.scheduledAt,
      location: body.location,
      // Keep the earlier note when none is given, so confirming never erases what the citizen was told.
      ...(body.officeNote ? { officeNote: body.officeNote } : {}),
      ...(body.internalNote ? { internalNote: body.internalNote } : {}),
      handledById: user.id,
    },
  });
  await audit(req, {
    action: `appointment.${mode === 'confirm' ? 'confirmed' : 'rescheduled'}`,
    entityType: 'Appointment',
    entityId: a.id,
    summary: `${a.referenceNo} (${a.citizen.name}) ${mode === 'confirm' ? 'confirmed' : 'rescheduled'} for ${formatDateTime(body.scheduledAt, 'en')}`,
  });
  await notify({
    userIds: [a.citizen.id],
    type: 'APPOINTMENT_UPDATE',
    build: (l) =>
      message(mode === 'confirm' ? 'appointmentConfirmed' : 'appointmentRescheduled', l, {
        ref: a.referenceNo,
        when: formatDateTime(body.scheduledAt, l),
        location: body.location,
      }),
    data: { appointmentId: a.id },
  });
  return loadAdmin(a.id);
}

adminAppointmentsRouter.post('/:id/confirm', async (req, res) => {
  res.json(await schedule(req, 'confirm'));
});

adminAppointmentsRouter.post('/:id/reschedule', async (req, res) => {
  res.json(await schedule(req, 'reschedule'));
});

adminAppointmentsRouter.post('/:id/reject', async (req, res) => {
  const user = currentUser(req);
  const { officeNote } = parse(z.object({ officeNote: trimmed(5, 1000) }), req.body);
  const a = await loadAdmin(String(req.params.id));
  if (!ACTIVE.includes(a.status)) throw conflict('This appointment is already closed', 'INVALID_TRANSITION');
  await prisma.appointment.update({ where: { id: a.id }, data: { status: 'REJECTED', officeNote, handledById: user.id } });
  await audit(req, { action: 'appointment.rejected', entityType: 'Appointment', entityId: a.id, summary: `${a.referenceNo} declined` });
  await notify({
    userIds: [a.citizen.id],
    type: 'APPOINTMENT_UPDATE',
    build: (l) => message('appointmentRejected', l, { ref: a.referenceNo }),
    data: { appointmentId: a.id },
  });
  res.json(await loadAdmin(a.id));
});

adminAppointmentsRouter.post('/:id/complete', async (req, res) => {
  const { internalNote } = parse(z.object({ internalNote: optionalText(1000) }), req.body);
  const a = await loadAdmin(String(req.params.id));
  if (a.status !== 'CONFIRMED' && a.status !== 'RESCHEDULED') throw conflict('Only scheduled appointments can be completed', 'INVALID_TRANSITION');
  await prisma.appointment.update({
    where: { id: a.id },
    data: { status: 'COMPLETED', ...(internalNote ? { internalNote } : {}), handledById: currentUser(req).id },
  });
  res.json(await loadAdmin(a.id));
});

// ── Office hours — /api/v1/admin/appointment-slots ──────────────────────────

export const adminSlotsRouter = Router();
adminSlotsRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.APPOINTMENTS_MANAGE));

adminSlotsRouter.get('/', async (req, res) => {
  const { from, to } = parse(z.object({ from: isoDate.optional(), to: isoDate.optional() }), req.query);
  const start = from ?? new Date(new Date().setHours(0, 0, 0, 0));
  const end = to ?? new Date(start.getTime() + 28 * 86400000);
  const slots = await prisma.appointmentSlot.findMany({ where: { startsAt: { gte: start, lte: end } }, orderBy: { startsAt: 'asc' } });
  const used = await slotUsage(slots.map((s) => s.id));
  res.json({ items: slots.map((s) => ({ ...s, booked: used.get(s.id) ?? 0 })) });
});

const bulkSchema = z
  .object({
    fromDate: isoDate,
    toDate: isoDate,
    weekdays: z.array(z.number().int().min(0).max(6)).min(1),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    durationMinutes: z.coerce.number().int().min(10).max(240),
    capacity: z.coerce.number().int().min(1).max(50),
    location: trimmed(3, 200),
  })
  .refine((v) => v.toDate >= v.fromDate, { message: 'End date must be on or after the start date', path: ['toDate'] })
  .refine((v) => v.toDate.getTime() - v.fromDate.getTime() <= 92 * 86400000, { message: 'Create at most three months at a time', path: ['toDate'] })
  .refine((v) => v.endTime > v.startTime, { message: 'End time must be after start time', path: ['endTime'] });

/**
 * Creates repeating office-hour slots, e.g. every Mon/Wed/Fri 10:00–13:00 in
 * 30-minute blocks. Times are interpreted in India Standard Time.
 */
adminSlotsRouter.post('/bulk', async (req, res) => {
  const b = parse(bulkSchema, req.body);
  const [sh, sm] = b.startTime.split(':').map(Number);
  const [eh, em] = b.endTime.split(':').map(Number);
  const IST_OFFSET_MIN = 330;
  const slots: Prisma.AppointmentSlotCreateManyInput[] = [];

  for (let d = new Date(b.fromDate); d <= b.toDate; d = new Date(d.getTime() + 86400000)) {
    if (!b.weekdays.includes(d.getUTCDay())) continue;
    const dayStartUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - IST_OFFSET_MIN * 60000;
    for (let m = sh * 60 + sm; m + b.durationMinutes <= eh * 60 + em; m += b.durationMinutes) {
      const startsAt = new Date(dayStartUtc + m * 60000);
      if (startsAt < new Date()) continue;
      slots.push({ startsAt, endsAt: new Date(startsAt.getTime() + b.durationMinutes * 60000), capacity: b.capacity, location: b.location });
    }
  }
  // Running the same pattern twice must not double-book the office: skip times that already have a slot.
  if (slots.length > 0) {
    const existing = await prisma.appointmentSlot.findMany({
      where: { startsAt: { in: slots.map((s) => s.startsAt as Date) } },
      select: { startsAt: true },
    });
    const taken = new Set(existing.map((e) => e.startsAt.getTime()));
    const before = slots.length;
    slots.splice(0, slots.length, ...slots.filter((s) => !taken.has((s.startsAt as Date).getTime())));
    if (before > 0 && slots.length === 0) throw conflict('Slots already exist for every time in this pattern', 'SLOTS_EXIST');
  }
  if (slots.length === 0) throw badRequest('No future slots fall within these dates and weekdays', 'NO_SLOTS');
  if (slots.length > 1000) throw badRequest('That would create more than 1,000 slots. Narrow the range.', 'TOO_MANY_SLOTS');

  const result = await prisma.appointmentSlot.createMany({ data: slots });
  await audit(req, { action: 'slots.created', entityType: 'AppointmentSlot', summary: `Created ${result.count} appointment slots` });
  res.status(201).json({ created: result.count });
});

adminSlotsRouter.patch('/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(z.object({ isActive: z.boolean().optional(), capacity: z.coerce.number().int().min(1).max(50).optional() }), req.body);
  const slot = await prisma.appointmentSlot.update({ where: { id }, data: body });
  res.json(slot);
});

adminSlotsRouter.delete('/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const used = (await slotUsage([id])).get(id) ?? 0;
  if (used > 0) throw conflict('This slot has bookings. Deactivate it instead.', 'SLOT_IN_USE');
  await prisma.appointmentSlot.delete({ where: { id } });
  res.status(204).end();
});
