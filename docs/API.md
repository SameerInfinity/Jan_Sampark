# Jan Sampark API reference

Base URL: `http://localhost:4000/api/v1` in development. In production this is the HTTPS origin of the API.

The source of truth is the code. Routers are mounted in [`backend/src/routes.ts`](../backend/src/routes.ts), and every request body is validated by the Zod schema defined next to its handler in `backend/src/modules/**`. This document covers the conventions and lists every endpoint with who may call it.

## Conventions

### Authentication

| Client | How it signs in | Token |
|---|---|---|
| Mobile app (citizens, students) | Phone number + 6-digit OTP | `Authorization: Bearer <accessToken>` |
| Admin dashboard (MLA, staff) | Email + password | `Authorization: Bearer <accessToken>` |

- The access token is a JWT that expires after **15 minutes**.
- The refresh token is an opaque random string that lasts **30 days**. It is stored server-side only as a SHA-256 hash.
- Each refresh **rotates** the refresh token. Presenting a refresh token that was already used is treated as theft: every token in that session family is revoked. Clients must therefore refresh *single-flight*, so that only one refresh request is in the air at a time.

### Responses

| Situation | Shape |
|---|---|
| Single resource | The resource object |
| List | `{ items: [...], page, pageSize, total }`; some lists add `statusCounts` |
| Error | `{ error: { code, message, details? } }` |
| Validation error | `400`, `code: "VALIDATION_ERROR"`, `details.fields` maps each field to a message |

- Error `code`s are stable and safe to branch on (for example `OTP_INVALID`, `INVALID_TRANSITION`, `NOTE_REQUIRED`, `SLOT_FULL`). Each `message` is a sentence that can be shown to the user.
- Pagination: `?page=1&pageSize=20`. The maximum `pageSize` is 100.
- Dates are ISO 8601 in UTC. Clients display them in **India Standard Time**.

### Language

Localized fields (locality names, category names, status labels, notification text) follow this order:

1. `?lang=en|hi|mr`
2. The signed-in user's saved language
3. The `Accept-Language` header
4. English

### Files

1. Upload with `POST /files` (multipart: `file`, `purpose`). The server checks the real content type from the file's bytes, not from its name.
2. Attach the returned file `id` to a complaint, application or announcement.
3. Protected files are read through a **signed URL** (`/files/:id/content?token=…`) that is valid for 10 minutes. `GET /files/:id` returns a fresh one after checking access.

| Purpose | Allowed types | Who can read it |
|---|---|---|
| `COMPLAINT_ATTACHMENT` | JPEG, PNG, WebP, PDF | The citizen who filed it (public attachments), staff who can see the complaint |
| `RESUME` | PDF | The student, and staff with `applications.review` |
| `CERTIFICATE` | PDF (generated) | The student, and staff with `certificates.issue` / `applications.review` |
| `PUBLIC_ASSET` | JPEG, PNG, WebP, PDF | Anyone, via `/public/files/:id` |

### Rate limits

- 300 requests per minute per IP across `/api`.
- Sign-in endpoints allow 30 requests per 15 minutes per IP.
- OTP: one code every 60 seconds and at most 5 per hour for each number; each code allows 5 attempts.

### Access legend

| Mark | Meaning |
|---|---|
| Public | No token needed |
| Any user | Any signed-in account |
| Citizen | A citizen or student account (the "public user" roles) |
| Student | Student accounts only |
| Staff + `perm` | Office account holding that permission. The MLA (ADMIN role) holds every permission |
| MLA | ADMIN role only |

Permissions are listed in [`backend/src/lib/permissions.ts`](../backend/src/lib/permissions.ts).

---

## Auth — `/auth`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/otp/request` | Public | Send an OTP to `{ phone }`. Returns `devCode` while `OTP_DEV_MODE=true` |
| POST | `/otp/verify` | Public | Verify `{ phone, code }`. Returns `{status:'AUTHENTICATED', accessToken, refreshToken, user}` or `{status:'REGISTRATION_REQUIRED', registrationToken}` |
| POST | `/register` | Registration token | Create a citizen or student account; `consent: true` is required |
| POST | `/staff/login` | Public | Email + password sign-in for the office. Five failures lock the account for 15 minutes |
| POST | `/refresh` | Refresh token | Rotate the session |
| POST | `/logout` | Refresh token | Revoke this session |
| GET | `/me` | Any user | The signed-in user, with profile and permissions |
| POST | `/change-password` | Staff | Change the password; signs out other sessions |

