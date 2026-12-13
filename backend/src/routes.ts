import { Router } from 'express';
import { authRouter } from './modules/auth/auth.routes.js';
import { meRouter } from './modules/me/me.routes.js';
import { publicRouter } from './modules/public/public.routes.js';
import { filesRouter } from './modules/files/files.routes.js';
import { complaintsRouter } from './modules/complaints/complaints.routes.js';
import { adminComplaintsRouter } from './modules/complaints/admin-complaints.routes.js';
import { internshipsRouter, applicationsRouter, certificatesRouter } from './modules/internships/internships.routes.js';
import { adminInternshipsRouter, adminApplicationsRouter } from './modules/internships/admin-internships.routes.js';
import { schemesRouter, adminSchemesRouter } from './modules/schemes/schemes.routes.js';
import { announcementsRouter, adminAnnouncementsRouter } from './modules/announcements/announcements.routes.js';
import { eventsRouter, adminEventsRouter } from './modules/events/events.routes.js';
import { appointmentsRouter, adminAppointmentsRouter, adminSlotsRouter } from './modules/appointments/appointments.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { dashboardRouter, reportsRouter } from './modules/admin/dashboard.routes.js';
import { adminCitizensRouter, adminStaffRouter, auditRouter } from './modules/admin/people.routes.js';
import { mastersRouter, settingsRouter } from './modules/admin/masters.routes.js';

/** Version 1 of the Jan Sampark API, mounted at /api/v1. */
export const apiRouter = Router();

// Public and mobile-app endpoints
apiRouter.use('/auth', authRouter);
apiRouter.use('/public', publicRouter);
apiRouter.use('/me', meRouter);
apiRouter.use('/files', filesRouter);
apiRouter.use('/complaints', complaintsRouter);
apiRouter.use('/internships', internshipsRouter);
apiRouter.use('/applications', applicationsRouter);
apiRouter.use('/certificates', certificatesRouter);
apiRouter.use('/schemes', schemesRouter);
apiRouter.use('/announcements', announcementsRouter);
apiRouter.use('/events', eventsRouter);
apiRouter.use('/appointments', appointmentsRouter);
apiRouter.use('/notifications', notificationsRouter);

// Office dashboard endpoints
apiRouter.use('/admin/dashboard', dashboardRouter);
apiRouter.use('/admin/reports', reportsRouter);
apiRouter.use('/admin/complaints', adminComplaintsRouter);
apiRouter.use('/admin/internships', adminInternshipsRouter);
apiRouter.use('/admin/applications', adminApplicationsRouter);
apiRouter.use('/admin/schemes', adminSchemesRouter);
apiRouter.use('/admin/announcements', adminAnnouncementsRouter);
apiRouter.use('/admin/events', adminEventsRouter);
apiRouter.use('/admin/appointments', adminAppointmentsRouter);
apiRouter.use('/admin/appointment-slots', adminSlotsRouter);
apiRouter.use('/admin/citizens', adminCitizensRouter);
apiRouter.use('/admin/staff', adminStaffRouter);
apiRouter.use('/admin/audit-logs', auditRouter);
apiRouter.use('/admin/masters', mastersRouter);
apiRouter.use('/admin/settings', settingsRouter);
