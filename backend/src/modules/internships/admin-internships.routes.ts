import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { env } from '../../config/env.js';
import { parse, uuid, trimmed, optionalText, pagination, stringList, csvEnum, isoDate } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { nextReference } from '../../lib/references.js';
import { randomReadableCode } from '../../lib/crypto.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { applicationStatusLabel, formatDate, message } from '../../lib/messages.js';
import { fileView } from '../../lib/fileUrls.js';
import { authenticate, currentUser, hasPermission, requirePermission, requireStaff } from '../../middleware/auth.js';
import { notify } from '../../services/notification.service.js';
import { audit } from '../../services/audit.service.js';
import { storeFile } from '../../services/storage.service.js';
import { generateCertificatePdf } from '../../services/pdf.service.js';
import { getOfficeSettings } from '../../services/settings.service.js';
import { canMoveApplication, APPLICATION_TRANSITIONS } from './application.workflow.js';
import { applicationInclude, certificateView, placementView } from './internship.serializer.js';
import type { Prisma } from '../../generated/prisma/client.js';

// ── Internship opportunities — /api/v1/admin/internships ────────────────────

export const adminInternshipsRouter = Router();
adminInternshipsRouter.use(
  authenticate,
  requireStaff,
  requirePermission(PERMISSIONS.INTERNSHIPS_MANAGE, PERMISSIONS.APPLICATIONS_REVIEW),
);

const internshipBody = z.object({
  title: trimmed(4, 150),
  department: trimmed(2, 120),
  description: trimmed(20, 5000),
  responsibilities: stringList(20, 300),
  eligibility: trimmed(5, 1000),
  skillsRequired: stringList(20, 60),
  location: trimmed(2, 150),
  mode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']),
  durationWeeks: z.coerce.number().int().min(1).max(52),
  stipend: z.coerce.number().int().min(0).max(200000).nullable().optional(),
  openings: z.coerce.number().int().min(1).max(500),
  startDate: isoDate.nullable().optional(),
  applicationDeadline: isoDate,
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED']).default('DRAFT'),
});

const internshipListSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  status: csvEnum(['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED']),
});

adminInternshipsRouter.get('/', async (req, res) => {
  const f = parse(internshipListSchema, req.query);
  const where: Prisma.InternshipWhereInput = {
    ...(f.status?.length ? { status: { in: f.status } } : { status: { not: 'ARCHIVED' } }),
    ...(f.q ? { OR: [{ title: { contains: f.q, mode: 'insensitive' } }, { code: { contains: f.q, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.internship.findMany({
      where,
      orderBy: [{ status: 'asc' }, { applicationDeadline: 'desc' }],
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
      include: { createdBy: { select: { id: true, name: true } } },
    }),
    prisma.internship.count({ where }),
  ]);
  const counts = await prisma.internshipApplication.groupBy({
    by: ['internshipId', 'status'],
    where: { internshipId: { in: items.map((i) => i.id) } },
    _count: { _all: true },
  });
  res.json({
    items: items.map((i) => {
      const mine = counts.filter((c) => c.internshipId === i.id);
      const by = (s: string) => mine.find((c) => c.status === s)?._count._all ?? 0;
      return {
        ...i,
        applicationCounts: {
          total: mine.filter((c) => c.status !== 'WITHDRAWN').reduce((sum, c) => sum + c._count._all, 0),
          pendingReview: by('APPLIED') + by('UNDER_REVIEW'),
          shortlisted: by('SHORTLISTED'),
          selected: by('SELECTED') + by('COMPLETED'),
        },
      };
    }),
    page: f.page,
    pageSize: f.pageSize,
    total,
  });
});

adminInternshipsRouter.get('/:id', async (req, res) => {
  const internship = await prisma.internship.findUnique({
    where: { id: parse(uuid, req.params.id) },
    include: { createdBy: { select: { id: true, name: true } } },
  });
  if (!internship) throw notFound('Internship');
  const counts = await prisma.internshipApplication.groupBy({
    by: ['status'],
    where: { internshipId: internship.id },
    _count: { _all: true },
  });
  res.json({ ...internship, statusCounts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) });
});

adminInternshipsRouter.post('/', requirePermission(PERMISSIONS.INTERNSHIPS_MANAGE), async (req, res) => {
  const user = currentUser(req);
  const body = parse(internshipBody, req.body);
  if (body.status === 'OPEN' && body.applicationDeadline < new Date()) {
    throw badRequest('The application deadline must be in the future to open applications', 'DEADLINE_PASSED');
  }
  const internship = await prisma.$transaction(async (tx) =>
    tx.internship.create({ data: { ...body, code: await nextReference('OPP', tx), createdById: user.id } }),
  );
  await audit(req, {
    action: 'internship.created',
    entityType: 'Internship',
    entityId: internship.id,
    summary: `Created internship ${internship.code} “${internship.title}” (${internship.status.toLowerCase()})`,
  });
  res.status(201).json(internship);
});

adminInternshipsRouter.put('/:id', requirePermission(PERMISSIONS.INTERNSHIPS_MANAGE), async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(internshipBody, req.body);
  const existing = await prisma.internship.findUnique({ where: { id } });
  if (!existing) throw notFound('Internship');
  if (body.status === 'OPEN' && body.applicationDeadline < new Date()) {
    throw badRequest('Move the application deadline to a future date before reopening', 'DEADLINE_PASSED');
  }
  const internship = await prisma.internship.update({ where: { id }, data: body });
  await audit(req, {
    action: 'internship.updated',
    entityType: 'Internship',
    entityId: id,
    summary: `Updated internship ${internship.code}${existing.status !== body.status ? ` (${existing.status} → ${body.status})` : ''}`,
  });
  res.json(internship);
});

// ── Applications — /api/v1/admin/applications ───────────────────────────────

export const adminApplicationsRouter = Router();
adminApplicationsRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.APPLICATIONS_REVIEW));