## Public information — `/public`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/config` | Public | Office details, languages, consent version, scheme disclaimer, platform credit |
| GET | `/constituencies` | Public | Constituencies |
| GET | `/localities` | Public | Villages and wards (`?type=VILLAGE\|WARD`, `?constituencyId=`) |
| GET | `/complaint-categories` | Public | Active grievance categories with icon and SLA |
| GET | `/files/:id` | Public | Public assets such as announcement images |
| GET | `/certificates/verify/:code` | Public | Check an internship certificate: `VALID`, `REVOKED` or 404 |

## The signed-in user — `/me`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/` | Any user | Profile |
| PATCH | `/` | Any user | Update name, language and citizen profile |
| PUT | `/student-profile` | Citizen | Create or update the student profile (turns the account into a student) |
| PUT | `/student-profile/resume` | Student | Set the default resume file |
| GET | `/summary` | Citizen | Counts shown on the app home screen |
| POST | `/device-tokens` | Any user | Register an FCM token |
| DELETE | `/device-tokens` | Any user | Remove an FCM token |
| GET | `/export` | Citizen | **DPDP right to access**: all personal data as JSON |
| DELETE | `/` | Citizen | **DPDP right to erasure**: body `{ confirm: "DELETE" }`. Anonymises the account and keeps public records |

## Grievances (citizen) — `/complaints`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/` | Citizen | File a complaint (up to 5 attachments, 10 per day). Returns a tracking number such as `GRV-2026-000421` |
| GET | `/` | Citizen | Own complaints, `?status=open\|resolved\|all` |
| GET | `/:idOrTrackingId` | Citizen | Detail with the public timeline only |
| POST | `/:id/feedback` | Citizen | Rate a resolved complaint 1–5. This closes it |

## Grievances (office) — `/admin/complaints`

Every route needs `complaints.view` or `complaints.update`. Staff without `complaints.view` see **only complaints assigned to them**.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/` | Staff + view/update | Filter by status, category, locality, priority, assignee (`me`, `unassigned`), overdue, date range and text. Returns `statusCounts` |
| GET | `/:id` | Staff + view/update | Full detail with internal notes, `allowedTransitions` and `permissions` |
| POST | `/:id/assign` | Staff + `complaints.assign` | `{ assigneeId?, departmentId? }`. Moves the complaint to *Assigned* |
| POST | `/:id/status` | Staff + `complaints.update` | `{ status, note?, notePublic }`. Must follow the workflow; a note is required for resolve, close and reopen |
| POST | `/:id/notes` | Staff + `complaints.update` | Internal or public note |
| PATCH | `/:id` | Staff + `complaints.update` | Priority, category, department |
| POST | `/:id/attachments` | Staff + `complaints.update` | Attach files, for example site photos |
| GET | `/meta/assignees` | Staff + `complaints.assign` | Officers who can take complaints, with their open load |

## Internships (student) — `/internships`, `/applications`, `/certificates`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/internships` | Public | Open postings (`?q=`, `?mode=`) |
| GET | `/internships/:id` | Public | Posting detail; includes the student's own application when signed in |
| POST | `/internships/:id/apply` | Student | `{ coverLetter?, resumeFileId? }`. Returns `APP-2026-00012` |
| GET | `/applications` | Student | Own applications |
| GET | `/applications/:id` | Student | Detail with the public timeline and placement |
| POST | `/applications/:id/withdraw` | Student | Withdraw while Applied, Under review or Shortlisted |
| POST | `/applications/:id/placement/respond` | Student | `{ accept, note? }` for a placement offer |
| GET | `/certificates` | Student | Issued certificates with download links |

