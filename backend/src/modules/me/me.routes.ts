import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, languageSchema } from '../../lib/validation.js';
import { badRequest } from '../../lib/errors.js';
import { requestLang } from '../../lib/i18n.js';
import { revokeAllSessions } from '../../lib/tokens.js';
import { authenticate, currentUser, requirePublicUser } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { deleteStoredFile } from '../../services/storage.service.js';
import { getSerializedUser } from '../users/user.serializer.js';
import { studentDetails } from '../auth/auth.routes.js';
import { OPEN_STATUSES } from '../complaints/complaint.workflow.js';
import { ACTIVE_APPLICATION_STATUSES } from '../internships/application.workflow.js';

/** The signed-in citizen's or student's own account — /api/v1/me */
export const meRouter = Router();
meRouter.use(authenticate);

meRouter.get('/', async (req, res) => {
  res.json(await getSerializedUser(currentUser(req).id, requestLang(req)));
});

const profilePatch = z.object({
  name: trimmed(2, 120).optional(),
  language: languageSchema.optional(),
  citizen: z
    .object({
      localityId: uuid,
      address: trimmed(5, 300),
      pincode: z.string().trim().regex(/^\d{6}$/).nullable().optional(),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED']).nullable().optional(),
      dateOfBirth: z.coerce.date().refine((d) => d <= new Date(), 'Date of birth cannot be in the future').nullable().optional(),
      alternatePhone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number').nullable().optional(),
    })
    .optional(),
});

meRouter.patch('/', async (req, res) => {
  const user = currentUser(req);
  const body = parse(profilePatch, req.body);
  if (body.citizen && user.role !== 'CITIZEN' && user.role !== 'STUDENT') {
    throw badRequest('Office accounts do not have a citizen profile', 'NOT_A_CITIZEN');
  }
  if (body.citizen && !(await prisma.locality.findFirst({ where: { id: body.citizen.localityId, isActive: true } }))) {
    throw badRequest('Select a valid village or ward', 'INVALID_LOCALITY');
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: body.name,
      language: body.language,
      citizenProfile: body.citizen ? { upsert: { create: body.citizen, update: body.citizen } } : undefined,
    },
  });
  res.json(await getSerializedUser(user.id, body.language ? (body.language.toLowerCase() as 'en') : requestLang(req)));
});

/** Creating a student profile turns a citizen account into a student account. */
meRouter.put('/student-profile', requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  const body = parse(studentDetails, req.body);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      role: 'STUDENT',
      studentProfile: { upsert: { create: body, update: body } },
    },
  });
  res.json(await getSerializedUser(user.id, requestLang(req)));
});

meRouter.put('/student-profile/resume', requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  const { fileId } = parse(z.object({ fileId: uuid.nullable() }), req.body);
  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });
  if (!profile) throw badRequest('Create your student profile first', 'PROFILE_INCOMPLETE');
  if (fileId) {
    const file = await prisma.storedFile.findFirst({ where: { id: fileId, ownerId: user.id, purpose: 'RESUME' } });
    if (!file) throw badRequest('Upload your resume as a PDF first', 'INVALID_RESUME');
  }
  await prisma.studentProfile.update({ where: { userId: user.id }, data: { resumeFileId: fileId } });
  res.json(await getSerializedUser(user.id, requestLang(req)));
});

/** Counts for the app's home screen. */
meRouter.get('/summary', requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  const now = new Date();
  const [openComplaints, resolvedComplaints, activeApplications, upcomingAppointments, upcomingEvents, unreadNotifications] =
    await Promise.all([
      prisma.complaint.count({ where: { citizenId: user.id, status: { in: OPEN_STATUSES } } }),
      prisma.complaint.count({ where: { citizenId: user.id, status: { in: ['RESOLVED', 'CLOSED'] } } }),
      prisma.internshipApplication.count({ where: { studentId: user.id, status: { in: ACTIVE_APPLICATION_STATUSES } } }),
      prisma.appointment.count({
        where: {
          citizenId: user.id,
          // Requests awaiting a reply, and meetings that have not happened yet.
          OR: [{ status: 'REQUESTED' }, { status: { in: ['CONFIRMED', 'RESCHEDULED'] }, scheduledAt: { gte: now } }],
        },
      }),
      prisma.eventRegistration.count({ where: { userId: user.id, status: 'REGISTERED', event: { startsAt: { gte: now } } } }),
      prisma.notification.count({ where: { userId: user.id, readAt: null } }),
    ]);
  res.json({ openComplaints, resolvedComplaints, activeApplications, upcomingAppointments, upcomingEvents, unreadNotifications });
});

