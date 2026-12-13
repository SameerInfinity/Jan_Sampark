import type { ComplaintStatus, Role } from '../../generated/prisma/enums.js';

/**
 * Complaint lifecycle.
 *
 *   SUBMITTED ─▶ UNDER_REVIEW ─▶ ASSIGNED ─▶ IN_PROGRESS ─▶ RESOLVED ─▶ CLOSED
 *
 * Shortcuts that real offices need are allowed (e.g. resolving a simple query
 * during review, or closing a duplicate straight away). A RESOLVED complaint
 * can be reopened if the citizen reports the problem persists. CLOSED is final
 * except for the MLA / Super Administrator, who may reopen it for review.
 */
export const COMPLAINT_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'ASSIGNED', 'CLOSED'],
  UNDER_REVIEW: ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  ASSIGNED: ['UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['ASSIGNED', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
};

const ADMIN_EXTRA: Partial<Record<ComplaintStatus, ComplaintStatus[]>> = {
  CLOSED: ['UNDER_REVIEW'],
};

export function allowedTransitions(from: ComplaintStatus, role: Role): ComplaintStatus[] {
  const base = COMPLAINT_TRANSITIONS[from];
  return role === 'ADMIN' ? [...base, ...(ADMIN_EXTRA[from] ?? [])] : base;
}

export function canTransition(from: ComplaintStatus, to: ComplaintStatus, role: Role) {
  return allowedTransitions(from, role).includes(to);
}

/** Statuses counted as "pending" in dashboards and reports. */
export const OPEN_STATUSES: ComplaintStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS'];
export const DONE_STATUSES: ComplaintStatus[] = ['RESOLVED', 'CLOSED'];

/** A status change that needs an explanation the citizen will read. */
export const requiresNote = (from: ComplaintStatus, to: ComplaintStatus) =>
  to === 'RESOLVED' || (to === 'CLOSED' && from !== 'RESOLVED') || (from === 'RESOLVED' && to === 'IN_PROGRESS');

/** Days after resolution before a complaint is closed automatically. */
export const AUTO_CLOSE_DAYS = 7;
