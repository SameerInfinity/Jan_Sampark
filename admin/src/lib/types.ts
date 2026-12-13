/** Response shapes of the Jan Sampark API, as served to the office dashboard. */

export type ISODate = string;

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface WithStatusCounts<S extends string> {
  statusCounts: Partial<Record<S, number>>;
}

export type Role = 'CITIZEN' | 'STUDENT' | 'STAFF' | 'ADMIN';
export type Language = 'EN' | 'HI' | 'MR';
export type LocalityType = 'VILLAGE' | 'WARD';

export interface Ref {
  id: string;
  name: string;
}

// ── Auth ────────────────────────────────────────────────────────────────────

export interface Me {
  id: string;
  role: Role;
  name: string;
  phone: string | null;
  email: string | null;
  language: Language;
  designation: string | null;
  department: Ref | null;
  permissions: string[];
  isActive: boolean;
  lastLoginAt: ISODate | null;
  createdAt: ISODate;
}

export interface LoginResponse {
  status: 'AUTHENTICATED';
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: ISODate;
  user: Me;
}

// ── Masters ─────────────────────────────────────────────────────────────────

export interface Category {
  id: string;
  slug: string;
  name: string;
  nameHi: string | null;
  nameMr: string | null;
  description: string | null;
  icon: string | null;
  slaDays: number;
  defaultDepartmentId: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface Department {
  id: string;
  name: string;
  nameHi: string | null;
  nameMr: string | null;
  contactName: string | null;
  contactPhone: string | null;
  email: string | null;
  isActive: boolean;
}

export interface Locality {
  id: string;
  constituencyId: string;
  type: LocalityType;
  name: string;
  nameHi: string | null;
  nameMr: string | null;
  code: string | null;
  isActive: boolean;
}

export interface Constituency {
  id: string;
  code: string;
  name: string;
  nameHi: string | null;
  nameMr: string | null;
  district: string;
  state: string;
}

export interface PermissionGroup {
  group: string;
  permissions: { key: string; label: string; description: string }[];
}

export interface StaffPreset {
  key: string;
  label: string;
  permissions: string[];
}

export interface Meta {
  categories: Category[];
  departments: Department[];
  localities: Locality[];
  constituencies: Constituency[];
  staff: { id: string; name: string; designation: string | null }[];
  permissionGroups: PermissionGroup[];
  staffPresets: StaffPreset[];
  workflows: { complaint: Record<ComplaintStatus, ComplaintStatus[]>; application: Record<ApplicationStatus, ApplicationStatus[]> };
  appointmentReasons: { value: AppointmentReason; label: string }[];
}

export interface OfficeSettings {
  mlaName: string;
  officeName: string;
  constituencyName: string;
  district: string;
  officeAddress: string;
  helpline: string;
  email: string;
  officeHours: string;
  whatsapp: string;
  website: string;
  autoCloseResolvedDays: number;
}

// ── Files ───────────────────────────────────────────────────────────────────

export interface FileView {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: ISODate;
  /** Server-relative signed URL, valid for 10 minutes. */
  url: string;
  purpose?: string;
}

// ── Complaints ──────────────────────────────────────────────────────────────

export type ComplaintStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface ComplaintListItem {
  id: string;
  trackingId: string;
  title: string;
  status: ComplaintStatus;
  statusLabel: string;
  priority: Priority;
  category: { id: string; slug: string; name: string; icon: string | null };
  locality: { id: string; type: LocalityType; name: string };
  createdAt: ISODate;
  updatedAt: ISODate;
  dueAt: ISODate | null;
  resolvedAt: ISODate | null;
  closedAt: ISODate | null;
  isOverdue: boolean;
  citizen: Ref;
  assignedTo: Ref | null;
  department: Ref | null;
  attachmentCount: number;
}

export type ComplaintEventType = 'CREATED' | 'STATUS_CHANGED' | 'ASSIGNED' | 'NOTE' | 'PRIORITY_CHANGED' | 'CATEGORY_CHANGED' | 'FEEDBACK';

export interface ComplaintEvent {
  id: string;
  type: ComplaintEventType;
  fromStatus: ComplaintStatus | null;
  toStatus: ComplaintStatus | null;
  message: string | null;
  isPublic: boolean;
  metadata: Record<string, unknown> | null;
  actor: { id: string; name: string; role: Role } | null;
  createdAt: ISODate;
}

export interface ComplaintDetail extends Omit<ComplaintListItem, 'citizen' | 'assignedTo' | 'attachmentCount' | 'category'> {
  category: ComplaintListItem['category'] & { slaDays: number };
  description: string;
  address: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  assignedTo: { id: string; name: string; designation: string | null } | null;
  resolutionNote: string | null;
  citizenRating: number | null;
  citizenFeedback: string | null;
  feedbackAt: ISODate | null;
  citizen: {
    id: string;
    name: string;
    language: Language;
    phone: string | null;
    address: string | null;
    locality: string | null;
  };
  attachments: (FileView & { isInternal: boolean })[];
  events: ComplaintEvent[];
  allowedTransitions: ComplaintStatus[];
  permissions: { canAssign: boolean; canUpdate: boolean };
}

export interface Assignee {
  id: string;
  name: string;
  designation: string | null;
  department: Ref | null;
  openAssignments: number;
}

// ── Dashboard & reports ─────────────────────────────────────────────────────

export interface Breakdown {
  id: string;
  name: string;
  total: number;
  open: number;
  resolved: number;
  overdue: number;
  resolutionRate: number;
}

export interface LocalityBreakdown extends Breakdown {
  type: LocalityType;
  code: string | null;
}

export interface CategoryBreakdown extends Breakdown {
  icon: string | null;
  slaDays: number;
}

export interface StaffPerformance {
  id: string;
  name: string;
  designation: string | null;
  department: string | null;
  openAssigned: number;
  resolvedInPeriod: number;
  overdue: number;
  avgResolutionDays: number | null;
}

export interface ComplaintSummary {
  total: number;
  open: number;
  resolved: number;
  overdue: number;
  resolutionRate: number;
  avgResolutionDays: number | null;
  avgRating: number | null;
  ratingCount: number;
  byStatus: Record<ComplaintStatus, number>;
}

export interface InternshipStats {
  openOpportunities: number;
  totalApplications: number;
  pendingReview: number;
  shortlisted: number;
  selected: number;
  completed: number;
  rejected: number;
  placements: { offered: number; confirmed: number; ongoing: number; completed: number; declined: number };
  byStatus: Partial<Record<ApplicationStatus, number>>;
}

export interface Dashboard {
  generatedAt: ISODate;
  days: number;
  complaints:
    | (ComplaintSummary & {
        period: { days: number; submitted: number; submittedPrevious: number; resolved: number; resolvedPrevious: number };
        trend: { date: string; submitted: number; resolved: number }[];
        byLocality: LocalityBreakdown[];
        byCategory: CategoryBreakdown[];
        recent: ComplaintListItem[];
        workload: StaffPerformance[];
      })
    | null;
  internships: InternshipStats | null;
  appointments: {
    requested: number;
    upcoming: { id: string; referenceNo: string; scheduledAt: ISODate; location: string | null; reason: AppointmentReason; citizen: { name: string } }[];
  } | null;
  citizens: { total: number; students: number; joined: number; joinedPrevious: number } | null;
  myQueue: ComplaintListItem[] | null;
}

export interface ReportsOverview {
  period: { from: ISODate | null; to: ISODate | null; label: string };
  summary: ComplaintSummary;
  villages: LocalityBreakdown[];
  wards: LocalityBreakdown[];
  categories: CategoryBreakdown[];
  staff: StaffPerformance[];
}

export interface InternshipReport extends InternshipStats {
  internships: {
    id: string;
    code: string;
    title: string;
    status: InternshipStatus;
    openings: number;
    applicationDeadline: ISODate;
    applications: number;
    selected: number;
    completed: number;
  }[];
}

// ── Internships ─────────────────────────────────────────────────────────────

export type InternshipStatus = 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
export type WorkMode = 'ONSITE' | 'REMOTE' | 'HYBRID';

export interface Internship {
  id: string;
  code: string;
  title: string;
  department: string;
  description: string;
  responsibilities: string[];
  eligibility: string;
  skillsRequired: string[];
  location: string;
  mode: WorkMode;
  durationWeeks: number;
  stipend: number | null;
  openings: number;
  startDate: ISODate | null;
  applicationDeadline: ISODate;
  status: InternshipStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  createdBy: Ref | null;
}

export interface InternshipListItem extends Internship {
  applicationCounts: { total: number; pendingReview: number; shortlisted: number; selected: number };
}

export interface InternshipDetail extends Internship {
  statusCounts: Partial<Record<ApplicationStatus, number>>;
}

export type ApplicationStatus = 'APPLIED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'SELECTED' | 'REJECTED' | 'COMPLETED' | 'WITHDRAWN';
export type PlacementStatus = 'OFFERED' | 'CONFIRMED' | 'DECLINED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED';

export interface ApplicationListItem {
  id: string;
  referenceNo: string;
  status: ApplicationStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  internship: { id: string; code: string; title: string };
  student: { id: string; name: string; institution?: string; course?: string; yearOfStudy?: number; technicalSkills?: string[] };
  placementStatus: PlacementStatus | null;
}

export interface Placement {
  id: string;
  status: PlacementStatus;
  joiningDate: ISODate;
  endDate: ISODate | null;
  mentorName: string | null;
  reportingLocation: string | null;
  offerNote: string | null;
  respondedAt: ISODate | null;
  completedAt: ISODate | null;
}

export interface Certificate {
  id: string;
  certificateNo: string;
  verificationCode: string;
  issuedAt: ISODate;
  revoked: boolean;
  file: FileView | null;
}

export interface ApplicationDetail {
  id: string;
  referenceNo: string;
  status: ApplicationStatus;
  coverLetter: string | null;
  reviewerNote: string | null;
  reviewedBy: Ref | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  internship: Omit<Internship, 'createdBy' | 'updatedAt'>;
  student: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    institution?: string;
    course?: string;
    qualification?: string;
    yearOfStudy?: number;
    graduationYear?: number | null;
    technicalSkills: string[];
    softSkills: string[];
    interests: string[];
    bio?: string | null;
    linkedinUrl?: string | null;
    portfolioUrl?: string | null;
  };
  resume: FileView | null;
  placement: Placement | null;
  certificate: Certificate | null;
  allowedTransitions: ApplicationStatus[];
  events: {
    id: string;
    fromStatus: ApplicationStatus | null;
    toStatus: ApplicationStatus | null;
    message: string | null;
    isPublic: boolean;
    actor: Ref | null;
    createdAt: ISODate;
  }[];
}

