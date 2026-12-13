# Deployment

## Option 1: everything in Docker (demo or a single server)

```bash
docker compose --profile full up --build -d
```

| Service | URL | Notes |
|---|---|---|
| API | http://localhost:4000 | Applies migrations on start. With `SEED_DEMO_DATA=true` it loads the demo data **only into an empty database** |
| Admin dashboard | http://localhost:8080 | nginx serving the built React app |
| PostgreSQL | localhost:5432 | Data in the `pgdata` volume |

Uploaded files and certificates are kept in the `uploads` volume.

> The compose file contains placeholder secrets and turns on OTP dev mode. Before exposing it to the internet, follow the production settings below.

## Option 2: production

A recommended layout for one constituency:

```mermaid
flowchart LR
    U["Citizens · Office"] -->|HTTPS| P["Reverse proxy / load balancer<br/>TLS, WAF"]
    P --> A1["API container"]
    P --> A2["API container (optional)"]
    P --> S["Dashboard (static files / CDN)"]
    A1 & A2 --> DB[("Managed PostgreSQL<br/>automated backups")]
    A1 & A2 --> O[("Object storage<br/>or encrypted volume")]
    A1 & A2 --> F["FCM"]
    A1 & A2 --> G["SMS gateway"]
```

### 1. Database

Provision PostgreSQL 15 or later; version 17 is recommended. Create an application role that owns only the application database. Migrations run automatically when the API container starts (`prisma migrate deploy`). To run them from CI instead:

```bash
cd backend && DATABASE_URL=... npx prisma migrate deploy
```

### 2. API

Build the image:

```bash
docker build -t jansampark-api ./backend
```

Set these environment variables:

| Variable | Required | Example / note |
|---|---|---|
| `NODE_ENV` | yes | `production` |
| `DATABASE_URL` | yes | `postgresql://app:…@db:5432/jansampark?sslmode=require` |
| `JWT_ACCESS_SECRET` | yes | 32+ random characters, unique per environment |
| `JWT_REFRESH_SECRET` | yes | 32+ random characters, different from the access secret |
| `OTP_PEPPER` | yes | 32+ random characters. Changing it invalidates codes still in flight |
| `PUBLIC_API_URL` | yes | `https://api.example.gov.in`. Printed on certificates for verification |
| `CORS_ORIGINS` | yes | `https://office.example.gov.in` |
| `OTP_DEV_MODE` | yes | `false` |
| `SMS_WEBHOOK_URL`, `SMS_WEBHOOK_TOKEN` | yes | Your SMS provider endpoint (see below) |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | for push | Path to the service account JSON, mounted as a secret |
| `STORAGE_DIR` | no | Default `./storage`. Mount a persistent, backed-up volume here |
| `MAX_UPLOAD_MB` | no | Default 10 |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS` | no | Defaults `15m` and `30` |
| `LOG_LEVEL` | no | Default `info` |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The API refuses to start in production if any required secret is missing.

The container exposes port 4000 and has a health check at `GET /health`, which reports database connectivity.

### 3. Admin dashboard

```bash
docker build -t jansampark-admin --build-arg VITE_API_URL=https://api.example.gov.in ./admin
```

The result is static files served by nginx. They can be served from any static host or CDN instead. The API URL is fixed at build time, so rebuild for each environment.

### 4. Mobile app

See [`mobile/README.md`](../mobile/README.md). Build with the production API URL:

```bash
flutter build appbundle --release --dart-define=API_URL=https://api.example.gov.in
```

Publish through the Play Console. Use the MLA office's or the publisher's developer account, and link the privacy notice on the store listing.

### 5. SMS (OTP delivery)

When `OTP_DEV_MODE=false`, the API POSTs each OTP to `SMS_WEBHOOK_URL`:

```json
{ "phone": "919876543210", "message": "<code> is your Jan Sampark verification code. It expires in 5 minutes. Do not share it with anyone." }
```

The request carries `Authorization: Bearer <SMS_WEBHOOK_TOKEN>` and times out after 8 seconds. If the gateway fails, the citizen sees *Could not send the verification code* and can retry. Point the webhook at a small adapter for your provider. Indian SMS rules require a **DLT-registered sender ID and template**; register the template text above (or your own) before launch. The adapter lives in [`sms.service.ts`](../backend/src/services/sms.service.ts).

### 6. Push notifications (FCM)

1. Create a Firebase project and add the Android app (`in.nkskilledge.jan_sampark`) and, if needed, the iOS app.
2. Put `google-services.json` / `GoogleService-Info.plist` in the mobile project. These files are git-ignored.
3. Create a service account key (*Project settings → Service accounts*), mount it on the API server and set `FIREBASE_SERVICE_ACCOUNT_PATH`.

Without these steps, everything works except device push; in-app notifications are still delivered.

### 7. TLS, proxy and scaling

- Terminate TLS at the proxy. The API trusts one proxy hop (`trust proxy = 1`) so that rate limits and audit logs record the real client IP. Adjust this if there are more hops.
- The API keeps no session state in memory and can be scaled horizontally. Background jobs (auto-close, purge) are idempotent. With many instances, run them on one instance only, or in a dedicated container.

## Backups

The data is the database **and** the storage directory, because certificates and attachments are files referenced from the database.

```bash
# Database (daily, keep 30 days)
pg_dump --format=custom --file=jansampark-$(date +%F).dump "$DATABASE_URL"

# Files
tar czf jansampark-files-$(date +%F).tgz -C /path/to/storage .
```

To restore:

```bash
pg_restore --clean --if-exists --dbname "$DATABASE_URL" jansampark-YYYY-MM-DD.dump
tar xzf jansampark-files-YYYY-MM-DD.tgz -C /path/to/storage
```

Test a restore at least once a quarter.

## Upgrades

1. Back up.
2. Deploy the new API image; migrations apply on start.
3. Deploy the new dashboard build.
4. Release the mobile update.

The API is versioned under `/api/v1`. Changes that would break the field app must go to a new version path, so that older app installs keep working.
