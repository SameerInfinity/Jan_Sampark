import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid, trimmed, optionalText, pagination, csvEnum, isoDate } from '../../lib/validation.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { complaintStatusLabel, departmentPhrase, message } from '../../lib/messages.js';
import { authenticate, currentUser, hasPermission, requirePermission, requireStaff, type AuthUser } from '../../middleware/auth.js';
import { notify } from '../../services/notification.service.js';
import { audit } from '../../services/audit.service.js';
import { adminDetail, adminListItem, complaintDetailInclude, complaintListInclude } from './complaint.serializer.js';
import { allowedTransitions, canTransition, OPEN_STATUSES, requiresNote } from './complaint.workflow.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { ComplaintStatus } from '../../generated/prisma/enums.js';

/** Staff-facing complaint management, mounted at /api/v1/admin/complaints. */
export const adminComplaintsRouter = Router();
adminComplaintsRouter.use(
  authenticate,
  requireStaff,
  requirePermission(PERMISSIONS.COMPLAINTS_VIEW, PERMISSIONS.COMPLAINTS_UPDATE),
);

const STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

/**
 * Data scoping: staff with complaints.view see every complaint. Staff who can
 * only update complaints (field officers) see the ones assigned to them.
 */
const scope = (user: AuthUser): Prisma.ComplaintWhereInput =>
  hasPermission(user, PERMISSIONS.COMPLAINTS_VIEW) ? {} : { assignedToId: user.id };

const listSchema = pagination.extend({
  q: z.string().trim().max(100).optional(),
  status: csvEnum(STATUSES),
  priority: csvEnum(PRIORITIES),
  categoryId: uuid.optional(),
  localityId: uuid.optional(),
  departmentId: uuid.optional(),
  assignedToId: z.union([uuid, z.literal('me'), z.literal('unassigned')]).optional(),
  overdue: z.enum(['true', 'false']).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  sort: z.enum(['newest', 'oldest', 'due', 'priority', 'updated']).default('newest'),
});

export function buildComplaintFilter(user: AuthUser, f: z.infer<typeof listSchema>): Prisma.ComplaintWhereInput {
  const and: Prisma.ComplaintWhereInput[] = [scope(user)];
  if (f.q) {
    and.push({
      OR: [
        { trackingId: { contains: f.q, mode: 'insensitive' } },
        { title: { contains: f.q, mode: 'insensitive' } },
        { citizen: { name: { contains: f.q, mode: 'insensitive' } } },
        ...(hasPermission(user, PERMISSIONS.CITIZENS_VIEW) ? [{ citizen: { phone: { contains: f.q.replace(/\D/g, '') || f.q } } }] : []),
      ],
    });
  }
  if (f.status?.length) and.push({ status: { in: f.status } });
  if (f.priority?.length) and.push({ priority: { in: f.priority } });
  if (f.categoryId) and.push({ categoryId: f.categoryId });
  if (f.localityId) and.push({ localityId: f.localityId });
  if (f.departmentId) and.push({ departmentId: f.departmentId });
  if (f.assignedToId === 'me') and.push({ assignedToId: user.id });
  else if (f.assignedToId === 'unassigned') and.push({ assignedToId: null });
  else if (f.assignedToId) and.push({ assignedToId: f.assignedToId });
  if (f.overdue === 'true') and.push({ status: { in: OPEN_STATUSES }, dueAt: { lt: new Date() } });
  if (f.from) and.push({ createdAt: { gte: f.from } });
  if (f.to) and.push({ createdAt: { lte: new Date(f.to.getTime() + 24 * 60 * 60 * 1000 - 1) } });
  return { AND: and };
}

const ORDER: Record<string, Prisma.ComplaintOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }],
  oldest: [{ createdAt: 'asc' }],
  due: [{ dueAt: 'asc' }],
  priority: [{ priority: 'desc' }, { createdAt: 'asc' }],
  updated: [{ updatedAt: 'desc' }],
};

adminComplaintsRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const filters = parse(listSchema, req.query);
  const where = buildComplaintFilter(user, filters);
  const [items, total, statusCounts] = await Promise.all([
    prisma.complaint.findMany({
      where,
      include: complaintListInclude,
      orderBy: ORDER[filters.sort],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
    }),
    prisma.complaint.count({ where }),
    prisma.complaint.groupBy({ by: ['status'], where: scope(user), _count: { _all: true } }),
  ]);
  res.json({
    items: items.map(adminListItem),
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    statusCounts: Object.fromEntries(STATUSES.map((s) => [s, statusCounts.find((c) => c.status === s)?._count._all ?? 0])),
  });
});

async function loadScoped(user: AuthUser, id: string) {
  const isUuid = uuid.safeParse(id).success;
  const complaint = await prisma.complaint.findFirst({
    where: { AND: [scope(user), isUuid ? { id } : { trackingId: id.toUpperCase() }] },
    include: complaintDetailInclude,
  });
  if (!complaint) throw notFound('Complaint');
  return complaint;
}

function detailResponse(req: Request, complaint: Awaited<ReturnType<typeof loadScoped>>) {
  const user = currentUser(req);
  return {
    ...adminDetail(complaint, { showCitizenContact: hasPermission(user, PERMISSIONS.CITIZENS_VIEW) }),
    allowedTransitions: hasPermission(user, PERMISSIONS.COMPLAINTS_UPDATE) ? allowedTransitions(complaint.status, user.role) : [],
    permissions: {
      canAssign: hasPermission(user, PERMISSIONS.COMPLAINTS_ASSIGN),
      canUpdate: hasPermission(user, PERMISSIONS.COMPLAINTS_UPDATE),
    },
  };
}

adminComplaintsRouter.get('/:id', async (req, res) => {
  const complaint = await loadScoped(currentUser(req), String(req.params.id));
  res.json(detailResponse(req, complaint));
});

// ── Assignment ──────────────────────────────────────────────────────────────

const assignSchema = z
  .object({
    assigneeId: uuid.nullable().optional(),
    departmentId: uuid.nullable().optional(),
    note: optionalText(1000),
  })
  .refine((v) => v.assigneeId !== undefined || v.departmentId !== undefined, {
    message: 'Choose an officer or a department',
  });

