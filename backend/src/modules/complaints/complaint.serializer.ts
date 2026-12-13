import { fileView } from '../../lib/fileUrls.js';
import { localizedName, type Lang } from '../../lib/i18n.js';
import { complaintStatusLabel } from '../../lib/messages.js';
import { OPEN_STATUSES } from './complaint.workflow.js';
import type { Prisma } from '../../generated/prisma/client.js';

const fileSelect = { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true } as const;

export const complaintDetailInclude = {
  category: { select: { id: true, slug: true, name: true, nameHi: true, nameMr: true, icon: true, slaDays: true } },
  locality: { select: { id: true, type: true, name: true, nameHi: true, nameMr: true } },
  department: { select: { id: true, name: true, nameHi: true, nameMr: true } },
  assignedTo: { select: { id: true, name: true, designation: true } },
  citizen: {
    select: {
      id: true,
      name: true,
      phone: true,
      language: true,
      citizenProfile: { select: { address: true, locality: { select: { name: true } } } },
    },
  },
  attachments: { include: { file: { select: fileSelect } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  events: { include: { actor: { select: { id: true, name: true, role: true } } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.ComplaintInclude;

export const complaintListInclude = {
  category: { select: { id: true, slug: true, name: true, nameHi: true, nameMr: true, icon: true } },
  locality: { select: { id: true, type: true, name: true, nameHi: true, nameMr: true } },
  assignedTo: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  citizen: { select: { id: true, name: true } },
  _count: { select: { attachments: true } },
} satisfies Prisma.ComplaintInclude;

type Detail = Prisma.ComplaintGetPayload<{ include: typeof complaintDetailInclude }>;
type ListItem = Prisma.ComplaintGetPayload<{ include: typeof complaintListInclude }>;

const isOverdue = (c: { status: Detail['status']; dueAt: Date | null }) =>
  !!c.dueAt && OPEN_STATUSES.includes(c.status) && c.dueAt < new Date();

function common(c: ListItem | Detail, lang: Lang) {
  return {
    id: c.id,
    trackingId: c.trackingId,
    title: c.title,
    status: c.status,
    statusLabel: complaintStatusLabel[c.status][lang],
    priority: c.priority,
    category: { id: c.category.id, slug: c.category.slug, name: localizedName(c.category, lang), icon: c.category.icon },
    locality: { id: c.locality.id, type: c.locality.type, name: localizedName(c.locality, lang) },
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    dueAt: c.dueAt,
    resolvedAt: c.resolvedAt,
    closedAt: c.closedAt,
    isOverdue: isOverdue(c),
  };
}

/** List row for the citizen's "My complaints" screen. */
export const citizenListItem = (c: ListItem, lang: Lang) => ({
  ...common(c, lang),
  attachmentCount: c._count.attachments,
});

/** Full view for the citizen who filed it: public timeline and public attachments only. */
export function citizenDetail(c: Detail, lang: Lang) {
  return {
    ...common(c, lang),
    description: c.description,
    address: c.address,
    landmark: c.landmark,
    latitude: c.latitude,
    longitude: c.longitude,
    department: c.department ? { id: c.department.id, name: localizedName(c.department, lang) } : null,
    resolutionNote: c.resolutionNote,
    citizenRating: c.citizenRating,
    citizenFeedback: c.citizenFeedback,
    canGiveFeedback: (c.status === 'RESOLVED' || c.status === 'CLOSED') && c.citizenRating === null,
    attachments: c.attachments.filter((a) => !a.isInternal).map((a) => fileView(a.file)),
    timeline: c.events
      .filter((e) => e.isPublic)
      .map((e) => ({
        id: e.id,
        type: e.type,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        toStatusLabel: e.toStatus ? complaintStatusLabel[e.toStatus][lang] : null,
        message: e.message,
        byOffice: e.actor ? e.actor.role === 'STAFF' || e.actor.role === 'ADMIN' : false,
        createdAt: e.createdAt,
      })),
  };
}

/** Row for the dashboard's complaint table. */
export const adminListItem = (c: ListItem) => ({
  ...common(c, 'en'),
  citizen: c.citizen,
  assignedTo: c.assignedTo,
  department: c.department,
  attachmentCount: c._count.attachments,
});

/** Full staff view. Citizen contact details only with the citizens.view permission. */
export function adminDetail(c: Detail, opts: { showCitizenContact: boolean }) {
  return {
    ...common(c, 'en'),
    description: c.description,
    address: c.address,
    landmark: c.landmark,
    latitude: c.latitude,
    longitude: c.longitude,
    department: c.department ? { id: c.department.id, name: c.department.name } : null,
    assignedTo: c.assignedTo,
    resolutionNote: c.resolutionNote,
    citizenRating: c.citizenRating,
    citizenFeedback: c.citizenFeedback,
    feedbackAt: c.feedbackAt,
    category: { ...common(c, 'en').category, slaDays: c.category.slaDays },
    citizen: {
      id: c.citizen.id,
      name: c.citizen.name,
      language: c.citizen.language,
      phone: opts.showCitizenContact ? c.citizen.phone : null,
      address: opts.showCitizenContact ? c.citizen.citizenProfile?.address ?? null : null,
      locality: c.citizen.citizenProfile?.locality.name ?? null,
    },
    attachments: c.attachments.map((a) => ({ ...fileView(a.file), isInternal: a.isInternal })),
    events: c.events.map((e) => ({
      id: e.id,
      type: e.type,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      message: e.message,
      isPublic: e.isPublic,
      metadata: e.metadata,
      actor: e.actor ? { id: e.actor.id, name: e.actor.name, role: e.actor.role } : null,
      createdAt: e.createdAt,
    })),
  };
}
