import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, optionalText, pagination } from '../../lib/validation.js';
import { badRequest, conflict, notFound, tooMany } from '../../lib/errors.js';
import { nextReference } from '../../lib/references.js';
import { requestLang } from '../../lib/i18n.js';
import { message } from '../../lib/messages.js';
import { authenticate, currentUser, requirePublicUser } from '../../middleware/auth.js';
import { notify } from '../../services/notification.service.js';
import { citizenDetail, citizenListItem, complaintDetailInclude, complaintListInclude } from './complaint.serializer.js';
import type { Prisma } from '../../generated/prisma/client.js';

/** Citizen-facing complaint endpoints, mounted at /api/v1/complaints. */
export const complaintsRouter = Router();
complaintsRouter.use(authenticate, requirePublicUser);

const MAX_COMPLAINTS_PER_DAY = 10;
export const MAX_ATTACHMENTS = 5;

const createSchema = z.object({
  categoryId: uuid,
  title: trimmed(5, 150),
  description: trimmed(20, 4000),
  localityId: uuid.optional(),
  address: optionalText(300),
  landmark: optionalText(150),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  attachmentIds: z.array(uuid).max(MAX_ATTACHMENTS).default([]),
});

complaintsRouter.post('/', async (req, res) => {
  const user = currentUser(req);
  const lang = requestLang(req);
  const body = parse(createSchema, req.body);

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const todayCount = await prisma.complaint.count({ where: { citizenId: user.id, createdAt: { gte: since } } });
  if (todayCount >= MAX_COMPLAINTS_PER_DAY) {
    throw tooMany('You have reached the daily limit for new complaints. Please try again tomorrow.', 'COMPLAINT_DAILY_LIMIT');
  }

  const profile = await prisma.citizenProfile.findUnique({ where: { userId: user.id } });
  const localityId = body.localityId ?? profile?.localityId;
  if (!localityId) throw badRequest('Select the village or ward where the problem is', 'LOCALITY_REQUIRED');

  const [category, locality] = await Promise.all([
    prisma.complaintCategory.findFirst({ where: { id: body.categoryId, isActive: true } }),
    prisma.locality.findFirst({ where: { id: localityId, isActive: true } }),
  ]);
  if (!category) throw badRequest('Select a valid category', 'INVALID_CATEGORY');
  if (!locality) throw badRequest('Select a valid village or ward', 'INVALID_LOCALITY');

  if (body.attachmentIds.length) {
    const files = await prisma.storedFile.findMany({
      where: { id: { in: body.attachmentIds }, ownerId: user.id, purpose: 'COMPLAINT_ATTACHMENT', complaintAttachment: null },
      select: { id: true },
    });
    if (files.length !== new Set(body.attachmentIds).size) {
      throw badRequest('One or more attachments are invalid or already used', 'INVALID_ATTACHMENTS');
    }
  }

  const complaint = await prisma.$transaction(async (tx) => {
    const trackingId = await nextReference('GRV', tx);
    return tx.complaint.create({
      data: {
        trackingId,
        citizenId: user.id,
        categoryId: category.id,
        localityId: locality.id,
        title: body.title,
        description: body.description,
        address: body.address ?? profile?.address ?? null,
        landmark: body.landmark,
        latitude: body.latitude ?? null,
        longitude: body.longitude ?? null,
        departmentId: category.defaultDepartmentId,
        dueAt: new Date(Date.now() + category.slaDays * 24 * 60 * 60 * 1000),
        attachments: { create: [...new Set(body.attachmentIds)].map((fileId) => ({ fileId })) },
        events: {
          create: { type: 'CREATED', toStatus: 'SUBMITTED', actorId: user.id, message: 'Complaint submitted through the Jan Sampark app' },
        },
      },
      include: complaintDetailInclude,
    });
  });

  await notify({
    userIds: [user.id],
    type: 'COMPLAINT_UPDATE',
    build: (l) => message('complaintCreated', l, { id: complaint.trackingId }),
    data: { complaintId: complaint.id, trackingId: complaint.trackingId },
  });

  res.status(201).json(citizenDetail(complaint, lang));
});

const listSchema = pagination.extend({
  status: z.enum(['open', 'resolved', 'all']).default('all'),
});

complaintsRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const { page, pageSize, status } = parse(listSchema, req.query);
  const where: Prisma.ComplaintWhereInput = {
    citizenId: user.id,
    ...(status === 'open' ? { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'] } } : {}),
    ...(status === 'resolved' ? { status: { in: ['RESOLVED', 'CLOSED'] } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.complaint.findMany({
      where,
      include: complaintListInclude,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.complaint.count({ where }),
  ]);
  const lang = requestLang(req);
  res.json({ items: items.map((c) => citizenListItem(c, lang)), page, pageSize, total });
});

/** Accepts the internal id or the docket number (GRV-2026-000421). */
async function findOwnComplaint(citizenId: string, idOrTrackingId: string) {
  const isUuid = uuid.safeParse(idOrTrackingId).success;
  const complaint = await prisma.complaint.findFirst({
    where: { citizenId, ...(isUuid ? { id: idOrTrackingId } : { trackingId: idOrTrackingId.toUpperCase() }) },
    include: complaintDetailInclude,
  });
  if (!complaint) throw notFound('Complaint');
  return complaint;
}

complaintsRouter.get('/:id', async (req, res) => {
  const complaint = await findOwnComplaint(currentUser(req).id, String(req.params.id));
  res.json(citizenDetail(complaint, requestLang(req)));
});

const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: optionalText(1000),
});

/**
 * Citizen rates the resolution. Rating a RESOLVED complaint confirms the
 * outcome and closes it; a rating of 1–2 is still recorded so the office can
 * follow up.
 */
complaintsRouter.post('/:id/feedback', async (req, res) => {
  const user = currentUser(req);
  const { rating, comment } = parse(feedbackSchema, req.body);
  const complaint = await findOwnComplaint(user.id, String(req.params.id));

  if (complaint.status !== 'RESOLVED' && complaint.status !== 'CLOSED') {
    throw conflict('Feedback can be given once the complaint is resolved', 'NOT_RESOLVED');
  }
  if (complaint.citizenRating !== null) throw conflict('Feedback has already been submitted', 'FEEDBACK_EXISTS');

  const closeNow = complaint.status === 'RESOLVED';
  await prisma.$transaction([
    prisma.complaint.update({
      where: { id: complaint.id },
      data: {
        citizenRating: rating,
        citizenFeedback: comment,
        feedbackAt: new Date(),
        ...(closeNow ? { status: 'CLOSED', closedAt: new Date() } : {}),
      },
    }),
    prisma.complaintEvent.create({
      data: {
        complaintId: complaint.id,
        type: 'FEEDBACK',
        actorId: user.id,
        message: `Citizen rated the resolution ${rating}/5${comment ? `: “${comment}”` : ''}`,
        isPublic: false,
        metadata: { rating },
      },
    }),
    ...(closeNow
      ? [
          prisma.complaintEvent.create({
            data: {
              complaintId: complaint.id,
              type: 'STATUS_CHANGED',
              fromStatus: 'RESOLVED',
              toStatus: 'CLOSED',
              actorId: user.id,
              message: 'Closed after the citizen confirmed the resolution',
            },
          }),
        ]
      : []),
  ]);

  const updated = await findOwnComplaint(user.id, complaint.id);
  res.json(citizenDetail(updated, requestLang(req)));
});
