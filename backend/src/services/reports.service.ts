import { prisma } from '../lib/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { OPEN_STATUSES, DONE_STATUSES } from '../modules/complaints/complaint.workflow.js';
import type { ComplaintStatus, LocalityType } from '../generated/prisma/enums.js';

/**
 * Aggregations shared by the dashboard, the reports screens and the Excel/PDF
 * exports, so every number the office sees is computed the same way.
 */

export interface Period {
  from?: Date;
  to?: Date;
}

const STATUSES: ComplaintStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

export const periodWhere = (p: Period): Prisma.ComplaintWhereInput =>
  p.from || p.to ? { createdAt: { gte: p.from, lte: p.to ? new Date(p.to.getTime() + 86400000 - 1) : undefined } } : {};

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function complaintSummary(p: Period = {}) {
  const where = periodWhere(p);
  const now = new Date();
  const [byStatus, overdue, rating, resolution] = await Promise.all([
    prisma.complaint.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.complaint.count({ where: { ...where, status: { in: OPEN_STATUSES }, dueAt: { lt: now } } }),
    prisma.complaint.aggregate({ where: { ...where, citizenRating: { not: null } }, _avg: { citizenRating: true }, _count: { citizenRating: true } }),
    prisma.$queryRaw<{ avg_hours: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600)::float AS avg_hours
      FROM "Complaint"
      WHERE "resolvedAt" IS NOT NULL
        ${p.from ? Prisma.sql`AND "createdAt" >= ${p.from}` : Prisma.empty}
        ${p.to ? Prisma.sql`AND "createdAt" <= ${new Date(p.to.getTime() + 86400000 - 1)}` : Prisma.empty}`,
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, byStatus.find((b) => b.status === s)?._count._all ?? 0])) as Record<ComplaintStatus, number>;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const open = OPEN_STATUSES.reduce((a, s) => a + counts[s], 0);
  const resolved = DONE_STATUSES.reduce((a, s) => a + counts[s], 0);
  const avgHours = resolution[0]?.avg_hours;
  return {
    total,
    open,
    resolved,
    overdue,
    resolutionRate: total ? round1((resolved / total) * 100) : 0,
    avgResolutionDays: avgHours ? round1(avgHours / 24) : null,
    avgRating: rating._avg.citizenRating ? round1(rating._avg.citizenRating) : null,
    ratingCount: rating._count.citizenRating,
    byStatus: counts,
  };
}

/** Daily submitted vs resolved counts in India Standard Time, including empty days. */
export async function complaintTrend(days: number) {
  const since = new Date(Date.now() - days * 86400000);
  const [submitted, resolved] = await Promise.all([
    prisma.$queryRaw<{ day: string; n: number }[]>`
      SELECT to_char(("createdAt" + interval '330 minutes')::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS n
      FROM "Complaint" WHERE "createdAt" >= ${since} GROUP BY 1`,
    prisma.$queryRaw<{ day: string; n: number }[]>`
      SELECT to_char(("resolvedAt" + interval '330 minutes')::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS n
      FROM "Complaint" WHERE "resolvedAt" >= ${since} GROUP BY 1`,
  ]);
  const s = new Map(submitted.map((r) => [r.day, r.n]));
  const r = new Map(resolved.map((x) => [x.day, x.n]));
  const out: { date: string; submitted: number; resolved: number }[] = [];
  const istNow = new Date(Date.now() + 330 * 60000);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(istNow.getTime() - i * 86400000).toISOString().slice(0, 10);
    out.push({ date: d, submitted: s.get(d) ?? 0, resolved: r.get(d) ?? 0 });
  }
  return out;
}

interface Breakdown {
  id: string;
  name: string;
  total: number;
  open: number;
  resolved: number;
  overdue: number;
  resolutionRate: number;
}

function breakdown(
  groups: { key: string; status: ComplaintStatus; n: number }[],
  overdue: { key: string; n: number }[],
  names: Map<string, { name: string; extra?: Record<string, unknown> }>,
) {
  const map = new Map<string, Breakdown & Record<string, unknown>>();
  for (const [id, meta] of names) {
    map.set(id, { id, name: meta.name, ...(meta.extra ?? {}), total: 0, open: 0, resolved: 0, overdue: 0, resolutionRate: 0 });
  }
  for (const g of groups) {
    const row = map.get(g.key);
    if (!row) continue;
    row.total += g.n;
    if (OPEN_STATUSES.includes(g.status)) row.open += g.n;
    else row.resolved += g.n;
  }
  for (const o of overdue) {
    const row = map.get(o.key);
    if (row) row.overdue = o.n;
  }
  for (const row of map.values()) row.resolutionRate = row.total ? round1((row.resolved / row.total) * 100) : 0;
  return [...map.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export async function complaintsByLocality(p: Period = {}, type?: LocalityType) {
  const where: Prisma.ComplaintWhereInput = { ...periodWhere(p), ...(type ? { locality: { type } } : {}) };
  const [groups, overdue, localities] = await Promise.all([
    prisma.complaint.groupBy({ by: ['localityId', 'status'], where, _count: { _all: true } }),
    prisma.complaint.groupBy({
      by: ['localityId'],
      where: { ...where, status: { in: OPEN_STATUSES }, dueAt: { lt: new Date() } },
      _count: { _all: true },
    }),
    prisma.locality.findMany({ where: type ? { type } : {}, select: { id: true, name: true, type: true, code: true } }),
  ]);
  return breakdown(
    groups.map((g) => ({ key: g.localityId, status: g.status, n: g._count._all })),
    overdue.map((o) => ({ key: o.localityId, n: o._count._all })),
    new Map(localities.map((l) => [l.id, { name: l.name, extra: { type: l.type, code: l.code } }])),
  );
}

export async function complaintsByCategory(p: Period = {}) {
  const where = periodWhere(p);
  const [groups, overdue, categories] = await Promise.all([
    prisma.complaint.groupBy({ by: ['categoryId', 'status'], where, _count: { _all: true } }),
    prisma.complaint.groupBy({
      by: ['categoryId'],
      where: { ...where, status: { in: OPEN_STATUSES }, dueAt: { lt: new Date() } },
      _count: { _all: true },
    }),
    prisma.complaintCategory.findMany({ select: { id: true, name: true, icon: true, slaDays: true } }),
  ]);
  return breakdown(
    groups.map((g) => ({ key: g.categoryId, status: g.status, n: g._count._all })),
    overdue.map((o) => ({ key: o.categoryId, n: o._count._all })),
    new Map(categories.map((c) => [c.id, { name: c.name, extra: { icon: c.icon, slaDays: c.slaDays } }])),
  );
}

export async function staffPerformance(p: Period = {}) {
  const since = p.from ?? new Date(Date.now() - 30 * 86400000);
  const until = p.to ? new Date(p.to.getTime() + 86400000 - 1) : new Date();
  const staff = await prisma.user.findMany({
    where: { role: { in: ['STAFF', 'ADMIN'] }, isActive: true, deletedAt: null },
    select: { id: true, name: true, designation: true, department: { select: { name: true } } },
  });
  const [open, resolved, overdue, avg] = await Promise.all([
    prisma.complaint.groupBy({ by: ['assignedToId'], where: { status: { in: OPEN_STATUSES }, assignedToId: { not: null } }, _count: { _all: true } }),
    prisma.complaint.groupBy({
      by: ['assignedToId'],
      where: { resolvedAt: { gte: since, lte: until }, assignedToId: { not: null } },
      _count: { _all: true },
    }),
    prisma.complaint.groupBy({
      by: ['assignedToId'],
      where: { status: { in: OPEN_STATUSES }, dueAt: { lt: new Date() }, assignedToId: { not: null } },
      _count: { _all: true },
    }),
    prisma.$queryRaw<{ id: string; avg_hours: number }[]>`
      SELECT "assignedToId"::text AS id, AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600)::float AS avg_hours
      FROM "Complaint" WHERE "resolvedAt" BETWEEN ${since} AND ${until} AND "assignedToId" IS NOT NULL GROUP BY 1`,
  ]);
  const pick = (rows: { assignedToId: string | null; _count: { _all: number } }[], id: string) =>
    rows.find((r) => r.assignedToId === id)?._count._all ?? 0;
  return staff
    .map((s) => ({
      id: s.id,
      name: s.name,
      designation: s.designation,
      department: s.department?.name ?? null,
      openAssigned: pick(open, s.id),
      resolvedInPeriod: pick(resolved, s.id),
      overdue: pick(overdue, s.id),
      avgResolutionDays: (() => {
        const h = avg.find((a) => a.id === s.id)?.avg_hours;
        return h ? round1(h / 24) : null;
      })(),
    }))
    .filter((s) => s.openAssigned + s.resolvedInPeriod > 0)
    .sort((a, b) => b.openAssigned - a.openAssigned);
}

export async function internshipStats() {
  const [open, byStatus, placements] = await Promise.all([
    prisma.internship.count({ where: { status: 'OPEN', applicationDeadline: { gte: new Date() } } }),
    prisma.internshipApplication.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.placement.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  const s = (k: string) => byStatus.find((b) => b.status === k)?._count._all ?? 0;
  const pl = (k: string) => placements.find((b) => b.status === k)?._count._all ?? 0;
  return {
    openOpportunities: open,
    totalApplications: byStatus.reduce((a, b) => a + (b.status === 'WITHDRAWN' ? 0 : b._count._all), 0),
    pendingReview: s('APPLIED') + s('UNDER_REVIEW'),
    shortlisted: s('SHORTLISTED'),
    selected: s('SELECTED'),
    completed: s('COMPLETED'),
    rejected: s('REJECTED'),
    placements: { offered: pl('OFFERED'), confirmed: pl('CONFIRMED'), ongoing: pl('ONGOING'), completed: pl('COMPLETED'), declined: pl('DECLINED') },
    byStatus: Object.fromEntries(byStatus.map((b) => [b.status, b._count._all])),
  };
}
