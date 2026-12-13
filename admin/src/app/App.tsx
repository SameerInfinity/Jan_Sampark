import { lazy, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router';
import { useAuth } from '@/lib/auth';
import { P, type Permission } from '@/lib/permissions';
import { PageProvider } from '@/lib/page';
import { Skeleton } from '@/components/ui';
import { Shell } from './Shell';
import { ACCESS } from './nav';
import Login from '@/pages/Login';
import { Forbidden, NotFound } from '@/pages/NotFound';

const Dashboard = lazy(() => import('@/pages/Dashboard'));
const ComplaintList = lazy(() => import('@/pages/grievances/ComplaintList'));
const ComplaintDetail = lazy(() => import('@/pages/grievances/ComplaintDetail'));
const InternshipList = lazy(() => import('@/pages/internships/InternshipList'));
const InternshipDetail = lazy(() => import('@/pages/internships/InternshipDetail'));
const InternshipForm = lazy(() => import('@/pages/internships/InternshipForm'));
const ApplicationList = lazy(() => import('@/pages/applications/ApplicationList'));
const ApplicationDetail = lazy(() => import('@/pages/applications/ApplicationDetail'));
const AppointmentList = lazy(() => import('@/pages/appointments/AppointmentList'));
const AppointmentDetail = lazy(() => import('@/pages/appointments/AppointmentDetail'));
const Slots = lazy(() => import('@/pages/appointments/Slots'));
const EventList = lazy(() => import('@/pages/events/EventList'));
const EventDetail = lazy(() => import('@/pages/events/EventDetail'));
const EventForm = lazy(() => import('@/pages/events/EventForm'));
const AnnouncementList = lazy(() => import('@/pages/announcements/AnnouncementList'));
const AnnouncementDetail = lazy(() => import('@/pages/announcements/AnnouncementDetail'));
const AnnouncementForm = lazy(() => import('@/pages/announcements/AnnouncementForm'));
const SchemeList = lazy(() => import('@/pages/schemes/SchemeList'));
const SchemeDetail = lazy(() => import('@/pages/schemes/SchemeDetail'));
const SchemeForm = lazy(() => import('@/pages/schemes/SchemeForm'));
const CitizenList = lazy(() => import('@/pages/citizens/CitizenList'));
const CitizenDetail = lazy(() => import('@/pages/citizens/CitizenDetail'));
const Staff = lazy(() => import('@/pages/staff/Staff'));
const Reports = lazy(() => import('@/pages/reports/Reports'));
const Audit = lazy(() => import('@/pages/audit/Audit'));
const Settings = lazy(() => import('@/pages/settings/Settings'));

/** Renders the page only when the user holds one of the permissions; otherwise a 403. */
function Allow({ perms, admin, children }: { perms?: Permission[]; admin?: boolean; children: ReactNode }) {
  const { can, isAdmin } = useAuth();
  const ok = admin ? isAdmin : !perms || can(...perms);
  return ok ? <>{children}</> : <Forbidden />;
}

function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <BootScreen />;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return (
    <PageProvider>
      <Shell />
    </PageProvider>
  );
}

function PublicOnly() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <BootScreen />;
  if (status === 'authenticated') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from !== '/login' ? from : '/'} replace />;
  }
  return <Outlet />;
}

function BootScreen() {
  return (
    <div className="flex min-h-screen" aria-busy="true" aria-label="Loading">
      <div className="w-[248px] border-r border-line px-5 py-5">
        <Skeleton className="h-5 w-32" />
        <div className="mt-8 flex flex-col gap-3">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton key={i} className="h-4 w-40" />
          ))}
        </div>
      </div>
      <div className="flex-1">
        <div className="h-14 border-b border-line" />
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [{ path: '/login', element: <Login /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      { index: true, element: <Dashboard /> },

      { path: 'grievances', element: <Allow perms={ACCESS.grievances}><ComplaintList /></Allow> },
      { path: 'grievances/:ref', element: <Allow perms={ACCESS.grievances}><ComplaintDetail /></Allow> },

      { path: 'internships', element: <Allow perms={ACCESS.internships}><InternshipList /></Allow> },
      { path: 'internships/new', element: <Allow perms={[P.INTERNSHIPS_MANAGE]}><InternshipForm /></Allow> },
      { path: 'internships/:id', element: <Allow perms={ACCESS.internships}><InternshipDetail /></Allow> },
      { path: 'internships/:id/edit', element: <Allow perms={[P.INTERNSHIPS_MANAGE]}><InternshipForm /></Allow> },

      { path: 'applications', element: <Allow perms={ACCESS.applications}><ApplicationList /></Allow> },
      { path: 'applications/:ref', element: <Allow perms={ACCESS.applications}><ApplicationDetail /></Allow> },

      { path: 'appointments', element: <Allow perms={ACCESS.appointments}><AppointmentList /></Allow> },
      { path: 'appointments/slots', element: <Allow perms={ACCESS.appointments}><Slots /></Allow> },
      { path: 'appointments/:ref', element: <Allow perms={ACCESS.appointments}><AppointmentDetail /></Allow> },

      { path: 'events', element: <Allow perms={ACCESS.events}><EventList /></Allow> },
      { path: 'events/new', element: <Allow perms={ACCESS.events}><EventForm /></Allow> },
      { path: 'events/:id', element: <Allow perms={ACCESS.events}><EventDetail /></Allow> },
      { path: 'events/:id/edit', element: <Allow perms={ACCESS.events}><EventForm /></Allow> },

      { path: 'announcements', element: <Allow perms={ACCESS.announcements}><AnnouncementList /></Allow> },
      { path: 'announcements/new', element: <Allow perms={ACCESS.announcements}><AnnouncementForm /></Allow> },
      { path: 'announcements/:id', element: <Allow perms={ACCESS.announcements}><AnnouncementDetail /></Allow> },
      { path: 'announcements/:id/edit', element: <Allow perms={ACCESS.announcements}><AnnouncementForm /></Allow> },

      { path: 'schemes', element: <Allow perms={ACCESS.schemes}><SchemeList /></Allow> },
      { path: 'schemes/new', element: <Allow perms={[P.SCHEMES_MANAGE]}><SchemeForm /></Allow> },
      { path: 'schemes/:id', element: <Allow perms={ACCESS.schemes}><SchemeDetail /></Allow> },
      { path: 'schemes/:id/edit', element: <Allow perms={[P.SCHEMES_MANAGE]}><SchemeForm /></Allow> },

      { path: 'citizens', element: <Allow perms={ACCESS.citizens}><CitizenList /></Allow> },
      { path: 'citizens/:id', element: <Allow perms={ACCESS.citizens}><CitizenDetail /></Allow> },

      { path: 'staff', element: <Allow admin><Staff /></Allow> },
      { path: 'reports', element: <Allow perms={ACCESS.reports}><Reports /></Allow> },
      { path: 'audit', element: <Allow perms={ACCESS.audit}><Audit /></Allow> },
      { path: 'settings', element: <Allow perms={ACCESS.settings}><Settings /></Allow> },

      { path: 'forbidden', element: <Forbidden /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
