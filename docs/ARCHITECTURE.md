# Architecture

Jan Sampark has three parts:

- one **API** that holds all the business rules
- two clients: a **mobile app** for citizens and students, and a **web dashboard** for the MLA's office

Both clients use the same versioned REST API. Neither client is trusted with any rule that matters.

```mermaid
flowchart LR
    subgraph Public["Citizens and students"]
        M["Mobile app<br/>Flutter · Android / iOS<br/>Marathi · Hindi · English"]
    end
    subgraph Office["MLA office"]
        W["Admin dashboard<br/>React · TypeScript"]
    end
    subgraph Server["Jan Sampark API (Node.js · Express · TypeScript)"]
        R["REST /api/v1<br/>auth · validation · RBAC"]
        S["Domain modules<br/>grievances · internships · schemes<br/>announcements · events · appointments"]
        J["Background jobs<br/>auto-close · purge"]
    end
    DB[("PostgreSQL 17")]
    FS[("File storage<br/>uploads · certificates")]
    FCM["Firebase Cloud Messaging"]
    SMS["SMS gateway (OTP)"]

    M -- HTTPS + JWT --> R
    W -- HTTPS + JWT --> R
    R --> S
    S --> DB
    S --> FS
    S -- push --> FCM
    S -- OTP --> SMS
    J --> DB
    FCM -. notification .-> M
```

## Technology choices

| Layer | Choice | Why |
|---|---|---|
| Mobile app | **Flutter** (Dart), Riverpod, go_router, dio | One codebase for Android and iOS, good Devanagari text rendering, and it runs well on the low-cost Android phones common in rural constituencies |
| Admin dashboard | **React 19 + TypeScript**, Vite, TanStack Query, Tailwind CSS | Typed end to end; server state is cached and refetched automatically, so lists stay current without manual refresh code |
| API | **Node.js 24, Express 5, TypeScript** | One language across the API and dashboard. Express 5 forwards errors from async handlers natively |
| Database | **PostgreSQL 17** with **Prisma 7** | Relational integrity for the workflows; typed queries generated from one schema; versioned migrations |
| Validation | **Zod 4** | One schema gives runtime validation, TypeScript types and field-level error messages |
| Push | **Firebase Cloud Messaging** | Free, reliable delivery to Android and iOS; topic messages for broadcast announcements |
| Documents | **PDFKit** (certificates, reports), **ExcelJS** (exports) | Generated on the server, so every export is consistent and audited |
| Tests | **Vitest + Supertest** | The whole HTTP stack is tested against a real PostgreSQL test database |

## The API

### Layout

```
backend/src/
  config/env.ts            Validated environment; refuses to start with bad config
  lib/                     Cross-cutting helpers
    prisma.ts              Database client (pg driver adapter)
    tokens.ts              JWT access tokens, refresh token rotation
    permissions.ts         Permission strings, groups, staff presets
    validation.ts          Zod helpers: phone numbers, pagination, CSV enums
    references.ts          Docket numbers (GRV-2026-000421)
    messages.ts            en / hi / mr status labels and notification templates
    i18n.ts                Response language resolution
    fileUrls.ts            Signed, expiring file links
  middleware/              authenticate, requirePermission, error handler
  services/                notification, push, sms, storage, pdf, excel, reports, audit, settings
  modules/<area>/          One folder per business area:
    *.routes.ts            HTTP handlers (citizen-facing and admin routers)
    *.workflow.ts          State machines
    *.serializer.ts        What each audience is allowed to see
  routes.ts                Mounts every router under /api/v1
  app.ts                   Express app: security headers, CORS, logging, rate limits
  jobs.ts                  Scheduled jobs
  server.ts                Start-up and graceful shutdown
```

### Life of a request

1. **Helmet** sets the security headers. **CORS** checks the browser origin. **pino-http** assigns a request id and logs the request (credentials redacted). The **rate limiter** counts it.
2. `authenticate` verifies the JWT, then **reloads the user from the database**. A disabled account or a changed permission takes effect immediately.
3. `requireStaff`, `requirePermission(...)` or `requirePublicUser` decide whether the caller may use this route at all.
4. The handler validates input with `parse(schema, req.body)`. A failure throws a `400` with per-field messages.
5. Business rules run inside a database transaction where several writes must succeed together, for example a status change, its timeline event and the audit row.
6. A **serializer** shapes the response for the audience. Citizens never receive internal notes, reviewer notes or other people's contact details.
7. Notifications are sent *after* the transaction commits. Sending never fails the request.
8. Any thrown `AppError`, Zod error, Multer error or Prisma constraint error is turned into the standard `{ error: { code, message } }` response by one error handler.

