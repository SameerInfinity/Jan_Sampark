import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, optionalText, pagination } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { nextReference } from '../../lib/references.js';
import { requestLang } from '../../lib/i18n.js';
import { fileView } from '../../lib/fileUrls.js';
import { authenticate, currentUser, optionalAuth, requireRole } from '../../middleware/auth.js';
import {
  applicationInclude,
  internshipPublicSelect,
  internshipView,
  studentApplicationListItem,
  studentApplicationView,
} from './internship.serializer.js';
import { WITHDRAWABLE } from './application.workflow.js';
import type { Prisma } from '../../generated/prisma/client.js';

// ── Opportunities (public browse) — /api/v1/internships ─────────────────────

export const internshipsRouter = Router();

const browseSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  mode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']).optional(),
  paid: z.enum(['true', 'false']).optional(),
});

internshipsRouter.get('/', optionalAuth, async (req, res) => {
  const f = parse(browseSchema, req.query);
  const where: Prisma.InternshipWhereInput = {
    status: 'OPEN',
    applicationDeadline: { gte: new Date() },
    ...(f.mode ? { mode: f.mode } : {}),
    ...(f.paid === 'true' ? { stipend: { gt: 0 } } : {}),
    AND: [
      ...(f.paid === 'false' ? [{ OR: [{ stipend: null }, { stipend: 0 }] }] : []),
      ...(f.q
        ? [
            {
              OR: [
                { title: { contains: f.q, mode: 'insensitive' as const } },
                { department: { contains: f.q, mode: 'insensitive' as const } },
                { description: { contains: f.q, mode: 'insensitive' as const } },
                // Skills are stored as entered; match the common capitalisations.
                { skillsRequired: { hasSome: [f.q, f.q.toLowerCase(), f.q.toUpperCase(), f.q[0]!.toUpperCase() + f.q.slice(1).toLowerCase()] } },
              ],
            },
          ]
        : []),
    ],
  };
  const [items, total, applied] = await Promise.all([
    prisma.internship.findMany({
      where,
      select: internshipPublicSelect,
      orderBy: { applicationDeadline: 'asc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.internship.count({ where }),
    req.user
      ? prisma.internshipApplication.findMany({ where: { studentId: req.user.id }, select: { internshipId: true, status: true } })
      : Promise.resolve([]),
  ]);
  const appliedMap = new Map(applied.map((a) => [a.internshipId, a.status]));
  res.json({
    items: items.map((i) => ({ ...internshipView(i), myApplicationStatus: appliedMap.get(i.id) ?? null })),
    page: f.page,
    pageSize: f.pageSize,
    total,
  });
});

internshipsRouter.get('/:id', optionalAuth, async (req, res) => {
  const id = parse(uuid, req.params.id);
  const internship = await prisma.internship.findFirst({
    where: {
      id,
      OR: [
        { status: { in: ['OPEN', 'CLOSED'] } },
        // Applicants can still read a posting that was archived after they applied.
        ...(req.user ? [{ applications: { some: { studentId: req.user.id } } }] : []),
      ],
    },
    select: internshipPublicSelect,
  });
  if (!internship) throw notFound('Internship');
  const myApplication = req.user
    ? await prisma.internshipApplication.findUnique({
        where: { internshipId_studentId: { internshipId: id, studentId: req.user.id } },
        select: { id: true, referenceNo: true, status: true },
      })
    : null;
  res.json({ ...internshipView(internship), myApplication });
});

const applySchema = z.object({
  coverLetter: optionalText(3000),
  /** Defaults to the resume saved on the student profile. */
  resumeFileId: uuid.optional(),
});

internshipsRouter.post('/:id/apply', authenticate, requireRole('STUDENT'), async (req, res) => {
  const user = currentUser(req);
  const id = parse(uuid, req.params.id);
  const body = parse(applySchema, req.body);

  const [internship, profile] = await Promise.all([
    prisma.internship.findUnique({ where: { id } }),
    prisma.studentProfile.findUnique({ where: { userId: user.id } }),
  ]);
  if (!internship || internship.status === 'DRAFT' || internship.status === 'ARCHIVED') throw notFound('Internship');
  if (internship.status !== 'OPEN' || internship.applicationDeadline < new Date()) {
    throw conflict('Applications for this internship are closed', 'APPLICATIONS_CLOSED');
  }
  if (!profile) throw conflict('Complete your student profile before applying', 'PROFILE_INCOMPLETE');

  const resumeFileId = body.resumeFileId ?? profile.resumeFileId;
  if (resumeFileId) {
    const resume = await prisma.storedFile.findFirst({ where: { id: resumeFileId, ownerId: user.id, purpose: 'RESUME' } });
    if (!resume) throw badRequest('Upload a valid resume (PDF)', 'INVALID_RESUME');
  }

  const existing = await prisma.internshipApplication.findUnique({
    where: { internshipId_studentId: { internshipId: id, studentId: user.id } },
  });
  if (existing && existing.status !== 'WITHDRAWN') {
    throw conflict(`You have already applied (${existing.referenceNo})`, 'ALREADY_APPLIED');
  }

  const application = await prisma.$transaction(async (tx) => {
    if (existing) {
      // Re-applying after a withdrawal reuses the record and keeps its history.
      return tx.internshipApplication.update({
        where: { id: existing.id },
        data: {
          status: 'APPLIED',
          coverLetter: body.coverLetter,
          resumeFileId,
          events: { create: { fromStatus: 'WITHDRAWN', toStatus: 'APPLIED', actorId: user.id, message: 'Application resubmitted' } },
        },
        include: applicationInclude,
      });
    }
    return tx.internshipApplication.create({
      data: {
        referenceNo: await nextReference('APP', tx),
        internshipId: id,
        studentId: user.id,
        coverLetter: body.coverLetter,
        resumeFileId,
        events: { create: { toStatus: 'APPLIED', actorId: user.id, message: 'Application submitted' } },
      },
      include: applicationInclude,
    });
  });

  res.status(201).json(studentApplicationView(application, requestLang(req)));
});

// ── The student's applications — /api/v1/applications ──────────────────────

export const applicationsRouter = Router();
applicationsRouter.use(authenticate, requireRole('STUDENT'));

applicationsRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const items = await prisma.internshipApplication.findMany({
    where: { studentId: user.id },
    include: { internship: { select: internshipPublicSelect }, placement: true, certificate: true },
    orderBy: { createdAt: 'desc' },
  });
  const lang = requestLang(req);
  res.json({ items: items.map((a) => studentApplicationListItem(a, lang)), total: items.length });
});

async function ownApplication(studentId: string, id: string) {
  const application = await prisma.internshipApplication.findFirst({
    where: { studentId, ...(uuid.safeParse(id).success ? { id } : { referenceNo: id.toUpperCase() }) },
    include: applicationInclude,
  });
  if (!application) throw notFound('Application');
  return application;
}

applicationsRouter.get('/:id', async (req, res) => {
  const application = await ownApplication(currentUser(req).id, String(req.params.id));
  res.json(studentApplicationView(application, requestLang(req)));
});

applicationsRouter.post('/:id/withdraw', async (req, res) => {
  const user = currentUser(req);
  const application = await ownApplication(user.id, String(req.params.id));
  if (!WITHDRAWABLE.includes(application.status)) {
    throw conflict('This application can no longer be withdrawn', 'CANNOT_WITHDRAW');
  }
  await prisma.internshipApplication.update({
    where: { id: application.id },
    data: {
      status: 'WITHDRAWN',
      events: { create: { fromStatus: application.status, toStatus: 'WITHDRAWN', actorId: user.id, message: 'Withdrawn by the student' } },
    },
  });
  res.json(studentApplicationView(await ownApplication(user.id, application.id), requestLang(req)));
});

/** The student accepts or declines a placement offer. */
applicationsRouter.post('/:id/placement/respond', async (req, res) => {
  const user = currentUser(req);
  const { accept, note } = parse(z.object({ accept: z.boolean(), note: optionalText(500) }), req.body);
  const application = await ownApplication(user.id, String(req.params.id));
  if (application.placement?.status !== 'OFFERED') throw conflict('There is no pending placement offer', 'NO_PENDING_OFFER');

  await prisma.$transaction([
    prisma.placement.update({
      where: { id: application.placement.id },
      data: { status: accept ? 'CONFIRMED' : 'DECLINED', respondedAt: new Date() },
    }),
    prisma.applicationEvent.create({
      data: {
        applicationId: application.id,
        actorId: user.id,
        message: accept
          ? 'Placement confirmed by the student'
          : `Placement offer declined by the student${note ? `: ${note}` : ''}`,
      },
    }),
  ]);
  res.json(studentApplicationView(await ownApplication(user.id, application.id), requestLang(req)));
});

// ── Certificates earned by the student — /api/v1/certificates ───────────────

export const certificatesRouter = Router();
certificatesRouter.use(authenticate, requireRole('STUDENT'));

certificatesRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const items = await prisma.certificate.findMany({
    where: { application: { studentId: user.id }, revokedAt: null },
    include: {
      application: { select: { referenceNo: true, internship: { select: { title: true, durationWeeks: true } } } },
      file: { select: { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true } },
    },
    orderBy: { issuedAt: 'desc' },
  });
  res.json({
    items: items.map((c) => ({
      id: c.id,
      certificateNo: c.certificateNo,
      verificationCode: c.verificationCode,
      issuedAt: c.issuedAt,
      applicationReferenceNo: c.application.referenceNo,
      internshipTitle: c.application.internship.title,
      file: c.file ? fileView(c.file) : null,
    })),
  });
});
