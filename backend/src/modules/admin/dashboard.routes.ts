import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, isoDate, uuid } from '../../lib/validation.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { authenticate, currentUser, hasPermission, requirePermission, requireStaff } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import {
  complaintSummary,
  complaintTrend,
  complaintsByCategory,
  complaintsByLocality,
  internshipStats,
  staffPerformance,
} from '../../services/reports.service.js';
import { buildWorkbook } from '../../services/excel.service.js';
import { generateSummaryPdf } from '../../services/pdf.service.js';
import { getOfficeSettings } from '../../services/settings.service.js';
import { adminListItem, complaintListInclude } from '../complaints/complaint.serializer.js';
import { buildComplaintFilter } from '../complaints/admin-complaints.routes.js';
import { complaintStatusLabel, istDateStamp } from '../../lib/messages.js';
import { pagination, csvEnum } from '../../lib/validation.js';

// ── Overview — /api/v1/admin/dashboard ──────────────────────────────────────

export const dashboardRouter = Router();
dashboardRouter.use(authenticate, requireStaff);

/**
 * One call for the dashboard home. Each section is included only when the
 * signed-in officer is allowed to see it.
 */
dashboardRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const { days } = parse(z.object({ days: z.coerce.number().int().refine((d) => [7, 30, 90].includes(d)).default(30) }), req.query);
  const seeComplaints = hasPermission(user, PERMISSIONS.COMPLAINTS_VIEW) || hasPermission(user, PERMISSIONS.REPORTS_VIEW);
  const seeInternships = hasPermission(user, PERMISSIONS.APPLICATIONS_REVIEW) || hasPermission(user, PERMISSIONS.REPORTS_VIEW);
  const seeAppointments = hasPermission(user, PERMISSIONS.APPOINTMENTS_MANAGE) || hasPermission(user, PERMISSIONS.REPORTS_VIEW);
  const seeCitizens = hasPermission(user, PERMISSIONS.CITIZENS_VIEW) || hasPermission(user, PERMISSIONS.REPORTS_VIEW);

  const now = new Date();
  const periodStart = new Date(now.getTime() - days * 86400000);
  const prevStart = new Date(now.getTime() - 2 * days * 86400000);

  const [complaints, internships, appointments, citizens, myQueue] = await Promise.all([
    seeComplaints
      ? (async () => {
          const [summary, trend, byLocality, byCategory, recent, workload, current, previous, resolvedNow, resolvedPrev] = await Promise.all([
            complaintSummary(),
            complaintTrend(days),
            complaintsByLocality(),
            complaintsByCategory(),
            prisma.complaint.findMany({ include: complaintListInclude, orderBy: { createdAt: 'desc' }, take: 8 }),
            staffPerformance({ from: periodStart }),
            prisma.complaint.count({ where: { createdAt: { gte: periodStart } } }),
            prisma.complaint.count({ where: { createdAt: { gte: prevStart, lt: periodStart } } }),
            prisma.complaint.count({ where: { resolvedAt: { gte: periodStart } } }),
            prisma.complaint.count({ where: { resolvedAt: { gte: prevStart, lt: periodStart } } }),
          ]);
          return {
            ...summary,
            period: { days, submitted: current, submittedPrevious: previous, resolved: resolvedNow, resolvedPrevious: resolvedPrev },
            trend,
            byLocality: byLocality.filter((l) => l.total > 0).slice(0, 10),
            byCategory: byCategory.filter((c) => c.total > 0),
            recent: recent.map(adminListItem),
            workload: workload.slice(0, 8),
          };
        })()
      : null,
    seeInternships ? internshipStats() : null,
    seeAppointments
      ? Promise.all([
          prisma.appointment.count({ where: { status: 'REQUESTED' } }),
          prisma.appointment.findMany({
            where: { status: { in: ['CONFIRMED', 'RESCHEDULED'] }, scheduledAt: { gte: now } },
            orderBy: { scheduledAt: 'asc' },
            take: 5,
            select: { id: true, referenceNo: true, scheduledAt: true, location: true, reason: true, citizen: { select: { name: true } } },
          }),
        ]).then(([requested, upcoming]) => ({ requested, upcoming }))
      : null,
    seeCitizens
      ? Promise.all([
          prisma.user.count({ where: { role: { in: ['CITIZEN', 'STUDENT'] }, deletedAt: null } }),
          prisma.user.count({ where: { role: 'STUDENT', deletedAt: null } }),
          prisma.user.count({ where: { role: { in: ['CITIZEN', 'STUDENT'] }, deletedAt: null, createdAt: { gte: periodStart } } }),
          prisma.user.count({ where: { role: { in: ['CITIZEN', 'STUDENT'] }, deletedAt: null, createdAt: { gte: prevStart, lt: periodStart } } }),
        ]).then(([total, students, joined, joinedPrevious]) => ({ total, students, joined, joinedPrevious }))
      : null,
    hasPermission(user, PERMISSIONS.COMPLAINTS_UPDATE)
      ? prisma.complaint
          .findMany({
            where: { assignedToId: user.id, status: { in: ['ASSIGNED', 'IN_PROGRESS'] } },
            include: complaintListInclude,
            orderBy: { dueAt: 'asc' },
            take: 6,
          })
          .then((rows) => rows.map(adminListItem))
      : null,
  ]);

  res.json({ generatedAt: now, days, complaints, internships, appointments, citizens, myQueue });
});