### Workflows as data, not scattered `if`s

Each status lifecycle is declared once as a transition table:

- grievances: [`complaint.workflow.ts`](../backend/src/modules/complaints/complaint.workflow.ts)
- internship applications: [`application.workflow.ts`](../backend/src/modules/internships/application.workflow.ts)

The API enforces the table. The dashboard receives `allowedTransitions` for each record and offers only those buttons. Unit tests assert the rules ("Completed is reachable only through a placement", "only the MLA can reopen a closed grievance"). See [DATABASE.md](DATABASE.md#workflows-stored-in-the-data) for the diagrams.

### Notifications

`notify({ userIds, type, build(lang) })` in [`notification.service.ts`](../backend/src/services/notification.service.ts):

1. Groups recipients by their saved language (English, Hindi, Marathi).
2. Builds the title and body from the template catalogue in [`messages.ts`](../backend/src/lib/messages.ts), once per language.
3. Writes in-app notification rows.
4. Sends an FCM push to each recipient's devices, and removes tokens FCM reports as invalid.

Broadcast announcements go to FCM **topics** (`all`, `citizens`, `students`, `locality_<id>`) instead of individual devices.

Without Firebase credentials the push step is skipped. In-app notifications still work.

### Files

[`storage.service.ts`](../backend/src/services/storage.service.ts) defines a `StorageDriver` interface. The default `LocalDiskDriver` writes to `STORAGE_DIR`. An S3-compatible driver can be added without touching any route.

Uploads are checked by their magic bytes. They are stored under random keys and read back through 10-minute signed URLs (see [SECURITY.md](SECURITY.md#input-files-and-transport)).

### Background jobs

[`jobs.ts`](../backend/src/jobs.ts) runs in the API process:

| Job | Every | Does |
|---|---|---|
| Auto-close | hour | Closes grievances that have been *Resolved* for longer than the office's setting (default 7 days) without citizen feedback, and records a timeline event |
| Purge | 6 hours | Deletes OTP challenges older than a day and expired refresh tokens |

With more than one API instance, these jobs should move to a single scheduler (a cron container or a queue worker). Both jobs are idempotent, so running them twice is harmless.

### Localisation

Three languages run through the whole stack:

- **Master data** (localities, categories, departments) carries `name`, `nameHi` and `nameMr`.
- **Office content** (schemes, announcements) carries a `translations` block. Missing translations fall back to English.
- **System text** (status labels, notifications) comes from a server-side catalogue, so a Marathi-speaking citizen gets Marathi push notifications even though the officer works in English.
- **The mobile app** ships its own interface strings in all three languages. The dashboard is in English, the office's working language.

## The admin dashboard

A single-page React application. Key ideas:

- **Permission-aware UI:** after sign-in the dashboard reads `user.permissions` and builds navigation, routes and action buttons from it. A field officer sees *My queue*; the MLA sees everything.
- **Server state through TanStack Query:** lists, filters and details are cached by query key. Mutations invalidate exactly the affected queries.
- **Silent token refresh:** the HTTP client refreshes the access token single-flight when it expires, and signs the user out if the refresh token has been revoked.
- **Docket numbers as the signature:** the design treats each record like an entry in the office's inward register. Docket numbers are set in a monospaced face and appear everywhere a record is referenced.

## The mobile app

A Flutter application for Android and iOS.

- **Language first:** the first screen asks for मराठी / हिंदी / English, and the choice is saved on the device and on the server.
- **OTP sign-in** with registration for citizens or students, and consent capture.
- **Feature folders** (`lib/features/<area>`) mirror the API modules: grievances, schemes, announcements, events, appointments, internships, notifications and profile.
- **Secure session storage** (Keychain / Keystore) and an HTTP interceptor that refreshes tokens single-flight.
- **Receipts:** when a grievance is filed, the app shows its tracking number as a receipt the citizen can keep and quote at the office.

## Scaling path

The current design serves one constituency (a few lakh citizens) on a single API instance and one PostgreSQL server. To grow:

1. Run several API instances behind a load balancer; the API keeps no in-memory session state.
2. Move jobs to a single scheduler, and move notification fan-out to a queue (for example BullMQ on Redis).
3. Move files to object storage with a CDN for public assets.
4. Add read replicas for reports. The report queries are already isolated in `reports.service.ts`.
5. For multiple constituencies, scope office users and data by `constituencyId`. The data model already links localities to constituencies.