// ── Appointments ────────────────────────────────────────────────────────────

export type AppointmentStatus = 'REQUESTED' | 'CONFIRMED' | 'RESCHEDULED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type AppointmentReason = 'GRIEVANCE_FOLLOW_UP' | 'PERSONAL_MEETING' | 'DELEGATION' | 'INVITATION' | 'DOCUMENT_SUPPORT' | 'OTHER';

export interface Slot {
  id: string;
  startsAt: ISODate;
  endsAt: ISODate;
  capacity: number;
  location: string;
  isActive: boolean;
  createdAt: ISODate;
  booked?: number;
}

export interface Appointment {
  id: string;
  referenceNo: string;
  citizenId: string;
  reason: AppointmentReason;
  reasonLabel: string;
  purpose: string;
  preferredDate: ISODate;
  slotId: string | null;
  peopleCount: number;
  relatedComplaintId: string | null;
  status: AppointmentStatus;
  scheduledAt: ISODate | null;
  location: string | null;
  officeNote: string | null;
  internalNote: string | null;
  handledById: string | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  slot: Slot | null;
  relatedComplaint: { id: string; trackingId: string; title: string; status: ComplaintStatus } | null;
  citizen: {
    id: string;
    name: string;
    phone: string | null;
    citizenProfile: { address: string; locality: { id: string; name: string; type: LocalityType } } | null;
  };
  handledBy: Ref | null;
}