const deviceSchema = z.object({ token: z.string().min(20).max(4096), platform: z.enum(['ANDROID', 'IOS', 'WEB']) });

meRouter.post('/device-tokens', async (req, res) => {
  const user = currentUser(req);
  const body = parse(deviceSchema, req.body);
  // A device token belongs to whoever signed in on that device most recently.
  await prisma.deviceToken.upsert({
    where: { token: body.token },
    create: { userId: user.id, token: body.token, platform: body.platform },
    update: { userId: user.id, platform: body.platform, lastSeenAt: new Date() },
  });
  res.status(204).end();
});

meRouter.delete('/device-tokens', async (req, res) => {
  const { token } = parse(z.object({ token: z.string().min(20) }), req.body);
  await prisma.deviceToken.deleteMany({ where: { token, userId: currentUser(req).id } });
  res.status(204).end();
});

/**
 * Right to access (Digital Personal Data Protection Act, 2023): everything the
 * platform holds about the user, as a downloadable JSON document.
 */
meRouter.get('/export', requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  const data = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      id: true,
      role: true,
      name: true,
      phone: true,
      language: true,
      consentVersion: true,
      consentAcceptedAt: true,
      createdAt: true,
      citizenProfile: { include: { locality: { select: { name: true, type: true } } } },
      studentProfile: true,
      complaints: {
        select: {
          trackingId: true,
          title: true,
          description: true,
          status: true,
          address: true,
          createdAt: true,
          resolvedAt: true,
          resolutionNote: true,
          citizenRating: true,
          events: { where: { isPublic: true }, select: { type: true, toStatus: true, message: true, createdAt: true } },
        },
      },
      applications: {
        select: { referenceNo: true, status: true, coverLetter: true, createdAt: true, internship: { select: { title: true } } },
      },
      appointments: { select: { referenceNo: true, reason: true, purpose: true, status: true, scheduledAt: true, createdAt: true } },
      eventRegistrations: { select: { attendees: true, status: true, event: { select: { title: true, startsAt: true } } } },
      notifications: { select: { title: true, body: true, createdAt: true, readAt: true } },
    },
  });
  res.setHeader('Content-Disposition', `attachment; filename="jan-sampark-my-data-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json({ exportedAt: new Date().toISOString(), platform: 'Jan Sampark', data });
});

/**
 * Account deletion. Personal identifiers are erased immediately and the account
 * is closed. Grievance records are kept in anonymised form because the office
 * must retain them for accountability (see docs/SECURITY.md → Data retention).
 */
meRouter.delete('/', requirePublicUser, async (req, res) => {
  const user = currentUser(req);
  parse(z.object({ confirm: z.literal('DELETE', { error: 'Type DELETE to confirm' }) }), req.body);

  const resumes = await prisma.storedFile.findMany({
    where: { ownerId: user.id, purpose: 'RESUME' },
    select: { id: true },
  });

  await prisma.$transaction([
    prisma.citizenProfile.deleteMany({ where: { userId: user.id } }),
    prisma.studentProfile.deleteMany({ where: { userId: user.id } }),
    prisma.deviceToken.deleteMany({ where: { userId: user.id } }),
    prisma.notification.deleteMany({ where: { userId: user.id } }),
    prisma.eventRegistration.deleteMany({ where: { userId: user.id } }),
    // Grievances stay as public records, but without where the person lives.
    prisma.complaint.updateMany({
      where: { citizenId: user.id },
      data: { address: null, landmark: null, latitude: null, longitude: null },
    }),
    prisma.internshipApplication.updateMany({ where: { studentId: user.id }, data: { coverLetter: null } }),
    prisma.appointment.updateMany({
      where: { citizenId: user.id, status: { in: ['REQUESTED', 'CONFIRMED', 'RESCHEDULED'] } },
      data: { status: 'CANCELLED' },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: {
        name: 'Deleted user',
        phone: null,
        email: null,
        isActive: false,
        deletedAt: new Date(),
        permissions: [],
      },
    }),
  ]);
  await revokeAllSessions(user.id);
  for (const f of resumes) await deleteStoredFile(f.id).catch(() => undefined);

  await audit(req, { action: 'account.deleted', entityType: 'User', entityId: user.id, summary: 'User deleted their account' });
  res.json({ deleted: true });
});
