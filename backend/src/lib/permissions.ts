/**
 * Fine-grained permissions granted to office staff. The MLA / Super Administrator
 * (role ADMIN) implicitly holds all of them. Staff management itself is reserved
 * for ADMIN and cannot be delegated.
 */
export const PERMISSIONS = {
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

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS = Object.values(PERMISSIONS) as Permission[];

export const isPermission = (value: string): value is Permission =>
  (ALL_PERMISSIONS as string[]).includes(value);

/** Grouped list with labels, served to the dashboard's staff-permission editor. */
export const PERMISSION_GROUPS: { group: string; permissions: { key: Permission; label: string; description: string }[] }[] = [
  {
    group: 'Grievances',
    permissions: [
      { key: PERMISSIONS.COMPLAINTS_VIEW, label: 'View all complaints', description: 'See every complaint, its attachments and history. Without this, staff see only complaints assigned to them' },
      { key: PERMISSIONS.COMPLAINTS_ASSIGN, label: 'Assign complaints', description: 'Assign complaints to staff and departments' },
      { key: PERMISSIONS.COMPLAINTS_UPDATE, label: 'Update complaints', description: 'Change status and priority, add notes' },
    ],
  },
  {
    group: 'Citizens',
    permissions: [
      { key: PERMISSIONS.CITIZENS_VIEW, label: 'View citizen profiles', description: 'See names, phone numbers and addresses' },
      { key: PERMISSIONS.CITIZENS_MANAGE, label: 'Manage citizen accounts', description: 'Deactivate or reactivate accounts' },
    ],
  },
  {
    group: 'Internships',
    permissions: [
      { key: PERMISSIONS.INTERNSHIPS_MANAGE, label: 'Manage opportunities', description: 'Create, open and close internship listings' },
      { key: PERMISSIONS.APPLICATIONS_REVIEW, label: 'Review applications', description: 'Shortlist, select, reject and onboard students' },
      { key: PERMISSIONS.CERTIFICATES_ISSUE, label: 'Issue certificates', description: 'Generate completion certificates' },
    ],
  },
  {
    group: 'Public communication',
    permissions: [
      { key: PERMISSIONS.ANNOUNCEMENTS_CREATE, label: 'Draft announcements', description: 'Write announcements and submit them for approval' },
      { key: PERMISSIONS.ANNOUNCEMENTS_PUBLISH, label: 'Publish announcements', description: 'Approve, publish and send push notifications' },
      { key: PERMISSIONS.SCHEMES_MANAGE, label: 'Edit scheme information', description: 'Create and update scheme entries' },
      { key: PERMISSIONS.SCHEMES_VERIFY, label: 'Verify schemes', description: 'Confirm scheme details and publish them' },
      { key: PERMISSIONS.EVENTS_MANAGE, label: 'Manage events', description: 'Schedule public meetings and see registrations' },
    ],
  },
  {
    group: 'Front office',
    permissions: [
      { key: PERMISSIONS.APPOINTMENTS_MANAGE, label: 'Manage appointments', description: 'Confirm, reschedule and close appointment requests' },
    ],
  },
  {
    group: 'Reports & governance',
    permissions: [
      { key: PERMISSIONS.REPORTS_VIEW, label: 'View reports', description: 'Dashboard statistics and analytics' },
      { key: PERMISSIONS.REPORTS_EXPORT, label: 'Export reports', description: 'Download Excel and PDF reports' },
      { key: PERMISSIONS.AUDIT_VIEW, label: 'View audit log', description: 'See who did what and when' },
      { key: PERMISSIONS.SETTINGS_MANAGE, label: 'Manage settings', description: 'Office details, categories, departments and localities' },
    ],
  },
];

/** Starting points offered when creating a staff account. */
export const STAFF_PRESETS: { key: string; label: string; permissions: Permission[] }[] = [
  {
    key: 'grievance_officer',
    label: 'Grievance officer',
    permissions: [
      PERMISSIONS.COMPLAINTS_VIEW,
      PERMISSIONS.COMPLAINTS_ASSIGN,
      PERMISSIONS.COMPLAINTS_UPDATE,
      PERMISSIONS.CITIZENS_VIEW,
      PERMISSIONS.REPORTS_VIEW,
    ],
  },
  {
    key: 'field_officer',
    label: 'Field officer',
    // Works only on complaints assigned to them (see scope() in admin-complaints.routes.ts).
    permissions: [PERMISSIONS.COMPLAINTS_UPDATE],
  },
  {
    key: 'internship_coordinator',
    label: 'Internship coordinator',
    permissions: [
      PERMISSIONS.INTERNSHIPS_MANAGE,
      PERMISSIONS.APPLICATIONS_REVIEW,
      PERMISSIONS.CERTIFICATES_ISSUE,
      PERMISSIONS.ANNOUNCEMENTS_CREATE,
    ],
  },
  {
    key: 'front_office',
    label: 'Front office',
    permissions: [PERMISSIONS.APPOINTMENTS_MANAGE, PERMISSIONS.EVENTS_MANAGE, PERMISSIONS.CITIZENS_VIEW],
  },
  {
    key: 'communications',
    label: 'Communications officer',
    permissions: [
      PERMISSIONS.ANNOUNCEMENTS_CREATE,
      PERMISSIONS.ANNOUNCEMENTS_PUBLISH,
      PERMISSIONS.SCHEMES_MANAGE,
      PERMISSIONS.SCHEMES_VERIFY,
      PERMISSIONS.EVENTS_MANAGE,
    ],
  },
];