// ── Reports — /api/v1/admin/reports ─────────────────────────────────────────

export const reportsRouter = Router();
reportsRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.REPORTS_VIEW, PERMISSIONS.REPORTS_EXPORT));

const periodSchema = z.object({ from: isoDate.optional(), to: isoDate.optional() });
const fmt = (d?: Date) => (d ? d.toISOString().slice(0, 10) : '');
const periodLabel = (p: { from?: Date; to?: Date }) =>
  p.from || p.to ? `${p.from ? fmt(p.from) : 'beginning'} to ${p.to ? fmt(p.to) : 'today'}` : 'All time';

reportsRouter.get('/overview', async (req, res) => {
  const p = parse(periodSchema, req.query);
  const [summary, villages, wards, categories, staff] = await Promise.all([
    complaintSummary(p),
    complaintsByLocality(p, 'VILLAGE'),
    complaintsByLocality(p, 'WARD'),
    complaintsByCategory(p),
    staffPerformance(p),
  ]);
  res.json({ period: { from: p.from ?? null, to: p.to ?? null, label: periodLabel(p) }, summary, villages, wards, categories, staff });
});

reportsRouter.get('/internships', async (_req, res) => {
  const [stats, perInternship] = await Promise.all([
    internshipStats(),
    prisma.internship.findMany({
      where: { status: { not: 'ARCHIVED' } },
      select: { id: true, code: true, title: true, status: true, openings: true, applicationDeadline: true },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const counts = await prisma.internshipApplication.groupBy({ by: ['internshipId', 'status'], _count: { _all: true } });
  res.json({
    ...stats,
    internships: perInternship.map((i) => {
      const c = (s: string) => counts.find((x) => x.internshipId === i.id && x.status === s)?._count._all ?? 0;
      return {
        ...i,
        applications: counts.filter((x) => x.internshipId === i.id && x.status !== 'WITHDRAWN').reduce((a, b) => a + b._count._all, 0),
        selected: c('SELECTED') + c('COMPLETED'),
        completed: c('COMPLETED'),
      };
    }),
  });
});

// ── Exports ─────────────────────────────────────────────────────────────────

const exportGuard = requirePermission(PERMISSIONS.REPORTS_EXPORT);

function sendFile(res: import('express').Response, buffer: Buffer, filename: string, type: string) {
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', String(buffer.length));
  res.end(buffer);
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const stamp = () => istDateStamp();

const complaintExportSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  status: csvEnum(['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  priority: csvEnum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  categoryId: uuid.optional(),
  localityId: uuid.optional(),
  departmentId: uuid.optional(),
  assignedToId: z.union([uuid, z.literal('me'), z.literal('unassigned')]).optional(),
  overdue: z.enum(['true', 'false']).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  sort: z.enum(['newest', 'oldest', 'due', 'priority', 'updated']).default('newest'),
});

reportsRouter.get('/export/complaints.xlsx', exportGuard, async (req, res) => {
  const user = currentUser(req);
  const f = parse(complaintExportSchema, req.query);
  const showContact = hasPermission(user, PERMISSIONS.CITIZENS_VIEW);
  const rows = await prisma.complaint.findMany({
    where: buildComplaintFilter(user, f),
    include: { ...complaintListInclude, citizen: { select: { id: true, name: true, phone: true } } },
    orderBy: { createdAt: 'desc' },
    take: 20000,
  });
  const buffer = await buildWorkbook({
    title: 'Complaints register',
    generatedBy: user.name,
    filters: Object.fromEntries(Object.entries(req.query).map(([k, v]) => [k, String(v)])),
    sheets: [
      {
        name: 'Complaints',
        columns: [
          { header: 'Docket no.', key: 'trackingId', width: 18 },
          { header: 'Submitted on', key: 'createdAt', width: 18, numFmt: 'dd-mmm-yyyy hh:mm' },
          { header: 'Title', key: 'title', width: 40 },
          { header: 'Category', key: 'category', width: 22 },
          { header: 'Village / ward', key: 'locality', width: 22 },
          { header: 'Type', key: 'localityType', width: 10 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Priority', key: 'priority', width: 10 },
          { header: 'Department', key: 'department', width: 24 },
          { header: 'Assigned to', key: 'assignedTo', width: 22 },
          { header: 'Due by', key: 'dueAt', width: 14, numFmt: 'dd-mmm-yyyy' },
          { header: 'Overdue', key: 'overdue', width: 10 },
          { header: 'Resolved on', key: 'resolvedAt', width: 14, numFmt: 'dd-mmm-yyyy' },
          { header: 'Citizen', key: 'citizen', width: 22 },
          ...(showContact ? [{ header: 'Phone', key: 'phone', width: 16 }] : []),
        ],
        rows: rows.map((c) => {
          const item = adminListItem(c);
          return {
            trackingId: c.trackingId,
            createdAt: c.createdAt,
            title: c.title,
            category: c.category.name,
            locality: c.locality.name,
            localityType: c.locality.type === 'VILLAGE' ? 'Village' : 'Ward',
            status: complaintStatusLabel[c.status].en,
            priority: c.priority.charAt(0) + c.priority.slice(1).toLowerCase(),
            department: c.department?.name ?? '',
            assignedTo: c.assignedTo?.name ?? '',
            dueAt: c.dueAt,
            overdue: item.isOverdue ? 'Yes' : '',
            resolvedAt: c.resolvedAt,
            citizen: c.citizen.name,
            phone: showContact && c.citizen.phone ? `+${c.citizen.phone}` : '',
          };
        }),
      },
    ],
  });
  await audit(req, { action: 'report.exported', entityType: 'Report', summary: `Exported ${rows.length} complaints to Excel` });
  sendFile(res, buffer, `complaints-${stamp()}.xlsx`, XLSX);
});

reportsRouter.get('/export/localities.xlsx', exportGuard, async (req, res) => {
  const user = currentUser(req);
  const p = parse(periodSchema, req.query);
  const [villages, wards] = await Promise.all([complaintsByLocality(p, 'VILLAGE'), complaintsByLocality(p, 'WARD')]);
  const columns = [
    { header: 'Name', key: 'name', width: 28 },
    { header: 'Code', key: 'code', width: 10 },
    { header: 'Total', key: 'total', width: 10 },
    { header: 'Pending', key: 'open', width: 10 },
    { header: 'Resolved', key: 'resolved', width: 10 },
    { header: 'Overdue', key: 'overdue', width: 10 },
    { header: 'Resolution rate (%)', key: 'resolutionRate', width: 18 },
  ];
  const buffer = await buildWorkbook({
    title: 'Village-wise and ward-wise complaints',
    generatedBy: user.name,
    filters: { Period: periodLabel(p) },
    sheets: [
      { name: 'Villages', columns, rows: villages },
      { name: 'Wards', columns, rows: wards },
    ],
  });
  await audit(req, { action: 'report.exported', entityType: 'Report', summary: 'Exported village/ward report to Excel' });
  sendFile(res, buffer, `locality-report-${stamp()}.xlsx`, XLSX);
});

reportsRouter.get('/export/summary.pdf', exportGuard, async (req, res) => {
  const user = currentUser(req);
  const p = parse(periodSchema, req.query);
  const [office, summary, villages, wards, categories, staff] = await Promise.all([
    getOfficeSettings(),
    complaintSummary(p),
    complaintsByLocality(p, 'VILLAGE'),
    complaintsByLocality(p, 'WARD'),
    complaintsByCategory(p),
    staffPerformance(p),
  ]);
  const n = (v: number) => v.toLocaleString('en-IN');
  const localityRows = (rows: typeof villages) =>
    rows.filter((r) => r.total > 0).map((r) => [r.name, n(r.total), n(r.open), n(r.resolved), n(r.overdue), `${r.resolutionRate}%`]);
  const pdf = await generateSummaryPdf({
    officeName: office.officeName,
    constituencyName: office.constituencyName,
    periodLabel: periodLabel(p),
    generatedBy: user.name,
    generatedAt: new Date(),
    kpis: [
      { label: 'Complaints received', value: n(summary.total) },
      { label: 'Pending', value: n(summary.open) },
      { label: 'Resolved or closed', value: n(summary.resolved) },
      { label: 'Overdue', value: n(summary.overdue) },
      { label: 'Resolution rate', value: `${summary.resolutionRate}%` },
      { label: 'Average time to resolve', value: summary.avgResolutionDays ? `${summary.avgResolutionDays} days` : '—' },
      { label: 'Citizen rating', value: summary.avgRating ? `${summary.avgRating} / 5` : '—' },
      { label: 'Ratings received', value: n(summary.ratingCount) },
    ],
    sections: [
      {
        title: 'By status',
        columns: ['Status', 'Complaints'],
        rows: Object.entries(summary.byStatus).map(([s, c]) => [complaintStatusLabel[s as keyof typeof complaintStatusLabel].en, n(c)]),
      },
      {
        title: 'By category',
        columns: ['Category', 'Total', 'Pending', 'Resolved', 'Overdue', 'Rate'],
        rows: categories.filter((c) => c.total > 0).map((c) => [c.name, n(c.total), n(c.open), n(c.resolved), n(c.overdue), `${c.resolutionRate}%`]),
      },
      { title: 'Village-wise', columns: ['Village', 'Total', 'Pending', 'Resolved', 'Overdue', 'Rate'], rows: localityRows(villages) },
      { title: 'Ward-wise', columns: ['Ward', 'Total', 'Pending', 'Resolved', 'Overdue', 'Rate'], rows: localityRows(wards) },
      {
        title: 'Officer workload',
        columns: ['Officer', 'Open', 'Resolved', 'Overdue', 'Avg days'],
        rows: staff.map((s) => [s.name, n(s.openAssigned), n(s.resolvedInPeriod), n(s.overdue), s.avgResolutionDays ?? '—']),
      },
    ],
  });
  await audit(req, { action: 'report.exported', entityType: 'Report', summary: `Exported grievance summary PDF (${periodLabel(p)})` });
  sendFile(res, pdf, `grievance-summary-${stamp()}.pdf`, 'application/pdf');
});

reportsRouter.get('/export/applications.xlsx', exportGuard, async (req, res) => {
  const user = currentUser(req);
  const { internshipId } = parse(z.object({ internshipId: uuid.optional() }), req.query);
  const rows = await prisma.internshipApplication.findMany({
    where: internshipId ? { internshipId } : {},
    include: {
      internship: { select: { code: true, title: true } },
      student: { select: { name: true, phone: true, studentProfile: true } },
      placement: true,
      certificate: { select: { certificateNo: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  const buffer = await buildWorkbook({
    title: 'Internship applications',
    generatedBy: user.name,
    filters: internshipId ? { Internship: rows[0]?.internship.title ?? internshipId } : {},
    sheets: [
      {
        name: 'Applications',
        columns: [
          { header: 'Reference', key: 'ref', width: 16 },
          { header: 'Applied on', key: 'createdAt', width: 14, numFmt: 'dd-mmm-yyyy' },
          { header: 'Internship', key: 'internship', width: 34 },
          { header: 'Student', key: 'student', width: 24 },
          { header: 'Institution', key: 'institution', width: 30 },
          { header: 'Course', key: 'course', width: 20 },
          { header: 'Year', key: 'year', width: 8 },
          { header: 'Email', key: 'email', width: 26 },
          { header: 'Status', key: 'status', width: 14 },
          { header: 'Placement', key: 'placement', width: 14 },
          { header: 'Joining date', key: 'joining', width: 14, numFmt: 'dd-mmm-yyyy' },
          { header: 'Certificate', key: 'certificate', width: 16 },
        ],
        rows: rows.map((a) => ({
          ref: a.referenceNo,
          createdAt: a.createdAt,
          internship: `${a.internship.code} · ${a.internship.title}`,
          student: a.student.name,
          institution: a.student.studentProfile?.institution ?? '',
          course: a.student.studentProfile?.course ?? '',
          year: a.student.studentProfile?.yearOfStudy ?? '',
          email: a.student.studentProfile?.email ?? '',
          status: a.status.replace('_', ' ').toLowerCase(),
          placement: a.placement?.status.toLowerCase() ?? '',
          joining: a.placement?.joiningDate ?? null,
          certificate: a.certificate?.certificateNo ?? '',
        })),
      },
    ],
  });
  await audit(req, { action: 'report.exported', entityType: 'Report', summary: `Exported ${rows.length} internship applications` });
  sendFile(res, buffer, `internship-applications-${stamp()}.xlsx`, XLSX);
});