## Internships (office) — `/admin/internships`, `/admin/applications`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/internships` | Staff + `internships.manage` or `applications.review` | Postings with application counts |
| GET | `/admin/internships/:id` | same | Posting detail |
| POST | `/admin/internships` | Staff + `internships.manage` | Create a posting |
| PUT | `/admin/internships/:id` | Staff + `internships.manage` | Update a posting |
| GET | `/admin/applications` | Staff + `applications.review` | Filterable list with `statusCounts` |
| GET | `/admin/applications/:id` | same | Detail with resume link, reviewer notes and timeline |
| POST | `/admin/applications/:id/status` | same | `{ status, message?, reviewerNote? }`. Must follow the workflow and respects the number of openings |
| PATCH | `/admin/applications/:id/note` | same | Reviewer note |
| POST | `/admin/applications/:id/placement` | same | Offer a placement: joining date, mentor, location |
| POST | `/admin/applications/:id/placement/start` | same | Mark a confirmed placement as started |
| POST | `/admin/applications/:id/complete` | same | Complete the internship with a performance note |
| POST | `/admin/applications/:id/certificate` | Staff + `certificates.issue` | Generate the PDF certificate (`CERT-2026-00001`) with a verification code |
| POST | `/admin/applications/:id/certificate/revoke` | Staff + `certificates.issue` | Revoke with a reason |

## Schemes — `/schemes`, `/admin/schemes`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/schemes` | Public | Published schemes (`?q=`, `?category=`, `?level=`), the category list and the disclaimer |
| GET | `/schemes/:idOrSlug` | Public | Detail |
| GET | `/admin/schemes` | Staff + `schemes.manage` or `schemes.verify` | All schemes and their status |
| GET | `/admin/schemes/:id` | same | Detail with who verified it and when |
| POST | `/admin/schemes` | Staff + `schemes.manage` | Create a draft |
| PUT | `/admin/schemes/:id` | Staff + `schemes.manage` | Edit. A published scheme edited by a non-verifier goes back to *Pending approval* |
| POST | `/admin/schemes/:id/submit` | Staff + `schemes.manage` | Submit for verification |
| POST | `/admin/schemes/:id/verify` | Staff + `schemes.verify` | Verify and publish |
| POST | `/admin/schemes/:id/return` | Staff + `schemes.verify` | Return to draft with a reason |
| POST | `/admin/schemes/:id/archive` | same as list | Archive |

## Announcements — `/announcements`, `/admin/announcements`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/announcements` | Public | Published feed, filtered to the user's audience and locality |
| GET | `/announcements/:id` | Public | Detail |
| GET | `/admin/announcements` | Staff + `announcements.create` or `announcements.publish` | All announcements |
| GET | `/admin/announcements/:id` | same | Detail |
| POST | `/admin/announcements` | same | Create a draft (type, audience, optional locality and image) |
| PUT | `/admin/announcements/:id` | same | Edit |
| POST | `/admin/announcements/:id/submit` | same | Submit for approval |
| POST | `/admin/announcements/:id/publish` | Staff + `announcements.publish` | Publish, send a push notification to the audience topic and write in-app notifications |
| POST | `/admin/announcements/:id/archive` | same as list | Archive |

## Events and public meetings — `/events`, `/admin/events`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/events` | Public | `?when=upcoming\|past` |
| GET | `/events/registrations/mine` | Citizen | Own registrations |
| GET | `/events/:id` | Public | Detail, seats left, own registration |
| POST | `/events/:id/register` | Citizen | Register `{ attendees }`. Capacity is enforced under a row lock |
| DELETE | `/events/:id/register` | Citizen | Cancel the registration |
| GET | `/admin/events` | Staff + `events.manage` | List |
| GET | `/admin/events/:id` | same | Detail with registrations |
| POST | `/admin/events` | same | Create |
| PUT | `/admin/events/:id` | same | Update |
| POST | `/admin/events/:id/publish` | same | Publish |
| POST | `/admin/events/:id/cancel` | same | Cancel and notify registrants |
| POST | `/admin/events/:id/complete` | same | Mark as held |
| PATCH | `/admin/events/:id/registrations/:registrationId` | same | Mark attendance |