const APP_STATUSES = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'SELECTED', 'REJECTED', 'COMPLETED', 'WITHDRAWN'] as const;

const appListSchema = pagination.extend({
  internshipId: uuid.optional(),
  status: csvEnum(APP_STATUSES),
  q: z.string().trim().max(100).optional(),
});

adminApplicationsRouter.get('/', async (req, res) => {
  const f = parse(appListSchema, req.query);
  const where: Prisma.InternshipApplicationWhereInput = {
    ...(f.internshipId ? { internshipId: f.internshipId } : {}),
    ...(f.status?.length ? { status: { in: f.status } } : {}),
    ...(f.q
      ? {
          OR: [
            { referenceNo: { contains: f.q, mode: 'insensitive' } },
            { student: { name: { contains: f.q, mode: 'insensitive' } } },
            { student: { studentProfile: { institution: { contains: f.q, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
  const [items, total, statusCounts] = await Promise.all([
    prisma.internshipApplication.findMany({
      where,
      include: {
        internship: { select: { id: true, code: true, title: true } },
        student: {
          select: {
            id: true,
            name: true,
            studentProfile: { select: { institution: true, course: true, yearOfStudy: true, technicalSkills: true } },
          },
        },
        placement: { select: { status: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.internshipApplication.count({ where }),
    prisma.internshipApplication.groupBy({
      by: ['status'],
      where: f.internshipId ? { internshipId: f.internshipId } : {},
      _count: { _all: true },
    }),
  ]);
  res.json({
    items: items.map((a) => ({
      id: a.id,
      referenceNo: a.referenceNo,
      status: a.status,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
      internship: a.internship,
      student: { id: a.student.id, name: a.student.name, ...a.student.studentProfile },
      placementStatus: a.placement?.status ?? null,
    })),
    page: f.page,
    pageSize: f.pageSize,
    total,
    statusCounts: Object.fromEntries(APP_STATUSES.map((s) => [s, statusCounts.find((c) => c.status === s)?._count._all ?? 0])),
  });
});

async function loadApplication(id: string) {
  const application = await prisma.internshipApplication.findFirst({
    where: uuid.safeParse(id).success ? { id } : { referenceNo: id.toUpperCase() },
    include: {
      ...applicationInclude,
      student: {
        select: { id: true, name: true, phone: true, language: true, studentProfile: true },
      },
      reviewedBy: { select: { id: true, name: true } },
    },
  });
  if (!application) throw notFound('Application');
  return application;
}

function adminApplicationView(a: Awaited<ReturnType<typeof loadApplication>>, canSeeContact: boolean) {
  const sp = a.student.studentProfile;
  return {
    id: a.id,
    referenceNo: a.referenceNo,
    status: a.status,
    coverLetter: a.coverLetter,
    reviewerNote: a.reviewerNote,
    reviewedBy: a.reviewedBy,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    internship: a.internship,
    student: {
      id: a.student.id,
      name: a.student.name,
      phone: canSeeContact ? a.student.phone : null,
      email: sp?.email ?? null,
      institution: sp?.institution,
      course: sp?.course,
      qualification: sp?.qualification,
      yearOfStudy: sp?.yearOfStudy,
      graduationYear: sp?.graduationYear,
      technicalSkills: sp?.technicalSkills ?? [],
      softSkills: sp?.softSkills ?? [],
      interests: sp?.interests ?? [],
      bio: sp?.bio,
      linkedinUrl: sp?.linkedinUrl,
      portfolioUrl: sp?.portfolioUrl,
    },
    resume: a.resumeFile ? fileView(a.resumeFile) : null,
    // The performance note is the office's own assessment, so only staff see it.
    placement: a.placement ? { ...placementView(a.placement), performanceNote: a.placement.performanceNote } : null,
    certificate: certificateView(a.certificate),
    allowedTransitions: APPLICATION_TRANSITIONS[a.status],
    events: a.events.map((e) => ({
      id: e.id,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      message: e.message,
      isPublic: e.isPublic,
      actor: e.actor,
      createdAt: e.createdAt,
    })),
  };
}

adminApplicationsRouter.get('/:id', async (req, res) => {
  const application = await loadApplication(String(req.params.id));
  res.json(adminApplicationView(application, hasPermission(req.user, PERMISSIONS.CITIZENS_VIEW)));
});

const decisionSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'SHORTLISTED', 'SELECTED', 'REJECTED']),
  /** Shown to the student in their application timeline. */
  message: optionalText(1000),
  /** Internal note, visible to staff only. */
  reviewerNote: optionalText(2000),
});

adminApplicationsRouter.post('/:id/status', async (req, res) => {
  const user = currentUser(req);
  const body = parse(decisionSchema, req.body);
  const application = await loadApplication(String(req.params.id));
  const from = application.status;

  if (!canMoveApplication(from, body.status)) {
    throw conflict(`Cannot move an application from ${from.toLowerCase()} to ${body.status.toLowerCase()}`, 'INVALID_TRANSITION');
  }
  if (body.status === 'SELECTED') {
    const filled = await prisma.internshipApplication.count({
      where: {
        internshipId: application.internship.id,
        // A selection whose placement was declined or cancelled no longer holds a seat.
        OR: [
          { status: 'COMPLETED' },
          { status: 'SELECTED', NOT: { placement: { is: { status: { in: ['DECLINED', 'CANCELLED'] } } } } },
        ],
      },
    });
    if (filled >= application.internship.openings) {
      throw conflict(`All ${application.internship.openings} openings are already filled`, 'OPENINGS_FILLED');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.internshipApplication.update({
      where: { id: application.id },
      data: {
        status: body.status,
        reviewedById: user.id,
        ...(body.reviewerNote ? { reviewerNote: body.reviewerNote } : {}),
      },
    });
    await tx.applicationEvent.create({
      data: { applicationId: application.id, fromStatus: from, toStatus: body.status, message: body.message, actorId: user.id },
    });
    if (body.status === 'REJECTED' && application.placement && application.placement.status !== 'COMPLETED') {
      await tx.placement.update({ where: { id: application.placement.id }, data: { status: 'CANCELLED' } });
    }
    await audit(
      req,
      {
        action: 'application.status_changed',
        entityType: 'InternshipApplication',
        entityId: application.id,
        summary: `${application.referenceNo} (${application.student.name}): ${from} → ${body.status}`,
      },
      tx,
    );
  });

  await notify({
    userIds: [application.student.id],
    type: 'APPLICATION_UPDATE',
    build: (l) =>
      message('applicationStatus', l, {
        ref: application.referenceNo,
        title: application.internship.title,
        status: applicationStatusLabel[body.status][l],
      }),
    data: { applicationId: application.id },
  });

  res.json(adminApplicationView(await loadApplication(application.id), hasPermission(user, PERMISSIONS.CITIZENS_VIEW)));
});

adminApplicationsRouter.patch('/:id/note', async (req, res) => {
  const { reviewerNote } = parse(z.object({ reviewerNote: optionalText(2000) }), req.body);
  const application = await loadApplication(String(req.params.id));
  await prisma.internshipApplication.update({ where: { id: application.id }, data: { reviewerNote } });
  res.json(adminApplicationView(await loadApplication(application.id), hasPermission(req.user, PERMISSIONS.CITIZENS_VIEW)));
});

// ── Placement (onboarding) ──────────────────────────────────────────────────

const offerSchema = z
  .object({
    joiningDate: isoDate,
    endDate: isoDate.nullable().optional(),
    mentorName: optionalText(120),
    reportingLocation: optionalText(200),
    offerNote: optionalText(1000),
  })
  .refine((v) => !v.endDate || v.endDate > v.joiningDate, { message: 'End date must be after the joining date', path: ['endDate'] });

adminApplicationsRouter.post('/:id/placement', async (req, res) => {
  const user = currentUser(req);
  const body = parse(offerSchema, req.body);
  const application = await loadApplication(String(req.params.id));
  if (application.status !== 'SELECTED') throw conflict('Only selected applicants can receive a placement offer', 'NOT_SELECTED');
  if (application.placement && !['OFFERED', 'DECLINED', 'CANCELLED'].includes(application.placement.status)) {
    throw conflict('The placement is already confirmed', 'PLACEMENT_CONFIRMED');
  }

  const endDate = body.endDate ?? new Date(body.joiningDate.getTime() + application.internship.durationWeeks * 7 * 86400000);
  const data = {
    status: 'OFFERED' as const,
    joiningDate: body.joiningDate,
    endDate,
    mentorName: body.mentorName,
    reportingLocation: body.reportingLocation,
    offerNote: body.offerNote,
    respondedAt: null,
  };
  await prisma.$transaction([
    prisma.placement.upsert({ where: { applicationId: application.id }, create: { applicationId: application.id, ...data }, update: data }),
    prisma.applicationEvent.create({
      data: {
        applicationId: application.id,
        actorId: user.id,
        message: `Placement offered: joining on ${formatDate(body.joiningDate, 'en')}${body.reportingLocation ? ` at ${body.reportingLocation}` : ''}`,
      },
    }),
  ]);
  await audit(req, {
    action: 'placement.offered',
    entityType: 'InternshipApplication',
    entityId: application.id,
    summary: `Placement offered to ${application.student.name} (${application.referenceNo})`,
  });
  await notify({
    userIds: [application.student.id],
    type: 'APPLICATION_UPDATE',
    build: (l) => message('placementOffered', l, { title: application.internship.title, date: formatDate(body.joiningDate, l) }),
    data: { applicationId: application.id },
  });
  res.json(adminApplicationView(await loadApplication(application.id), hasPermission(user, PERMISSIONS.CITIZENS_VIEW)));
});

/** Marks that the intern has joined (CONFIRMED → ONGOING). */
adminApplicationsRouter.post('/:id/placement/start', async (req, res) => {
  const user = currentUser(req);
  const application = await loadApplication(String(req.params.id));
  if (application.placement?.status !== 'CONFIRMED') throw conflict('The student has not confirmed the placement yet', 'NOT_CONFIRMED');
  await prisma.$transaction([
    // Starting before the planned date makes today the actual joining date.
    prisma.placement.update({
      where: { id: application.placement.id },
      data: { status: 'ONGOING', ...(application.placement.joiningDate > new Date() ? { joiningDate: new Date() } : {}) },
    }),
    prisma.applicationEvent.create({ data: { applicationId: application.id, actorId: user.id, message: 'Internship started' } }),
  ]);
  res.json(adminApplicationView(await loadApplication(application.id), hasPermission(user, PERMISSIONS.CITIZENS_VIEW)));
});

adminApplicationsRouter.post('/:id/complete', async (req, res) => {
  const user = currentUser(req);
  const { performanceNote } = parse(z.object({ performanceNote: optionalText(2000) }), req.body);
  const application = await loadApplication(String(req.params.id));
  if (!application.placement || !['CONFIRMED', 'ONGOING'].includes(application.placement.status)) {
    throw conflict('Only a confirmed or ongoing placement can be completed', 'PLACEMENT_NOT_ACTIVE');
  }
  if (application.placement.joiningDate > new Date()) {
    throw conflict('This internship has not started yet. Mark it as started first.', 'NOT_STARTED');
  }
  await prisma.$transaction(async (tx) => {
    await tx.placement.update({
      where: { id: application.placement!.id },
      data: { status: 'COMPLETED', completedAt: new Date(), performanceNote },
    });
    await tx.internshipApplication.update({ where: { id: application.id }, data: { status: 'COMPLETED' } });
    await tx.applicationEvent.create({
      data: {
        applicationId: application.id,
        fromStatus: application.status,
        toStatus: 'COMPLETED',
        actorId: user.id,
        message: 'Internship completed',
      },
    });
    await audit(
      req,
      {
        action: 'internship.completed',
        entityType: 'InternshipApplication',
        entityId: application.id,
        summary: `${application.student.name} completed “${application.internship.title}”`,
      },
      tx,
    );
  });
  await notify({
    userIds: [application.student.id],
    type: 'APPLICATION_UPDATE',
    build: (l) =>
      message('applicationStatus', l, {
        ref: application.referenceNo,
        title: application.internship.title,
        status: applicationStatusLabel.COMPLETED[l],
      }),
    data: { applicationId: application.id },
  });
  res.json(adminApplicationView(await loadApplication(application.id), hasPermission(user, PERMISSIONS.CITIZENS_VIEW)));
});

// ── Certificates ────────────────────────────────────────────────────────────

adminApplicationsRouter.post('/:id/certificate', requirePermission(PERMISSIONS.CERTIFICATES_ISSUE), async (req, res) => {
  const user = currentUser(req);
  const application = await loadApplication(String(req.params.id));
  if (application.status !== 'COMPLETED' || !application.placement) {
    throw conflict('Certificates can only be issued for completed internships', 'NOT_COMPLETED');
  }
  if (application.certificate && !application.certificate.revokedAt) {
    throw conflict(`Certificate ${application.certificate.certificateNo} has already been issued`, 'CERTIFICATE_EXISTS');
  }
  const sp = application.student.studentProfile;
  if (!sp) throw badRequest('The student profile is incomplete', 'PROFILE_INCOMPLETE');

  const office = await getOfficeSettings();
  const verificationCode = randomReadableCode(10);
  const issuedAt = new Date();

  const certificate = await prisma.$transaction(async (tx) => {
    const certificateNo = await nextReference('CERT', tx);
    const pdf = await generateCertificatePdf({
      certificateNo,
      verificationCode,
      verifyUrl: `${env.PUBLIC_API_URL}/api/v1/public/certificates/verify/${verificationCode}`,
      studentName: application.student.name,
      institution: sp.institution,
      course: sp.course,
      internshipTitle: application.internship.title,
      department: application.internship.department,
      startDate: application.placement!.joiningDate,
      endDate: application.placement!.completedAt ?? application.placement!.endDate ?? issuedAt,
      issuedAt,
      officeName: office.officeName,
      constituencyName: office.constituencyName,
    });
    const file = await storeFile(
      { buffer: pdf, originalName: `${certificateNo}.pdf`, purpose: 'CERTIFICATE', ownerId: application.student.id },
      tx,
    );
    if (application.certificate) await tx.certificate.delete({ where: { id: application.certificate.id } });
    const created = await tx.certificate.create({
      data: { certificateNo, verificationCode, applicationId: application.id, issuedById: user.id, fileId: file.id, issuedAt },
    });
    await tx.applicationEvent.create({
      data: { applicationId: application.id, actorId: user.id, message: `Certificate ${certificateNo} issued` },
    });
    await audit(
      req,
      {
        action: 'certificate.issued',
        entityType: 'Certificate',
        entityId: created.id,
        summary: `Issued ${certificateNo} to ${application.student.name}`,
      },
      tx,
    );
    return created;
  });

  await notify({
    userIds: [application.student.id],
    type: 'APPLICATION_UPDATE',
    build: (l) => message('certificateIssued', l, { no: certificate.certificateNo, title: application.internship.title }),
    data: { applicationId: application.id, certificateId: certificate.id },
  });
  res.status(201).json(adminApplicationView(await loadApplication(application.id), hasPermission(user, PERMISSIONS.CITIZENS_VIEW)));
});

adminApplicationsRouter.post('/:id/certificate/revoke', requirePermission(PERMISSIONS.CERTIFICATES_ISSUE), async (req, res) => {
  const { reason } = parse(z.object({ reason: trimmed(5, 500) }), req.body);
  const application = await loadApplication(String(req.params.id));
  if (!application.certificate || application.certificate.revokedAt) throw notFound('Active certificate');
  await prisma.$transaction([
    prisma.certificate.update({ where: { id: application.certificate.id }, data: { revokedAt: new Date() } }),
    prisma.applicationEvent.create({
      data: { applicationId: application.id, actorId: currentUser(req).id, message: `Certificate ${application.certificate.certificateNo} revoked: ${reason}` },
    }),
  ]);
  await notify({
    userIds: [application.student.id],
    type: 'APPLICATION_UPDATE',
    build: (l) => message('certificateRevoked', l, { no: application.certificate!.certificateNo, reason }),
    data: { applicationId: application.id },
  });
  await audit(req, {
    action: 'certificate.revoked',
    entityType: 'Certificate',
    entityId: application.certificate.id,
    summary: `Revoked ${application.certificate.certificateNo}: ${reason}`,
  });
  res.json(adminApplicationView(await loadApplication(application.id), hasPermission(req.user, PERMISSIONS.CITIZENS_VIEW)));
});