// ── Events ──────────────────────────────────────────────────────────────────

export type EventStatus = 'DRAFT' | 'PUBLISHED' | 'CANCELLED' | 'COMPLETED';
export type EventType = 'PUBLIC_MEETING' | 'JANATA_DARBAR' | 'HEALTH_CAMP' | 'WORKSHOP' | 'PROGRAM' | 'OTHER';
export type RegistrationStatus = 'REGISTERED' | 'CANCELLED' | 'ATTENDED';

export interface Translations<K extends string> {
  hi?: Partial<Record<K, string>>;
  mr?: Partial<Record<K, string>>;
}

export interface OfficeEvent {
  id: string;
  title: string;
  description: string;
  translations: Translations<'title' | 'description'> | null;
  type: EventType;
  venue: string;
  localityId: string | null;
  startsAt: ISODate;
  endsAt: ISODate | null;
  capacity: number | null;
  registrationOpen: boolean;
  status: EventStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  locality: { id: string; type: LocalityType; name: string; nameHi: string | null; nameMr: string | null } | null;
  createdBy: Ref | null;
  registeredCount: number;
}

export interface EventDetail extends OfficeEvent {
  registrations: {
    id: string;
    attendees: number;
    status: RegistrationStatus;
    createdAt: ISODate;
    user: { id: string; name: string; phone: string | null; locality: string | null };
  }[];
}

