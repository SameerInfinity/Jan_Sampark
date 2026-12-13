import { APPLICATION_STATUS, type Tone } from '@/lib/status';
import type { ApplicationDetail, ApplicationStatus } from '@/lib/types';
import type { TimelineEntry } from '@/components/domain';

/** 2 → "2nd year" */
export function yearOfStudy(n: number | null | undefined) {
  if (!n) return null;
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix} year`;
}

type AppEvent = ApplicationDetail['events'][number];

const STATUS_RANK: Record<ApplicationStatus, number> = {
  APPLIED: 0,
  UNDER_REVIEW: 1,
  SHORTLISTED: 2,
  SELECTED: 3,
  REJECTED: 3,
  WITHDRAWN: 3,
  COMPLETED: 8,
};

/** Placement and certificate events carry no status; place them by what they say. */
const MESSAGE_RANK: [RegExp, number, Tone][] = [
  [/^placement offered/i, 4, 'review'],
  [/declined/i, 5, 'rejected'],
  [/confirmed/i, 5, 'assigned'],
  [/started/i, 6, 'progress'],
  [/^certificate/i, 9, 'done'],
];

const rank = (e: AppEvent) => (e.toStatus ? STATUS_RANK[e.toStatus] : (MESSAGE_RANK.find(([re]) => re.test(e.message ?? ''))?.[1] ?? 7));

/** Oldest first; events written in the same instant follow the workflow order. */
export const orderedEvents = (events: AppEvent[]) =>
  [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || rank(a) - rank(b));

const QUIET_MESSAGES = new Set(['Application submitted', 'Internship completed']);

export function eventEntry(e: AppEvent, studentId: string): TimelineEntry {
  const actor = e.actor ? (e.actor.id === studentId ? `${e.actor.name} (student)` : e.actor.name) : 'System';
  const internal = !e.isPublic;
  if (e.toStatus) {
    const to = APPLICATION_STATUS[e.toStatus];
    const body = e.message && !QUIET_MESSAGES.has(e.message) ? e.message : undefined;
    if (!e.fromStatus && e.toStatus === 'APPLIED') return { id: e.id, tone: 'new', title: 'Application submitted', body, actor, at: e.createdAt, internal };
    if (e.toStatus === 'WITHDRAWN') return { id: e.id, tone: to.tone, title: 'Withdrawn by the student', body, actor, at: e.createdAt, internal };
    return {
      id: e.id,
      tone: to.tone,
      title: (
        <>
          {e.fromStatus ? `${APPLICATION_STATUS[e.fromStatus].label} → ` : ''}
          <span className="font-medium">{to.label}</span>
        </>
      ),
      body,
      actor,
      at: e.createdAt,
      internal,
    };
  }
  const tone = MESSAGE_RANK.find(([re]) => re.test(e.message ?? ''))?.[2];
  return { id: e.id, tone, title: e.message ?? 'Updated', actor, at: e.createdAt, internal };
}
