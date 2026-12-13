# Jan Sampark API

The REST API behind the Jan Sampark mobile app and admin dashboard.
Node.js 24 · Express 5 · TypeScript · PostgreSQL 17 · Prisma 7.

Developed by **NKSKILLEDGE Private Limited**.

## Run locally

```bash
# from the repository root: start PostgreSQL (also creates the jansampark_test database)
docker compose up -d

cd backend
npm install
npx prisma generate          # writes the typed client to src/generated/prisma
npx prisma migrate deploy    # creates the tables
npm run db:seed              # demo constituency, staff, citizens, 330 grievances …
npm run dev                  # http://localhost:4000
```

No `.env` file is needed for local development: [`src/config/env.ts`](src/config/env.ts) falls back to the docker-compose database and to development secrets. To override anything, copy `.env.example` to `.env`. In production every secret must be set explicitly, and the API refuses to start otherwise.

While `OTP_DEV_MODE=true` (the default outside production), OTP codes are printed in the server log and returned in the API response as `devCode`, so the app can be demonstrated without an SMS gateway.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Start with live reload |
| `npm run build` / `npm start` | Compile to `dist/` and run it |
| `npm run typecheck` | Type-check source, seed and tests |
| `npm test` | Integration and unit tests (see below) |
| `npm run db:migrate` | Create a new migration after editing `prisma/schema.prisma` |
| `npm run db:deploy` | Apply pending migrations |
| `npm run db:seed` | Replace all data with the demo dataset |
| `npm run db:reset` | Drop, migrate and seed |
| `npm run db:studio` | Browse the data in Prisma Studio |

## Tests

```bash
npm test
```

There are 92 tests in five files:

| File | Covers |
|---|---|
| `tests/auth.test.ts` | OTP rules (format, resend gap, attempt lockout, single use), registration and consent, refresh token rotation and reuse detection, staff lockout, enumeration resistance |
| `tests/complaints.test.ts` | Filing and tracking numbers, privacy between citizens, the status workflow, mandatory notes, field officer scoping, internal notes hidden from citizens, feedback closing, MLA-only reopen, audit trail |
| `tests/internships.test.ts` | Postings, student-only applications, duplicate prevention, workflow and openings limit, placement offer → accept → start → complete, PDF certificate with public verification and revocation, signed file links |
| `tests/office.test.ts` | Permission gating per module, staff creation with a one-time password, scheme verification (separation of duties), IST slot generation, slot capacity, appointment limits, Excel and PDF exports, DPDP data export and account deletion |
| `tests/unit.test.ts` | Phone normalisation, workflow invariants, permission catalogue, en/hi/mr translation completeness, certificate PDF generation |

The tests run the real Express app against the `jansampark_test` database. [`vitest.config.ts`](vitest.config.ts) points `DATABASE_URL` there, and [`tests/global-setup.ts`](tests/global-setup.ts) refuses to run against any database whose name does not end in `_test`. Each file starts from empty tables.

## Code map

```
src/
  modules/<area>/   routes, workflow and serializer for each business area
  services/         notifications, push, SMS, storage, PDF, Excel, reports, audit
  lib/              tokens, permissions, validation, docket numbers, i18n
  middleware/       authentication, permission checks, error handling
prisma/
  schema.prisma     data model
  migrations/       versioned SQL
  seed.ts           demo data
tests/              Vitest + Supertest
```

More detail: [Architecture](../docs/ARCHITECTURE.md) · [API reference](../docs/API.md) · [Database](../docs/DATABASE.md) · [Security & DPDP](../docs/SECURITY.md) · [Deployment](../docs/DEPLOYMENT.md)