## Appointments — `/appointments`, `/admin/appointments`, `/admin/appointment-slots`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/appointments/slots` | Citizen | Open office-hour slots with seats left, plus the list of reasons |
| POST | `/appointments` | Citizen | Request `{ reason, purpose, preferredDate, slotId?, peopleCount, relatedComplaintId? }`. At most 3 open requests per citizen |
| GET | `/appointments` | Citizen | Own appointments |
| GET | `/appointments/:id` | Citizen | Detail |
| POST | `/appointments/:id/cancel` | Citizen | Cancel |
| GET | `/admin/appointments` | Staff + `appointments.manage` | Request queue |
| GET | `/admin/appointments/:id` | same | Detail |
| POST | `/admin/appointments/:id/confirm` | same | Confirm a time and place |
| POST | `/admin/appointments/:id/reschedule` | same | Move to a new time; a note to the citizen is required |
| POST | `/admin/appointments/:id/reject` | same | Decline with a note |
| POST | `/admin/appointments/:id/complete` | same | Mark as met |
| GET | `/admin/appointment-slots` | same | Slots with bookings |
| POST | `/admin/appointment-slots/bulk` | same | Weekly pattern in IST, for example Mon/Wed/Fri 10:00–13:00 in 30-minute blocks |
| PATCH | `/admin/appointment-slots/:id` | same | Change capacity or location, or deactivate |
| DELETE | `/admin/appointment-slots/:id` | same | Delete an unbooked slot |

## Notifications — `/notifications`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/` | Any user | In-app notifications with `unreadCount` |
| GET | `/unread-count` | Any user | Badge count |
| POST | `/read-all` | Any user | Mark all as read |
| POST | `/:id/read` | Any user | Mark one as read |

## Files — `/files`

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/` | Any user | Upload (multipart `file`, `purpose`). The type and size are checked against the purpose |
| GET | `/:id` | Any user with access | Metadata and a fresh signed URL. Opening resumes and certificates is audited |
| GET | `/:id/content` | Signed token or Bearer | The file bytes; add `?download=1` to download |

## Dashboard and reports — `/admin/dashboard`, `/admin/reports`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/dashboard?days=7\|30\|90` | Staff | Key figures, trend, top localities and categories, the officer's own queue. Each section appears only with the matching permission |
| GET | `/admin/reports/overview` | Staff + `reports.view` | Village-wise and ward-wise breakdown, categories, staff performance |
| GET | `/admin/reports/internships` | same | Internship funnel and placement statistics |
| GET | `/admin/reports/export/complaints.xlsx` | Staff + `reports.export` | Complaint register (Excel) |
| GET | `/admin/reports/export/localities.xlsx` | same | Village and ward report (Excel) |
| GET | `/admin/reports/export/summary.pdf` | same | Summary report for the MLA (PDF) |
| GET | `/admin/reports/export/applications.xlsx` | same | Internship applications (Excel) |

## People and governance — `/admin/citizens`, `/admin/staff`, `/admin/audit-logs`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/citizens` | Staff + `citizens.view` | Search citizens and students |
| GET | `/admin/citizens/export.xlsx` | Staff + `citizens.view` + `reports.export` | Export |
| GET | `/admin/citizens/:id` | Staff + `citizens.view` | Profile and history. Each view is audited |
| POST | `/admin/citizens/:id/status` | Staff + `citizens.manage` | Activate or deactivate |
| GET | `/admin/staff` | MLA | Staff accounts, permission groups and presets |
| POST | `/admin/staff` | MLA | Create; returns a **one-time** temporary password |
| PUT | `/admin/staff/:id` | MLA | Update details and permissions, or deactivate |
| POST | `/admin/staff/:id/reset-password` | MLA | Issue a new temporary password |
| GET | `/admin/audit-logs` | Staff + `audit.view` | Filter by actor, action, entity and date |

## Masters and settings — `/admin/masters`, `/admin/settings`

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/masters/meta` | Staff | Categories, departments, localities, staff, permission groups, presets, workflows and appointment reasons in one call |
| POST, PUT | `/admin/masters/categories[/:id]` | Staff + `settings.manage` | Grievance categories |
| POST, PUT | `/admin/masters/departments[/:id]` | same | Departments |
| POST, PUT | `/admin/masters/localities[/:id]` | same | Villages and wards |
| GET | `/admin/settings/office` | Staff | Office details |
| PUT | `/admin/settings/office` | Staff + `settings.manage` | Update office details, helpline and the auto-close period |

## Service endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | API name, version and platform credit |
| GET | `/health` | `{ status, database }` for load balancers |
