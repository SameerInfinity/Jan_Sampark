/** Permission keys, mirroring backend/src/lib/permissions.ts. */
export const P = {
  COMPLAINTS_VIEW: 'complaints.view',
  COMPLAINTS_ASSIGN: 'complaints.assign',
  COMPLAINTS_UPDATE: 'complaints.update',
  CITIZENS_VIEW: 'citizens.view',
  CITIZENS_MANAGE: 'citizens.manage',
  INTERNSHIPS_MANAGE: 'internships.manage',
  APPLICATIONS_REVIEW: 'applications.review',
  CERTIFICATES_ISSUE: 'certificates.issue',
  APPOINTMENTS_MANAGE: 'appointments.manage',
  EVENTS_MANAGE: 'events.manage',
  ANNOUNCEMENTS_CREATE: 'announcements.create',
  ANNOUNCEMENTS_PUBLISH: 'announcements.publish',
  SCHEMES_MANAGE: 'schemes.manage',
  SCHEMES_VERIFY: 'schemes.verify',
  REPORTS_VIEW: 'reports.view',
  REPORTS_EXPORT: 'reports.export',
  AUDIT_VIEW: 'audit.view',
  SETTINGS_MANAGE: 'settings.manage',
} as const;

export type Permission = (typeof P)[keyof typeof P];
