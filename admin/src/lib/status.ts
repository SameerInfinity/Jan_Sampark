import type {
  AnnouncementType,
  ApplicationStatus,
  AppointmentStatus,
  Audience,
  ComplaintStatus,
  ContentStatus,
  EventStatus,
  EventType,
  InternshipStatus,
  PlacementStatus,
  Priority,
  RegistrationStatus,
  SchemeLevel,
  WorkMode,
} from './types';

/**
 * One palette for every workflow. The same colour means the same stage:
 *   new (grey) · waiting on the office (amber) · with an officer (ink blue)
 *   · being worked on (teal) · done (green) · closed (graphite) · turned down (red)
 */
export const TONE = {
  new: 'var(--color-st-new)',
  review: 'var(--color-st-review)',
  assigned: 'var(--color-st-assigned)',
  progress: 'var(--color-st-progress)',
  done: 'var(--color-st-done)',
  closed: 'var(--color-st-closed)',
  rejected: 'var(--color-st-rejected)',
} as const;

export type Tone = keyof typeof TONE;

export interface StatusMeta {
  label: string;
  tone: Tone;
}

export const COMPLAINT_STATUS: Record<ComplaintStatus, StatusMeta> = {
  SUBMITTED: { label: 'Submitted', tone: 'new' },
  UNDER_REVIEW: { label: 'Under review', tone: 'review' },
  ASSIGNED: { label: 'Assigned', tone: 'assigned' },
  IN_PROGRESS: { label: 'In progress', tone: 'progress' },
  RESOLVED: { label: 'Resolved', tone: 'done' },
  CLOSED: { label: 'Closed', tone: 'closed' },
};
export const COMPLAINT_STATUSES = Object.keys(COMPLAINT_STATUS) as ComplaintStatus[];

/** Plain verbs for moving a complaint to a status. */
export function complaintActionLabel(from: ComplaintStatus, to: ComplaintStatus) {
  if (to === 'UNDER_REVIEW') return from === 'CLOSED' ? 'Reopen for review' : from === 'SUBMITTED' ? 'Start review' : 'Send back to review';
  if (to === 'ASSIGNED') return from === 'IN_PROGRESS' ? 'Move back to assigned' : 'Mark assigned';
  if (to === 'IN_PROGRESS') return from === 'RESOLVED' ? 'Reopen' : 'Mark in progress';
  if (to === 'RESOLVED') return 'Mark resolved';
  return 'Close';
}

/** Mirrors the API: these changes need a note the citizen will read. */
export const complaintNeedsNote = (from: ComplaintStatus, to: ComplaintStatus) =>
  to === 'RESOLVED' || (to === 'CLOSED' && from !== 'RESOLVED') || (from === 'RESOLVED' && to === 'IN_PROGRESS');

export const PRIORITY: Record<Priority, { label: string; className: string }> = {
  LOW: { label: 'Low', className: 'text-ink-3' },
  MEDIUM: { label: 'Medium', className: 'text-ink-2' },
  HIGH: { label: 'High', className: 'text-warning-ink' },
  URGENT: { label: 'Urgent', className: 'text-negative-ink font-medium' },
};
export const PRIORITIES = Object.keys(PRIORITY) as Priority[];

export const APPLICATION_STATUS: Record<ApplicationStatus, StatusMeta> = {
  APPLIED: { label: 'Applied', tone: 'new' },
  UNDER_REVIEW: { label: 'Under review', tone: 'review' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'assigned' },
  SELECTED: { label: 'Selected', tone: 'progress' },
  COMPLETED: { label: 'Completed', tone: 'done' },
  REJECTED: { label: 'Rejected', tone: 'rejected' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'closed' },
};
export const APPLICATION_STATUSES = Object.keys(APPLICATION_STATUS) as ApplicationStatus[];

export function applicationActionLabel(from: ApplicationStatus, to: ApplicationStatus) {
  if (to === 'UNDER_REVIEW') return from === 'REJECTED' ? 'Reconsider' : from === 'SHORTLISTED' ? 'Back to review' : 'Start review';
  if (to === 'SHORTLISTED') return 'Shortlist';
  if (to === 'SELECTED') return 'Select';
  if (to === 'REJECTED') return 'Reject';
  return APPLICATION_STATUS[to].label;
}

