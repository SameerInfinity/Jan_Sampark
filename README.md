# Jan Sampark

**MLA Public Connect & Student Internship Management**

*Connecting citizens. Empowering students. Strengthening public service.*

Developed by **NKSKILLEDGE Private Limited**

---

Jan Sampark is a digital platform for a Member of Legislative Assembly's office:

- **Citizens** file grievances from their phone in Marathi, Hindi or English, and track them with a docket number until they are resolved.
- **Students** apply for internships with the MLA office. They are reviewed, placed and receive a certificate that anyone can verify online.
- **The MLA and office staff** work from one dashboard: assign grievances to officers and departments, watch village-wise and ward-wise performance, publish verified scheme information and announcements, run public meetings and appointments, and export reports.

| Part | Folder | Built with |
|---|---|---|
| REST API | [`backend/`](backend/) | Node.js 24, Express 5, TypeScript, PostgreSQL 17, Prisma 7 |
| Office dashboard | [`admin/`](admin/) | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts |
| Citizen and student app | [`mobile/`](mobile/) | Flutter (Android and iOS), Riverpod, go_router, dio |
| Documentation | [`docs/`](docs/) | Architecture, API, database, security and DPDP, deployment |

## What it does

### For citizens (mobile app)

- Sign in with a mobile number and OTP. No password to remember.
- Choose मराठी, हिंदी or English; all app text and notifications follow that choice.
- File a grievance with category, village or ward, description and up to 5 photos. Receive a docket number such as `GRV-2026-000421`.
- Follow each grievance through *Submitted → Under review → Assigned → In progress → Resolved → Closed*, with the office's updates, and rate the resolution.
- Read **verified** government scheme information, announcements and alerts.
- Register for public meetings and request an appointment with the MLA.
- Download personal data or delete the account at any time, as the DPDP Act requires.

### For students

- Build a profile (institution, course, skills, resume).
- Browse internships at the MLA office, apply, and follow the application from *Applied* to *Selected*.
- Accept a placement offer, complete the internship and download a certificate with a public verification code.

### For the MLA office (dashboard)

- **Overview:** complaints received and resolved, open and overdue counts, a 7/30/90-day trend, villages and wards with the most complaints, category breakdown, officer workload.
- **Grievances:** a filterable register. Assign to an officer or department, move through the workflow (notes are required where the citizen needs an explanation), keep internal notes, attach site photos.
- **Internships:** postings, application review, placements and certificates.
- **Outreach:** announcements with push notifications, scheme information with a separate verification step, public events with registrations and attendance.
- **Appointments:** weekly office-hour slots and a request queue.
- **People:** citizen records (every view is audited) and staff accounts with fine-grained permissions.
- **Reports:** village-wise and ward-wise reports, category and staff performance. Excel and PDF exports.
- **Audit log:** who did what and when, for every administrative action.

## Quick start

You need **Node.js 20.19+** (24 recommended) and **Docker Desktop**. Flutter 3.x is only needed for the mobile app.

```bash
# 1. Database
docker compose up -d

# 2. API: http://localhost:4000
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev

# 3. Dashboard: http://localhost:5173   (new terminal)
cd admin
npm install
npm run dev
```

For the mobile app, see [`mobile/README.md`](mobile/README.md).

**Everything in Docker:**

```bash
docker compose --profile full up --build
```

This starts the API on :4000 and the dashboard on :8080, and loads the demo data into an empty database.

## Demo accounts

The seed creates a realistic constituency: *Sahyadri Nagar (AC-215), Pune district*. It has 8 villages and 6 wards, 150 citizens, 33 students, 330 grievances with full histories, internships, schemes, events and appointments.

**Dashboard** (http://localhost:5173)

| Role | Email | Password |
|---|---|---|
| MLA (super administrator) | `mla@jansampark.in` | `JanSampark@2026` |
| Grievance officer | `priya.jadhav@jansampark.in` | `Staff@2026` |
| Field officer, roads (sees only assigned grievances) | `rahul.shinde@jansampark.in` | `Staff@2026` |
| Internship coordinator | `amit.pawar@jansampark.in` | `Staff@2026` |
| Front office (appointments) | `meena.gaikwad@jansampark.in` | `Staff@2026` |
| Communications (announcements) | `vikas.more@jansampark.in` | `Staff@2026` |
| Analyst (reports) | `kavita.bhosale@jansampark.in` | `Staff@2026` |

**Mobile app:** the OTP is shown in the app while the API runs in demo mode.

| Role | Mobile number |
|---|---|
| Citizen: Sunita Waghmare, Pimpalgaon (Marathi) | `98765 43210` |
| Student: Aditya Joshi (has a completed internship and certificate) | `91234 56780` |
| Anyone else | Any new number goes through registration |

> These are demonstration credentials. See [SECURITY.md](docs/SECURITY.md#production-checklist) before any real deployment.

## Quality

- **Tests:** 92 API tests (Vitest + Supertest) run the full HTTP stack against a real PostgreSQL test database. They cover authentication and sessions, the grievance and internship workflows, permissions for every module, file security, exports, and DPDP data rights. Run them with `cd backend && npm test`.
- **Type safety:** TypeScript strict mode across the API and dashboard. Every request is validated with Zod.
- **Continuous integration:** [GitHub Actions](.github/workflows/ci.yml) runs the type checks, tests, lint and builds on every push.
- **Security:** OTP and passwords hashed, rotating refresh tokens with theft detection, role and permission checks on the server, signed expiring file links, magic-byte file checks, rate limits, audit trail. Details: [SECURITY.md](docs/SECURITY.md).

## Documentation

| Document | Contents |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Components, request lifecycle, workflows, notifications, localisation, scaling path |
| [API reference](docs/API.md) | All 131 endpoints with access rules and conventions |
| [Database](docs/DATABASE.md) | ER diagram, tables, workflows, indexes, docket numbers |
| [Security & DPDP](docs/SECURITY.md) | Authentication, authorisation, file security, DPDP Act compliance, go-live checklist |
| [Deployment](docs/DEPLOYMENT.md) | Docker, production settings, SMS and FCM setup, backups |

## Repository layout

```
backend/     API, database schema and migrations, seed data, tests
admin/       office dashboard (React)
mobile/      citizen and student app (Flutter)
docs/        project documentation
docker-compose.yml
```

## Notes

- Scheme information in the demo data is illustrative. In production, each scheme must be checked against the official government source before it is verified and published. The app shows a disclaimer with every scheme.
- The office details (MLA name, constituency, helpline) are placeholders and can be changed in **Settings** on the dashboard.

---

© NKSKILLEDGE Private Limited. All rights reserved.
