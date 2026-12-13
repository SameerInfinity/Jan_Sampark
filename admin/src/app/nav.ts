import type { LucideIcon } from 'lucide-react';
import {
  Briefcase,
  CalendarClock,
  CalendarDays,
  ChartColumn,
  Clock,
  GraduationCap,
  Inbox,
  Landmark,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Settings,
  UserCog,
  Users,
} from 'lucide-react';
import { P, type Permission } from '@/lib/permissions';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Any one of these permissions grants access (ADMIN always passes). */
  perms?: Permission[];
  adminOnly?: boolean;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

/** Mirrors the backend's requirePermission() on each router. */
export const ACCESS = {
  grievances: [P.COMPLAINTS_VIEW, P.COMPLAINTS_UPDATE],
  internships: [P.INTERNSHIPS_MANAGE, P.APPLICATIONS_REVIEW],
  applications: [P.APPLICATIONS_REVIEW],
  announcements: [P.ANNOUNCEMENTS_CREATE, P.ANNOUNCEMENTS_PUBLISH],
  schemes: [P.SCHEMES_MANAGE, P.SCHEMES_VERIFY],
  events: [P.EVENTS_MANAGE],
  appointments: [P.APPOINTMENTS_MANAGE],
  citizens: [P.CITIZENS_VIEW],
  reports: [P.REPORTS_VIEW, P.REPORTS_EXPORT],
  audit: [P.AUDIT_VIEW],
  settings: [P.SETTINGS_MANAGE],
} satisfies Record<string, Permission[]>;

export const NAV: NavGroup[] = [
  { label: null, items: [{ to: '/', label: 'Overview', icon: LayoutDashboard }] },
  { label: 'Grievances', items: [{ to: '/grievances', label: 'Complaints', icon: Inbox, perms: ACCESS.grievances }] },
  {
    label: 'Internships',
    items: [
      { to: '/internships', label: 'Opportunities', icon: Briefcase, perms: ACCESS.internships },
      { to: '/applications', label: 'Applications', icon: GraduationCap, perms: ACCESS.applications },
    ],
  },
  {
    label: 'Public outreach',
    items: [
      { to: '/announcements', label: 'Announcements', icon: Megaphone, perms: ACCESS.announcements },
      { to: '/schemes', label: 'Schemes', icon: Landmark, perms: ACCESS.schemes },
      { to: '/events', label: 'Events', icon: CalendarDays, perms: ACCESS.events },
    ],
  },
  {
    label: 'Appointments',
    items: [
      { to: '/appointments', label: 'Requests', icon: CalendarClock, perms: ACCESS.appointments },
      { to: '/appointments/slots', label: 'Office hours', icon: Clock, perms: ACCESS.appointments },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/citizens', label: 'Citizens', icon: Users, perms: ACCESS.citizens },
      { to: '/staff', label: 'Staff', icon: UserCog, adminOnly: true },
    ],
  },
  {
    label: 'Office',
    items: [
      { to: '/reports', label: 'Reports', icon: ChartColumn, perms: ACCESS.reports },
      { to: '/audit', label: 'Audit log', icon: ScrollText, perms: ACCESS.audit },
      { to: '/settings', label: 'Settings', icon: Settings, perms: ACCESS.settings },
    ],
  },
];

/** The nav item a path belongs to: the longest matching prefix. */
export function activeNavPath(pathname: string) {
  let best = '';
  for (const g of NAV)
    for (const i of g.items) {
      const match = i.to === '/' ? pathname === '/' : pathname === i.to || pathname.startsWith(`${i.to}/`);
      if (match && i.to.length > best.length) best = i.to;
    }
  return best;
}
