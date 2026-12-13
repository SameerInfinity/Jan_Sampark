import type { Internship, InternshipStatus } from '@/lib/types';

export const ALL_INTERNSHIP_STATUSES: InternshipStatus[] = ['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED'];

const DAY = 86_400_000;

/** How the application deadline reads for an opportunity in its current status. */
export function deadlineState(i: Pick<Internship, 'applicationDeadline' | 'status'>): {
  passed: boolean;
  note: string | null;
  tone: 'negative' | 'warning' | 'neutral';
} {
  const ms = new Date(i.applicationDeadline).getTime() - Date.now();
  const passed = ms < 0;
  if (i.status === 'OPEN') {
    if (passed) return { passed, note: 'Deadline passed', tone: 'negative' };
    const days = Math.floor(ms / DAY);
    if (days === 0) return { passed, note: 'Closes today', tone: 'warning' };
    if (days <= 7) return { passed, note: `Closes in ${days} ${days === 1 ? 'day' : 'days'}`, tone: 'warning' };
    return { passed, note: null, tone: 'neutral' };
  }
  if (i.status === 'DRAFT' && passed) return { passed, note: 'Date has passed', tone: 'warning' };
  return { passed, note: null, tone: 'neutral' };
}

/** The full body the API expects on PUT, taken from a loaded opportunity. */
export function internshipBody(i: Internship, status: InternshipStatus = i.status) {
  return {
    title: i.title,
    department: i.department,
    description: i.description,
    responsibilities: i.responsibilities,
    eligibility: i.eligibility,
    skillsRequired: i.skillsRequired,
    location: i.location,
    mode: i.mode,
    durationWeeks: i.durationWeeks,
    stipend: i.stipend,
    openings: i.openings,
    startDate: i.startDate,
    applicationDeadline: i.applicationDeadline,
    status,
  };
}
