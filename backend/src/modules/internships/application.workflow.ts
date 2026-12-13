import type { ApplicationStatus } from '../../generated/prisma/enums.js';

/**
 * Internship application lifecycle (decisions made by office staff).
 *
 *   APPLIED ─▶ UNDER_REVIEW ─▶ SHORTLISTED ─▶ SELECTED ─▶ (placement) ─▶ COMPLETED
 *                      └──────────────┴────────────┴─▶ REJECTED
 *
 * A selection is not yet a placement: after SELECTED the office sends a
 * placement offer, the student confirms it, and only a completed placement
 * moves the application to COMPLETED (see the placement endpoints).
 */
export const APPLICATION_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  APPLIED: ['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED'],
  UNDER_REVIEW: ['SHORTLISTED', 'SELECTED', 'REJECTED'],
  SHORTLISTED: ['SELECTED', 'REJECTED', 'UNDER_REVIEW'],
  SELECTED: ['REJECTED'],
  REJECTED: ['UNDER_REVIEW'],
  COMPLETED: [],
  WITHDRAWN: [],
};

export const canMoveApplication = (from: ApplicationStatus, to: ApplicationStatus) =>
  APPLICATION_TRANSITIONS[from].includes(to);

/** Statuses from which the student may withdraw. */
export const WITHDRAWABLE: ApplicationStatus[] = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED'];

export const ACTIVE_APPLICATION_STATUSES: ApplicationStatus[] = ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'SELECTED'];
