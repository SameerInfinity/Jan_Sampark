import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, pagination, indianPhone, isoDate } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { ALL_PERMISSIONS, PERMISSIONS, PERMISSION_GROUPS, STAFF_PRESETS, isPermission } from '../../lib/permissions.js';
import { randomNumericCode, randomReadableCode } from '../../lib/crypto.js';
import { revokeAllSessions } from '../../lib/tokens.js';
import { authenticate, currentUser, hasPermission, requireAdmin, requirePermission, requireStaff } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { buildWorkbook } from '../../services/excel.service.js';
import { istDateStamp } from '../../lib/messages.js';
import { OPEN_STATUSES } from '../complaints/complaint.workflow.js';
import type { Prisma } from '../../generated/prisma/client.js';

// ── Citizens & students — /api/v1/admin/citizens ────────────────────────────

export const adminCitizensRouter = Router();
adminCitizensRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.CITIZENS_VIEW));

const citizenListSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['CITIZEN', 'STUDENT']).optional(),
  localityId: uuid.optional(),
  status: z.enum(['active', 'disabled']).optional(),
});

function citizenWhere(f: z.infer<typeof citizenListSchema>): Prisma.UserWhereInput {
  const digits = f.q?.replace(/\D/g, '');
  return {
    role: f.role ? f.role : { in: ['CITIZEN', 'STUDENT'] },
    deletedAt: null,
    ...(f.status ? { isActive: f.status === 'active' } : {}),
    ...(f.localityId ? { citizenProfile: { localityId: f.localityId } } : {}),
    ...(f.q
      ? {
          OR: [
            { name: { contains: f.q, mode: 'insensitive' } },
            ...(digits && digits.length >= 4 ? [{ phone: { contains: digits } }] : []),
            { studentProfile: { institution: { contains: f.q, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
}

adminCitizensRouter.get('/', async (req, res) => {
  const f = parse(citizenListSchema, req.query);
  const where = citizenWhere(f);
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        role: true,
        name: true,
        phone: true,
        language: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        citizenProfile: { select: { locality: { select: { id: true, name: true, type: true } } } },
        studentProfile: { select: { institution: true, course: true } },
        _count: { select: { complaints: true, applications: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.user.count({ where }),
  ]);
  res.json({
    items: items.map((u) => ({
      id: u.id,
      role: u.role,
      name: u.name,
      phone: u.phone,
      language: u.language,
      isActive: u.isActive,
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
      locality: u.citizenProfile?.locality ?? null,
      institution: u.studentProfile?.institution ?? null,
      complaintCount: u._count.complaints,
      applicationCount: u._count.applications,
    })),
    page: f.page,
    pageSize: f.pageSize,
    total,
  });
});

adminCitizensRouter.get('/export.xlsx', requirePermission(PERMISSIONS.REPORTS_EXPORT), async (req, res) => {
  const f = parse(citizenListSchema, req.query);
  const rows = await prisma.user.findMany({
    where: citizenWhere(f),
    include: { citizenProfile: { include: { locality: true } }, studentProfile: true, _count: { select: { complaints: true } } },
    orderBy: { createdAt: 'desc' },
    take: 50000,
  });
  const buffer = await buildWorkbook({
    title: 'Registered citizens',
    generatedBy: currentUser(req).name,
    sheets: [
      {
        name: 'Citizens',
        columns: [
          { header: 'Name', key: 'name', width: 26 },
          { header: 'Type', key: 'role', width: 10 },
          { header: 'Phone', key: 'phone', width: 16 },
          { header: 'Village / ward', key: 'locality', width: 22 },
          { header: 'Address', key: 'address', width: 40 },
          { header: 'Institution', key: 'institution', width: 28 },
          { header: 'Complaints', key: 'complaints', width: 12 },
          { header: 'Registered on', key: 'createdAt', width: 14, numFmt: 'dd-mmm-yyyy' },
          { header: 'Status', key: 'status', width: 10 },
        ],
        rows: rows.map((u) => ({
          name: u.name,
          role: u.role === 'STUDENT' ? 'Student' : 'Citizen',
          phone: u.phone ? `+${u.phone}` : '',
          locality: u.citizenProfile?.locality.name ?? '',
          address: u.citizenProfile?.address ?? '',
          institution: u.studentProfile?.institution ?? '',
          complaints: u._count.complaints,
          createdAt: u.createdAt,
          status: u.isActive ? 'Active' : 'Disabled',
        })),
      },
    ],
  });
  await audit(req, { action: 'report.exported', entityType: 'Report', summary: `Exported ${rows.length} citizen records` });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="citizens-${istDateStamp()}.xlsx"`);
  res.end(buffer);
});

adminCitizensRouter.get('/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const user = await prisma.user.findFirst({
    where: { id, role: { in: ['CITIZEN', 'STUDENT'] } },
    include: {
      citizenProfile: { include: { locality: { select: { id: true, name: true, type: true } } } },
      studentProfile: { include: { resumeFile: { select: { id: true, originalName: true } } } },
    },
  });
  if (!user) throw notFound('Citizen');
  const [complaints, complaintStats, appointments, applications] = await Promise.all([
    prisma.complaint.findMany({
      where: { citizenId: id },
      select: { id: true, trackingId: true, title: true, status: true, createdAt: true, category: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.complaint.groupBy({ by: ['status'], where: { citizenId: id }, _count: { _all: true } }),
    prisma.appointment.findMany({
      where: { citizenId: id },
      select: { id: true, referenceNo: true, status: true, reason: true, preferredDate: true, scheduledAt: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.internshipApplication.findMany({
      where: { studentId: id },
      select: { id: true, referenceNo: true, status: true, createdAt: true, internship: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  await audit(req, { action: 'citizen.viewed', entityType: 'User', entityId: id, summary: `Viewed profile of ${user.name}` });
  res.json({
    id: user.id,
    role: user.role,
    name: user.name,
    phone: user.phone,
    language: user.language,
    isActive: user.isActive,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    consentAcceptedAt: user.consentAcceptedAt,
    citizenProfile: user.citizenProfile,
    studentProfile: user.studentProfile,
    complaintStats: {
      total: complaintStats.reduce((a, b) => a + b._count._all, 0),
      open: complaintStats.filter((s) => OPEN_STATUSES.includes(s.status)).reduce((a, b) => a + b._count._all, 0),
    },
    complaints,
    appointments,
    applications,
    canManage: hasPermission(req.user, PERMISSIONS.CITIZENS_MANAGE),
  });
});

adminCitizensRouter.post('/:id/status', requirePermission(PERMISSIONS.CITIZENS_MANAGE), async (req, res) => {
  const id = parse(uuid, req.params.id);
  const { isActive, reason } = parse(z.object({ isActive: z.boolean(), reason: trimmed(5, 500) }), req.body);
  const user = await prisma.user.findFirst({ where: { id, role: { in: ['CITIZEN', 'STUDENT'] }, deletedAt: null } });
  if (!user) throw notFound('Citizen');
  await prisma.user.update({ where: { id }, data: { isActive } });
  if (!isActive) await revokeAllSessions(id);
  await audit(req, {
    action: isActive ? 'citizen.enabled' : 'citizen.disabled',
    entityType: 'User',
    entityId: id,
    summary: `${isActive ? 'Re-enabled' : 'Disabled'} ${user.name}: ${reason}`,
  });
  res.json({ id, isActive });
});

// ── Staff accounts — /api/v1/admin/staff (MLA / Super Administrator only) ───

export const adminStaffRouter = Router();
adminStaffRouter.use(authenticate, requireAdmin);

const permissionList = z
  .array(z.string())
  .max(ALL_PERMISSIONS.length)
  .refine((list) => list.every(isPermission), 'Unknown permission')
  .transform((list) => [...new Set(list)]);

const staffBody = z.object({
  name: trimmed(2, 120),
  email: z.email().trim().toLowerCase(),
  phone: indianPhone.optional().nullable(),
  designation: trimmed(2, 100),
  departmentId: uuid.nullable().optional(),
  permissions: permissionList,
});

const staffSelect = {
  id: true,
  role: true,
  name: true,
  email: true,
  phone: true,
  designation: true,
  permissions: true,
  isActive: true,
  lastLoginAt: true,
  lockedUntil: true,
  createdAt: true,
  department: { select: { id: true, name: true } },
  _count: { select: { assignedComplaints: { where: { status: { in: OPEN_STATUSES } } } } },
} satisfies Prisma.UserSelect;

adminStaffRouter.get('/', async (_req, res) => {
  const staff = await prisma.user.findMany({
    where: { role: { in: ['STAFF', 'ADMIN'] }, deletedAt: null },
    select: staffSelect,
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });
  res.json({
    items: staff.map(({ _count, ...s }) => ({
      ...s,
      permissions: s.role === 'ADMIN' ? ALL_PERMISSIONS : s.permissions,
      openAssignments: _count.assignedComplaints,
    })),
    permissionGroups: PERMISSION_GROUPS,
    presets: STAFF_PRESETS,
  });
});

/** A readable one-time password the MLA hands over in person. */
const temporaryPassword = () => `JS-${randomReadableCode(4)}-${randomReadableCode(4)}-${randomNumericCode(3)}`;

adminStaffRouter.post('/', async (req, res) => {
  const body = parse(staffBody, req.body);
  if (await prisma.user.findUnique({ where: { email: body.email } })) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
  if (body.phone && (await prisma.user.findUnique({ where: { phone: body.phone } }))) {
    throw conflict('This phone number is already registered to another account', 'PHONE_TAKEN');
  }
  if (body.departmentId && !(await prisma.department.findUnique({ where: { id: body.departmentId } }))) {
    throw badRequest('Select a valid department', 'INVALID_DEPARTMENT');
  }
  const password = temporaryPassword();
  const staff = await prisma.user.create({
    data: {
      role: 'STAFF',
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      designation: body.designation,
      departmentId: body.departmentId ?? null,
      permissions: body.permissions,
      passwordHash: await bcrypt.hash(password, 12),
    },
    select: staffSelect,
  });
  await audit(req, {
    action: 'staff.created',
    entityType: 'User',
    entityId: staff.id,
    summary: `Created staff account for ${staff.name} (${staff.designation})`,
    metadata: { permissions: body.permissions },
  });
  // The temporary password is returned exactly once and never stored in plain text.
  res.status(201).json({ staff, temporaryPassword: password });
});

adminStaffRouter.put('/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(staffBody.extend({ isActive: z.boolean() }), req.body);
  const existing = await prisma.user.findFirst({ where: { id, role: { in: ['STAFF', 'ADMIN'] } } });
  if (!existing) throw notFound('Staff member');
  if (existing.role === 'ADMIN' && !body.isActive) throw badRequest('The super administrator account cannot be disabled', 'CANNOT_DISABLE_ADMIN');
  if (id === currentUser(req).id && !body.isActive) throw badRequest('You cannot disable your own account', 'CANNOT_DISABLE_SELF');

  const clash = await prisma.user.findFirst({
    where: { id: { not: id }, OR: [{ email: body.email }, ...(body.phone ? [{ phone: body.phone }] : [])] },
  });
  if (clash) throw conflict('Email or phone is already used by another account', 'DUPLICATE');

  const staff = await prisma.user.update({
    where: { id },
    data: {
      name: body.name,
      email: body.email,
      phone: body.phone ?? null,
      designation: body.designation,
      departmentId: body.departmentId ?? null,
      permissions: existing.role === 'ADMIN' ? [] : body.permissions,
      isActive: body.isActive,
    },
    select: staffSelect,
  });
  if (!body.isActive) await revokeAllSessions(id);

  // The MLA account holds every permission by role, so its stored list is always empty.
  const next: string[] = existing.role === 'ADMIN' ? [] : body.permissions;
  const added = next.filter((p) => !existing.permissions.includes(p));
  const removed = existing.permissions.filter((p) => !next.includes(p));
  await audit(req, {
    action: 'staff.updated',
    entityType: 'User',
    entityId: id,
    summary: `Updated ${staff.name}${existing.isActive !== body.isActive ? (body.isActive ? ' (re-enabled)' : ' (disabled)') : ''}`,
    metadata: { added, removed },
  });
  res.json(staff);
});

adminStaffRouter.post('/:id/reset-password', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const staff = await prisma.user.findFirst({ where: { id, role: 'STAFF' } });
  if (!staff) throw notFound('Staff member');
  const password = temporaryPassword();
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(password, 12), failedLoginCount: 0, lockedUntil: null },
  });
  await revokeAllSessions(id);
  await audit(req, { action: 'staff.password_reset', entityType: 'User', entityId: id, summary: `Reset password for ${staff.name}` });
  res.json({ temporaryPassword: password });
});

// ── Audit log — /api/v1/admin/audit-logs ────────────────────────────────────

export const auditRouter = Router();
auditRouter.use(authenticate, requireStaff, requirePermission(PERMISSIONS.AUDIT_VIEW));

auditRouter.get('/', async (req, res) => {
  const f = parse(
    pagination.extend({
      q: z.string().trim().max(100).optional(),
      action: z.string().trim().max(60).optional(),
      entityType: z.string().trim().max(60).optional(),
      entityId: z.string().trim().max(60).optional(),
      actorId: uuid.optional(),
      from: isoDate.optional(),
      to: isoDate.optional(),
    }),
    req.query,
  );
  const where: Prisma.AuditLogWhereInput = {
    ...(f.action ? { action: { startsWith: f.action } } : {}),
    ...(f.entityType ? { entityType: f.entityType } : {}),
    ...(f.entityId ? { entityId: f.entityId } : {}),
    ...(f.actorId ? { actorId: f.actorId } : {}),
    ...(f.from || f.to ? { createdAt: { gte: f.from, lte: f.to ? new Date(f.to.getTime() + 86400000 - 1) : undefined } } : {}),
    ...(f.q ? { summary: { contains: f.q, mode: 'insensitive' } } : {}),
  };
  const [items, total, actions] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (f.page - 1) * f.pageSize,
      take: f.pageSize,
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.groupBy({ by: ['action'], _count: { _all: true }, orderBy: { action: 'asc' } }),
  ]);
  res.json({ items, page: f.page, pageSize: f.pageSize, total, actions: actions.map((a) => a.action) });
});