adminComplaintsRouter.post('/:id/assign', requirePermission(PERMISSIONS.COMPLAINTS_ASSIGN), async (req, res) => {
  const user = currentUser(req);
  const body = parse(assignSchema, req.body);
  const complaint = await loadScoped(user, String(req.params.id));
  if (complaint.status === 'CLOSED') throw conflict('A closed complaint cannot be reassigned', 'COMPLAINT_CLOSED');

  let assignee: { id: string; name: string; designation: string | null; departmentId: string | null } | null = null;
  if (body.assigneeId) {
    const candidate = await prisma.user.findFirst({
      where: { id: body.assigneeId, isActive: true, role: { in: ['STAFF', 'ADMIN'] } },
      select: { id: true, name: true, designation: true, role: true, permissions: true, departmentId: true },
    });
    const eligible =
      candidate &&
      (candidate.role === 'ADMIN' ||
        candidate.permissions.includes(PERMISSIONS.COMPLAINTS_UPDATE) ||
        candidate.permissions.includes(PERMISSIONS.COMPLAINTS_VIEW));
    if (!candidate || !eligible) throw badRequest('This officer cannot handle complaints', 'INVALID_ASSIGNEE');
    assignee = candidate;
  }

  let departmentId = body.departmentId === undefined ? complaint.departmentId : body.departmentId;
  if (departmentId === null && assignee?.departmentId) departmentId = assignee.departmentId;
  const department = departmentId ? await prisma.department.findUnique({ where: { id: departmentId } }) : null;
  if (departmentId && !department) throw badRequest('Select a valid department', 'INVALID_DEPARTMENT');

  const assigneeId = body.assigneeId === undefined ? complaint.assignedToId : body.assigneeId;
  const assigneeChanged = assigneeId !== complaint.assignedToId;
  // Handing work to a new officer restarts it as Assigned; changing only the department does not
  // pull a complaint that is already being worked on back a step.
  const moveToAssigned =
    !!assigneeId && (assigneeChanged ? ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'] : ['SUBMITTED', 'UNDER_REVIEW']).includes(complaint.status);
  const nextStatus: ComplaintStatus = moveToAssigned ? 'ASSIGNED' : complaint.status;

  const publicMessage = department
    ? `Your complaint has been assigned to ${departmentPhrase(department.name)} for action.`
    : 'Your complaint has been assigned to an officer for action.';

  await prisma.$transaction(async (tx) => {
    await tx.complaint.update({
      where: { id: complaint.id },
      data: { assignedToId: assigneeId, departmentId, status: nextStatus },
    });
    await tx.complaintEvent.create({
      data: {
        complaintId: complaint.id,
        type: 'ASSIGNED',
        fromStatus: complaint.status,
        toStatus: nextStatus !== complaint.status ? nextStatus : null,
        message: publicMessage,
        isPublic: true,
        actorId: user.id,
        metadata: {
          assigneeId,
          assigneeName: assignee?.name ?? null,
          departmentId,
          departmentName: department?.name ?? null,
          note: body.note,
        },
      },
    });
    if (body.note) {
      await tx.complaintEvent.create({
        data: { complaintId: complaint.id, type: 'NOTE', message: body.note, isPublic: false, actorId: user.id },
      });
    }
    await audit(
      req,
      {
        action: 'complaint.assigned',
        entityType: 'Complaint',
        entityId: complaint.id,
        summary: `Assigned ${complaint.trackingId} to ${assignee?.name ?? 'no officer'}${department ? ` (${department.name})` : ''}`,
      },
      tx,
    );
  });

  if (assignee && assigneeChanged && assignee.id !== user.id) {
    await notify({
      userIds: [assignee.id],
      type: 'COMPLAINT_UPDATE',
      build: () => ({
        title: `Complaint ${complaint.trackingId} assigned to you`,
        body: `${complaint.title} · ${complaint.locality.name}`,
      }),
      data: { complaintId: complaint.id, trackingId: complaint.trackingId },
    });
  }
  if (nextStatus !== complaint.status) {
    await notify({
      userIds: [complaint.citizenId],
      type: 'COMPLAINT_UPDATE',
      build: (l) =>
        message('complaintStatus', l, {
          id: complaint.trackingId,
          title: complaint.title,
          status: complaintStatusLabel[nextStatus][l],
        }),
      data: { complaintId: complaint.id, trackingId: complaint.trackingId },
    });
  }

  res.json(detailResponse(req, await loadScoped(user, complaint.id)));
});

// ── Status changes ──────────────────────────────────────────────────────────

const statusSchema = z.object({
  status: z.enum(STATUSES),
  note: optionalText(2000),
  /** When false the note stays internal; the status change itself is always shown to the citizen. */
  notePublic: z.boolean().default(true),
});

adminComplaintsRouter.post('/:id/status', requirePermission(PERMISSIONS.COMPLAINTS_UPDATE), async (req, res) => {
  const user = currentUser(req);
  const body = parse(statusSchema, req.body);
  const complaint = await loadScoped(user, String(req.params.id));
  const from = complaint.status;
  const to = body.status;

  if (from === to) throw conflict(`Complaint is already ${complaintStatusLabel[to].en.toLowerCase()}`, 'NO_CHANGE');
  if (!canTransition(from, to, user.role)) {
    throw conflict(
      `Cannot move a complaint from ${complaintStatusLabel[from].en} to ${complaintStatusLabel[to].en}`,
      'INVALID_TRANSITION',
    );
  }
  if (requiresNote(from, to) && !body.note) {
    throw badRequest('Add a note explaining this change to the citizen', 'NOTE_REQUIRED');
  }
  if (to === 'IN_PROGRESS' && !complaint.assignedToId && !complaint.departmentId) {
    throw conflict('Assign the complaint before marking it in progress', 'NOT_ASSIGNED');
  }

  const now = new Date();
  const data: Prisma.ComplaintUpdateInput = { status: to };
  if (to === 'RESOLVED') {
    data.resolvedAt = now;
    data.resolutionNote = body.note;
  }
  if (to === 'CLOSED') {
    data.closedAt = now;
    if (from !== 'RESOLVED') data.resolutionNote = body.note;
  }
  if (from === 'RESOLVED' && to === 'IN_PROGRESS') {
    data.resolvedAt = null;
    data.resolutionNote = null;
    data.citizenRating = null;
    data.citizenFeedback = null;
    data.feedbackAt = null;
  }
  if (from === 'CLOSED') data.closedAt = null;

  await prisma.$transaction(async (tx) => {
    await tx.complaint.update({ where: { id: complaint.id }, data });
    await tx.complaintEvent.create({
      data: {
        complaintId: complaint.id,
        type: 'STATUS_CHANGED',
        fromStatus: from,
        toStatus: to,
        message: body.notePublic ? body.note : null,
        isPublic: true,
        actorId: user.id,
      },
    });
    if (body.note && !body.notePublic) {
      await tx.complaintEvent.create({
        data: { complaintId: complaint.id, type: 'NOTE', message: body.note, isPublic: false, actorId: user.id },
      });
    }
    await audit(
      req,
      {
        action: 'complaint.status_changed',
        entityType: 'Complaint',
        entityId: complaint.id,
        summary: `${complaint.trackingId}: ${complaintStatusLabel[from].en} → ${complaintStatusLabel[to].en}`,
      },
      tx,
    );
  });

  await notify({
    userIds: [complaint.citizenId],
    type: 'COMPLAINT_UPDATE',
    build: (l) =>
      message('complaintStatus', l, { id: complaint.trackingId, title: complaint.title, status: complaintStatusLabel[to][l] }),
    data: { complaintId: complaint.id, trackingId: complaint.trackingId },
  });

  res.json(detailResponse(req, await loadScoped(user, complaint.id)));
});

// ── Notes, field updates, staff attachments ─────────────────────────────────

const noteSchema = z.object({ message: trimmed(2, 2000), isPublic: z.boolean().default(false) });

adminComplaintsRouter.post('/:id/notes', requirePermission(PERMISSIONS.COMPLAINTS_UPDATE), async (req, res) => {
  const user = currentUser(req);
  const body = parse(noteSchema, req.body);
  const complaint = await loadScoped(user, String(req.params.id));

  await prisma.complaintEvent.create({
    data: { complaintId: complaint.id, type: 'NOTE', message: body.message, isPublic: body.isPublic, actorId: user.id },
  });
  await prisma.complaint.update({ where: { id: complaint.id }, data: { updatedAt: new Date() } });
  await audit(req, {
    action: body.isPublic ? 'complaint.update_sent' : 'complaint.note_added',
    entityType: 'Complaint',
    entityId: complaint.id,
    summary: `${complaint.trackingId}: ${body.isPublic ? 'update sent to the citizen' : 'internal note'} — ${body.message.slice(0, 120)}`,
  });

  if (body.isPublic) {
    await notify({
      userIds: [complaint.citizenId],
      type: 'COMPLAINT_UPDATE',
      build: (l) => ({
        title: { en: 'Update on complaint', hi: 'शिकायत पर अपडेट', mr: 'तक्रारीबाबत अपडेट' }[l] + ` ${complaint.trackingId}`,
        body: body.message.slice(0, 180),
      }),
      data: { complaintId: complaint.id, trackingId: complaint.trackingId },
    });
  }
  res.status(201).json(detailResponse(req, await loadScoped(user, complaint.id)));
});

const patchSchema = z.object({
  priority: z.enum(PRIORITIES).optional(),
  categoryId: uuid.optional(),
});

adminComplaintsRouter.patch('/:id', requirePermission(PERMISSIONS.COMPLAINTS_UPDATE), async (req, res) => {
  const user = currentUser(req);
  const body = parse(patchSchema, req.body);
  const complaint = await loadScoped(user, String(req.params.id));
  const events: Prisma.ComplaintEventCreateManyInput[] = [];
  const data: Prisma.ComplaintUncheckedUpdateInput = {};

  if (body.priority && body.priority !== complaint.priority) {
    data.priority = body.priority;
    events.push({
      complaintId: complaint.id,
      type: 'PRIORITY_CHANGED',
      message: `Priority changed from ${complaint.priority.toLowerCase()} to ${body.priority.toLowerCase()}`,
      isPublic: false,
      actorId: user.id,
    });
  }
  if (body.categoryId && body.categoryId !== complaint.category.id) {
    const category = await prisma.complaintCategory.findUnique({ where: { id: body.categoryId } });
    if (!category) throw badRequest('Select a valid category', 'INVALID_CATEGORY');
    data.categoryId = category.id;
    data.dueAt = new Date(complaint.createdAt.getTime() + category.slaDays * 24 * 60 * 60 * 1000);
    events.push({
      complaintId: complaint.id,
      type: 'CATEGORY_CHANGED',
      message: `Category changed from ${complaint.category.name} to ${category.name}`,
      isPublic: false,
      actorId: user.id,
    });
  }
  if (events.length === 0) throw conflict('Nothing to change', 'NO_CHANGE');

  await prisma.$transaction([
    prisma.complaint.update({ where: { id: complaint.id }, data }),
    prisma.complaintEvent.createMany({ data: events }),
  ]);
  await audit(req, {
    action: 'complaint.updated',
    entityType: 'Complaint',
    entityId: complaint.id,
    summary: `${complaint.trackingId}: ${events.map((e) => e.message).join('; ')}`,
  });
  res.json(detailResponse(req, await loadScoped(user, complaint.id)));
});

const attachSchema = z.object({ fileIds: z.array(uuid).min(1).max(5), isInternal: z.boolean().default(false) });

/** Staff can add photos of completed work (public) or internal documents. */
adminComplaintsRouter.post('/:id/attachments', requirePermission(PERMISSIONS.COMPLAINTS_UPDATE), async (req, res) => {
  const user = currentUser(req);
  const body = parse(attachSchema, req.body);
  const complaint = await loadScoped(user, String(req.params.id));
  const files = await prisma.storedFile.findMany({
    where: { id: { in: body.fileIds }, ownerId: user.id, purpose: 'COMPLAINT_ATTACHMENT', complaintAttachment: null },
  });
  if (files.length !== new Set(body.fileIds).size) throw badRequest('One or more files are invalid', 'INVALID_ATTACHMENTS');

  await prisma.$transaction([
    prisma.complaintAttachment.createMany({
      data: files.map((f) => ({ complaintId: complaint.id, fileId: f.id, isInternal: body.isInternal })),
    }),
    prisma.complaintEvent.create({
      data: {
        complaintId: complaint.id,
        type: 'NOTE',
        message: `${files.length} ${files.length === 1 ? 'file' : 'files'} added by the office`,
        isPublic: !body.isInternal,
        actorId: user.id,
      },
    }),
  ]);
  res.status(201).json(detailResponse(req, await loadScoped(user, complaint.id)));
});

/** Officers a complaint can be assigned to. */
adminComplaintsRouter.get('/meta/assignees', requirePermission(PERMISSIONS.COMPLAINTS_ASSIGN), async (_req, res) => {
  const staff = await prisma.user.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      OR: [
        { role: 'ADMIN' },
        { role: 'STAFF', permissions: { hasSome: [PERMISSIONS.COMPLAINTS_UPDATE, PERMISSIONS.COMPLAINTS_VIEW] } },
      ],
    },
    select: {
      id: true,
      name: true,
      designation: true,
      department: { select: { id: true, name: true } },
      _count: { select: { assignedComplaints: { where: { status: { in: OPEN_STATUSES } } } } },
    },
    orderBy: { name: 'asc' },
  });
  res.json(
    staff.map((s) => ({
      id: s.id,
      name: s.name,
      designation: s.designation,
      department: s.department,
      openAssignments: s._count.assignedComplaints,
    })),
  );
});