export const PLACEMENT_STATUS: Record<PlacementStatus, StatusMeta> = {
  OFFERED: { label: 'Offer sent', tone: 'review' },
  CONFIRMED: { label: 'Confirmed by student', tone: 'assigned' },
  ONGOING: { label: 'Ongoing', tone: 'progress' },
  COMPLETED: { label: 'Completed', tone: 'done' },
  DECLINED: { label: 'Declined', tone: 'rejected' },
  CANCELLED: { label: 'Cancelled', tone: 'closed' },
};

export const INTERNSHIP_STATUS: Record<InternshipStatus, StatusMeta> = {
  DRAFT: { label: 'Draft', tone: 'new' },
  OPEN: { label: 'Open', tone: 'done' },
  CLOSED: { label: 'Closed', tone: 'closed' },
  ARCHIVED: { label: 'Archived', tone: 'closed' },
};

export const WORK_MODE: Record<WorkMode, string> = { ONSITE: 'On site', REMOTE: 'Remote', HYBRID: 'Hybrid' };

export const APPOINTMENT_STATUS: Record<AppointmentStatus, StatusMeta> = {
  REQUESTED: { label: 'Requested', tone: 'new' },
  CONFIRMED: { label: 'Confirmed', tone: 'assigned' },
  RESCHEDULED: { label: 'Rescheduled', tone: 'review' },
  COMPLETED: { label: 'Completed', tone: 'done' },
  REJECTED: { label: 'Declined', tone: 'rejected' },
  CANCELLED: { label: 'Cancelled by citizen', tone: 'closed' },
};
export const APPOINTMENT_STATUSES = Object.keys(APPOINTMENT_STATUS) as AppointmentStatus[];

export const CONTENT_STATUS: Record<ContentStatus, StatusMeta> = {
  DRAFT: { label: 'Draft', tone: 'new' },
  PENDING_APPROVAL: { label: 'Awaiting approval', tone: 'review' },
  PUBLISHED: { label: 'Published', tone: 'done' },
  ARCHIVED: { label: 'Archived', tone: 'closed' },
};
export const CONTENT_STATUSES = Object.keys(CONTENT_STATUS) as ContentStatus[];

/** Schemes use the same states, worded around verification. */
export const SCHEME_STATUS: Record<ContentStatus, StatusMeta> = {
  DRAFT: { label: 'Draft', tone: 'new' },
  PENDING_APPROVAL: { label: 'Awaiting verification', tone: 'review' },
  PUBLISHED: { label: 'Verified and published', tone: 'done' },
  ARCHIVED: { label: 'Archived', tone: 'closed' },
};

export const EVENT_STATUS: Record<EventStatus, StatusMeta> = {
  DRAFT: { label: 'Draft', tone: 'new' },
  PUBLISHED: { label: 'Published', tone: 'assigned' },
  COMPLETED: { label: 'Completed', tone: 'done' },
  CANCELLED: { label: 'Cancelled', tone: 'closed' },
};
export const EVENT_STATUSES = Object.keys(EVENT_STATUS) as EventStatus[];

export const REGISTRATION_STATUS: Record<RegistrationStatus, StatusMeta> = {
  REGISTERED: { label: 'Registered', tone: 'assigned' },
  ATTENDED: { label: 'Attended', tone: 'done' },
  CANCELLED: { label: 'Cancelled', tone: 'closed' },
};

export const EVENT_TYPE: Record<EventType, string> = {
  PUBLIC_MEETING: 'Public meeting',
  JANATA_DARBAR: 'Janata Darbar',
  HEALTH_CAMP: 'Health camp',
  WORKSHOP: 'Workshop',
  PROGRAM: 'Programme',
  OTHER: 'Other',
};

export const ANNOUNCEMENT_TYPE: Record<AnnouncementType, string> = {
  GENERAL: 'General',
  MEETING: 'Meeting',
  EVENT: 'Event',
  GRIEVANCE_UPDATE: 'Grievance update',
  INTERNSHIP: 'Internship',
  DEVELOPMENT: 'Development work',
  PUBLIC_SERVICE: 'Public service',
  NOTICE: 'Notice',
};

export const AUDIENCE: Record<Audience, string> = {
  ALL: 'Everyone',
  CITIZENS: 'Citizens',
  STUDENTS: 'Students',
  LOCALITY: 'One village or ward',
};

export const SCHEME_LEVEL: Record<SchemeLevel, string> = { CENTRAL: 'Central', STATE: 'State', LOCAL: 'Local' };
