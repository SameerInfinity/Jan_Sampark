# Jan Sampark — office dashboard

The web dashboard for the MLA office: grievances, internships, appointments, public outreach,
citizens, staff, reports and the audit log. Developed by NKSKILLEDGE Private Limited.

Built with Vite, React 19, TypeScript, Tailwind CSS v4, TanStack Query, React Router and Recharts.

## Run it locally

The API must be running first (see `../backend`, default `http://localhost:4000`).

```bash
npm install
npm run dev          # http://localhost:5173
```

The API address comes from `VITE_API_URL` (see `.env.example`). Without it the dashboard uses
`http://localhost:4000`. A value ending in `/api/v1` also works.

Demo sign-ins (seeded by the backend):

| Account | Email | Password |
| --- | --- | --- |
| MLA (super administrator) | `mla@jansampark.in` | `JanSampark@2026` |
| Grievance officer | `priya.jadhav@jansampark.in` | `Staff@2026` |
| Field officer, roads (sees only assigned complaints) | `rahul.shinde@jansampark.in` | `Staff@2026` |
| Internship coordinator | `amit.pawar@jansampark.in` | `Staff@2026` |
| Front office | `meena.gaikwad@jansampark.in` | `Staff@2026` |
| Communications | `vikas.more@jansampark.in` | `Staff@2026` |
| Analyst | `kavita.bhosale@jansampark.in` | `Staff@2026` |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the built `dist/` locally |
| `npm run typecheck` | Type-check only |
| `npm run lint` | ESLint |

## Docker

```bash
docker build --build-arg VITE_API_URL=http://localhost:4000 -t jansampark-admin .
docker run -p 8080:80 jansampark-admin
```

Or from the repository root, with the database and API: `docker compose --profile full up`, then
open `http://localhost:8080`. The image serves the build with nginx (`nginx.conf`): unknown paths
fall back to `index.html`, hashed assets are cached for a year, and `index.html` is always revalidated.

## How it is put together

```
src/
  app/          router, shell (sidebar, top bar), navigation, notifications, change password
  components/   ui/ primitives (buttons, forms, dialogs, tables, toasts) and domain helpers
  lib/          API client and session, auth, formatting (IST, en-IN), status maps, types
  pages/        one folder per area: grievances, internships, applications, appointments,
                events, announcements, schemes, citizens, staff, reports, audit, settings
```

- **Sessions.** The access token stays in memory. The refresh token is kept in `localStorage`
  and rotated on every refresh; refreshes are single-flight across tabs so a rotated token is
  never reused. A 401 triggers one refresh and one retry.
- **Permissions.** Navigation, routes and buttons follow `user.permissions` the same way the API's
  `requirePermission` does. The MLA account has every permission. The API stays the final check.
- **Dates.** Everything is shown in IST with Indian number formatting.
