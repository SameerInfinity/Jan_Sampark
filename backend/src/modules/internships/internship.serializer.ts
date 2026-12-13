import { fileView } from '../../lib/fileUrls.js';
import { applicationStatusLabel } from '../../lib/messages.js';
import type { Lang } from '../../lib/i18n.js';
import type { Prisma } from '../../generated/prisma/client.js';

export const internshipPublicSelect = {
  id: true,
  code: true,
  title: true,
  department: true,
  description: true,
  responsibilities: true,
  eligibility: true,
  skillsRequired: true,
  location: true,
  mode: true,
  durationWeeks: true,
  stipend: true,
  openings: true,
  startDate: true,
  applicationDeadline: true,
  status: true,
  createdAt: true,
} satisfies Prisma.InternshipSelect;

type InternshipPublic = Prisma.InternshipGetPayload<{ select: typeof internshipPublicSelect }>;

export function internshipView(i: InternshipPublic) {
  const deadlinePassed = i.applicationDeadline < new Date();
  return { ...i, isAcceptingApplications: i.status === 'OPEN' && !deadlinePassed };
}

const fileSelect = { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true } as const;

export const applicationInclude = {
  internship: { select: internshipPublicSelect },
  placement: true,
  certificate: { include: { file: { select: fileSelect } } },
  resumeFile: { select: fileSelect },
  events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { actor: { select: { id: true, name: true } } } },
} satisfies Prisma.InternshipApplicationInclude;

type ApplicationDetail = Prisma.InternshipApplicationGetPayload<{ include: typeof applicationInclude }>;

function placementView(p: ApplicationDetail['placement']) {
  if (!p) return null;
  return {
    id: p.id,
    status: p.status,
    joiningDate: p.joiningDate,
    endDate: p.endDate,
    mentorName: p.mentorName,
    reportingLocation: p.reportingLocation,
    offerNote: p.offerNote,
    respondedAt: p.respondedAt,
    completedAt: p.completedAt,
  };
}

function certificateView(c: ApplicationDetail['certificate']) {
  if (!c) return null;
  return {
    id: c.id,
    certificateNo: c.certificateNo,
    verificationCode: c.verificationCode,
    issuedAt: c.issuedAt,
    revoked: !!c.revokedAt,
    file: c.file ? fileView(c.file) : null,
  };
}

/** The student's own view: public events only, no reviewer notes. */
export function studentApplicationView(a: ApplicationDetail, lang: Lang) {
  return {
    id: a.id,
    referenceNo: a.referenceNo,
    status: a.status,
    statusLabel: applicationStatusLabel[a.status][lang],
    coverLetter: a.coverLetter,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    internship: internshipView(a.internship),
    resume: a.resumeFile ? fileView(a.resumeFile) : null,
    placement: placementView(a.placement),
    certificate: certificateView(a.certificate),
    canWithdraw: ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED'].includes(a.status),
    canRespondToOffer: a.placement?.status === 'OFFERED',
    timeline: a.events
      .filter((e) => e.isPublic)
      .map((e) => ({
        id: e.id,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        toStatusLabel: e.toStatus ? applicationStatusLabel[e.toStatus][lang] : null,
        message: e.message,
        createdAt: e.createdAt,
      })),
  };
}

export const studentApplicationListItem = (
  a: Prisma.InternshipApplicationGetPayload<{
    include: { internship: { select: typeof internshipPublicSelect }; placement: true; certificate: true };
  }>,
  lang: Lang,
) => ({
  id: a.id,
  referenceNo: a.referenceNo,
  status: a.status,
  statusLabel: applicationStatusLabel[a.status][lang],
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
  internship: { id: a.internship.id, code: a.internship.code, title: a.internship.title, department: a.internship.department, mode: a.internship.mode },
  placementStatus: a.placement?.status ?? null,
  hasCertificate: !!a.certificate && !a.certificate.revokedAt,
});

export { placementView, certificateView };