// ── Announcements & schemes ─────────────────────────────────────────────────

export type ContentStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
export type AnnouncementType = 'GENERAL' | 'MEETING' | 'EVENT' | 'GRIEVANCE_UPDATE' | 'INTERNSHIP' | 'DEVELOPMENT' | 'PUBLIC_SERVICE' | 'NOTICE';
export type Audience = 'ALL' | 'CITIZENS' | 'STUDENTS' | 'LOCALITY';

export interface Announcement {
  id: string;
  type: AnnouncementType;
  title: string;
  body: string;
  translations: Translations<'title' | 'body'> | null;
  audience: Audience;
  localityId: string | null;
  imageFileId: string | null;
  isPinned: boolean;
  sendPush: boolean;
  status: ContentStatus;
  publishedAt: ISODate | null;
  expiresAt: ISODate | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  locality: { id: string; name: string; nameHi: string | null; nameMr: string | null } | null;
  createdBy: Ref | null;
  approvedBy: Ref | null;
  /** Server-relative public URL. */
  imageUrl: string | null;
}

export type SchemeLevel = 'CENTRAL' | 'STATE' | 'LOCAL';

export interface Scheme {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  level: SchemeLevel;
  department: string;
  eligibility: string[];
  documentsRequired: string[];
  applicationProcess: string;
  officialUrl: string | null;
  translations: Translations<'title' | 'summary' | 'description' | 'applicationProcess'> | null;
  status: ContentStatus;
  lastVerifiedAt: ISODate | null;
  createdAt: ISODate;
  updatedAt: ISODate;
  createdBy: Ref | null;
  verifiedBy: Ref | null;
}

// ── People ──────────────────────────────────────────────────────────────────

export interface CitizenListItem {
  id: string;
  role: 'CITIZEN' | 'STUDENT';
  name: string;
  phone: string | null;
  language: Language;
  isActive: boolean;
  createdAt: ISODate;
  lastLoginAt: ISODate | null;
  locality: { id: string; name: string; type: LocalityType } | null;
  institution: string | null;
  complaintCount: number;
  applicationCount: number;
}

export interface CitizenDetail {
  id: string;
  role: 'CITIZEN' | 'STUDENT';
  name: string;
  phone: string | null;
  language: Language;
  isActive: boolean;
  createdAt: ISODate;
  lastLoginAt: ISODate | null;
  consentAcceptedAt: ISODate | null;
  citizenProfile: {
    address: string;
    pincode: string | null;
    gender: string | null;
    dateOfBirth: ISODate | null;
    alternatePhone: string | null;
    locality: { id: string; name: string; type: LocalityType };
  } | null;
  studentProfile: {
    email: string;
    institution: string;
    course: string;
    qualification: string;
    yearOfStudy: number;
    graduationYear: number | null;
    technicalSkills: string[];
    softSkills: string[];
    interests: string[];
    bio: string | null;
    linkedinUrl: string | null;
    portfolioUrl: string | null;
    resumeFile: { id: string; originalName: string } | null;
  } | null;
  complaintStats: { total: number; open: number };
  complaints: { id: string; trackingId: string; title: string; status: ComplaintStatus; createdAt: ISODate; category: { name: string } }[];
  appointments: { id: string; referenceNo: string; status: AppointmentStatus; reason: AppointmentReason; preferredDate: ISODate; scheduledAt: ISODate | null }[];
  applications: { id: string; referenceNo: string; status: ApplicationStatus; createdAt: ISODate; internship: { title: string } }[];
  canManage: boolean;
}

export interface StaffMember {
  id: string;
  role: 'STAFF' | 'ADMIN';
  name: string;
  email: string | null;
  phone: string | null;
  designation: string | null;
  permissions: string[];
  isActive: boolean;
  lastLoginAt: ISODate | null;
  lockedUntil: ISODate | null;
  createdAt: ISODate;
  department: Ref | null;
  openAssignments?: number;
}

export interface StaffList {
  items: StaffMember[];
  permissionGroups: PermissionGroup[];
  presets: StaffPreset[];
}

export interface AuditEntry {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: ISODate;
  actor: { id: string; name: string; role: Role } | null;
}

export interface NotificationItem {
  id: string;
  type: 'COMPLAINT_UPDATE' | 'APPLICATION_UPDATE' | 'APPOINTMENT_UPDATE' | 'EVENT_UPDATE' | 'ANNOUNCEMENT' | 'SYSTEM';
  title: string;
  body: string;
  data: Record<string, string> | null;
  readAt: ISODate | null;
  createdAt: ISODate;
}
