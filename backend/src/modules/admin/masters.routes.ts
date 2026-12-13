import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, optionalText } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { PERMISSIONS, PERMISSION_GROUPS, STAFF_PRESETS } from '../../lib/permissions.js';
import { authenticate, currentUser, requirePermission, requireStaff } from '../../middleware/auth.js';
import { audit } from '../../services/audit.service.js';
import { getOfficeSettings, officeSettingsSchema, saveOfficeSettings } from '../../services/settings.service.js';
import { COMPLAINT_TRANSITIONS } from '../complaints/complaint.workflow.js';
import { APPLICATION_TRANSITIONS } from '../internships/application.workflow.js';
import { appointmentReasonLabel } from '../appointments/appointments.routes.js';

/**
 * Master data (categories, departments, villages/wards) and office settings —
 * /api/v1/admin/masters and /api/v1/admin/settings. Any staff member can read
 * them (they power filters and forms); editing needs settings.manage.
 */
export const mastersRouter = Router();
mastersRouter.use(authenticate, requireStaff);
const canEdit = requirePermission(PERMISSIONS.SETTINGS_MANAGE);

/** Everything the dashboard needs to render filters and forms, in one request. */
mastersRouter.get('/meta', async (_req, res) => {
  const [categories, departments, localities, constituencies, staff] = await Promise.all([
    prisma.complaintCategory.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
    prisma.locality.findMany({ orderBy: [{ type: 'asc' }, { name: 'asc' }] }),
    prisma.constituency.findMany({ orderBy: { name: 'asc' } }),
    prisma.user.findMany({
      where: { role: { in: ['STAFF', 'ADMIN'] }, isActive: true, deletedAt: null },
      select: { id: true, name: true, designation: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  res.json({
    categories,
    departments,
    localities,
    constituencies,
    staff,
    permissionGroups: PERMISSION_GROUPS,
    staffPresets: STAFF_PRESETS,
    workflows: { complaint: COMPLAINT_TRANSITIONS, application: APPLICATION_TRANSITIONS },
    appointmentReasons: Object.entries(appointmentReasonLabel).map(([value, l]) => ({ value, label: l.en })),
  });
});

// ── Complaint categories ────────────────────────────────────────────────────

const categoryBody = z.object({
  name: trimmed(2, 80),
  nameHi: optionalText(80),
  nameMr: optionalText(80),
  description: optionalText(300),
  icon: optionalText(40),
  slaDays: z.coerce.number().int().min(1).max(180),
  defaultDepartmentId: uuid.nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

mastersRouter.post('/categories', canEdit, async (req, res) => {
  const body = parse(categoryBody, req.body);
  const category = await prisma.complaintCategory.create({ data: { ...body, slug: `${slug(body.name)}-${Date.now().toString(36).slice(-4)}` } });
  await audit(req, { action: 'category.created', entityType: 'ComplaintCategory', entityId: category.id, summary: `Added category “${category.name}”` });
  res.status(201).json(category);
});

mastersRouter.put('/categories/:id', canEdit, async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(categoryBody, req.body);
  const category = await prisma.complaintCategory.update({ where: { id }, data: body });
  await audit(req, { action: 'category.updated', entityType: 'ComplaintCategory', entityId: id, summary: `Updated category “${category.name}”` });
  res.json(category);
});

// ── Departments ─────────────────────────────────────────────────────────────

const departmentBody = z.object({
  name: trimmed(2, 120),
  nameHi: optionalText(120),
  nameMr: optionalText(120),
  contactName: optionalText(120),
  contactPhone: optionalText(20),
  email: z.email().nullable().optional(),
  isActive: z.boolean().default(true),
});

mastersRouter.post('/departments', canEdit, async (req, res) => {
  const body = parse(departmentBody, req.body);
  const department = await prisma.department.create({ data: body });
  await audit(req, { action: 'department.created', entityType: 'Department', entityId: department.id, summary: `Added department “${department.name}”` });
  res.status(201).json(department);
});

mastersRouter.put('/departments/:id', canEdit, async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(departmentBody, req.body);
  const department = await prisma.department.update({ where: { id }, data: body });
  await audit(req, { action: 'department.updated', entityType: 'Department', entityId: id, summary: `Updated department “${department.name}”` });
  res.json(department);
});

// ── Villages and wards ──────────────────────────────────────────────────────

const localityBody = z.object({
  constituencyId: uuid,
  type: z.enum(['VILLAGE', 'WARD']),
  name: trimmed(2, 100),
  nameHi: optionalText(100),
  nameMr: optionalText(100),
  code: optionalText(20),
  isActive: z.boolean().default(true),
});

mastersRouter.post('/localities', canEdit, async (req, res) => {
  const body = parse(localityBody, req.body);
  if (!(await prisma.constituency.findUnique({ where: { id: body.constituencyId } }))) throw badRequest('Unknown constituency', 'INVALID_CONSTITUENCY');
  const exists = await prisma.locality.findFirst({ where: { constituencyId: body.constituencyId, type: body.type, name: body.name } });
  if (exists) throw conflict(`${body.name} already exists`, 'DUPLICATE');
  const locality = await prisma.locality.create({ data: body });
  await audit(req, { action: 'locality.created', entityType: 'Locality', entityId: locality.id, summary: `Added ${body.type.toLowerCase()} “${body.name}”` });
  res.status(201).json(locality);
});

mastersRouter.put('/localities/:id', canEdit, async (req, res) => {
  const id = parse(uuid, req.params.id);
  const body = parse(localityBody, req.body);
  const existing = await prisma.locality.findUnique({ where: { id } });
  if (!existing) throw notFound('Locality');
  const locality = await prisma.locality.update({ where: { id }, data: body });
  await audit(req, { action: 'locality.updated', entityType: 'Locality', entityId: id, summary: `Updated “${locality.name}”` });
  res.json(locality);
});

// ── Office settings — /api/v1/admin/settings ────────────────────────────────

export const settingsRouter = Router();
settingsRouter.use(authenticate, requireStaff);

settingsRouter.get('/office', async (_req, res) => {
  res.json(await getOfficeSettings());
});

settingsRouter.put('/office', requirePermission(PERMISSIONS.SETTINGS_MANAGE), async (req, res) => {
  const body = parse(officeSettingsSchema, req.body);
  await saveOfficeSettings(body, currentUser(req).id);
  await audit(req, { action: 'settings.updated', entityType: 'AppSetting', entityId: 'office', summary: 'Updated office details' });
  res.json(await getOfficeSettings());
});
