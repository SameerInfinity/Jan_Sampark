# Security and data protection

Jan Sampark holds citizens' phone numbers, addresses, grievances and students' academic records. This document describes how that data is protected, how the platform meets the **Digital Personal Data Protection Act, 2023 (DPDP Act)**, and what must be done before a production launch.

## Authentication

### Citizens and students: phone OTP

| Control | Implementation |
|---|---|
| Code generation | 6 digits from `crypto.randomInt` |
| Storage | Only `HMAC-SHA256(pepper, phone + code)` is stored. The pepper (`OTP_PEPPER`) is held outside the database, so a database leak does not expose live codes |
| Expiry | 5 minutes |
| Attempts | 5 per code, then the code is locked |
| Resend | One code every 60 seconds and at most 5 per hour for each number |
| Single use | The code is consumed with a conditional update, so two simultaneous requests cannot both use it |
| Comparison | Constant-time (`timingSafeEqual`) |
| Cleanup | A background job purges old challenges every 6 hours |

New numbers get a **registration token**: a 20-minute JWT that proves the phone was verified. The account is created only after the citizen accepts the privacy notice.

### Office staff: email and password

| Control | Implementation |
|---|---|
| Hashing | bcrypt, cost 12 |
| Password policy | At least 10 characters, with letters and numbers |
| Lockout | 5 failed attempts lock the account for 15 minutes |
| User enumeration | An unknown email and a wrong password get the same response, and the server runs a dummy bcrypt comparison so that response times match |
| New accounts | The MLA creates staff accounts. A random temporary password is shown **once** and never stored in plain text |
| Password change | Changing a password revokes all other sessions |

### Sessions

| Token | Lifetime | Storage |
|---|---|---|
| Access token (JWT, HS256, with issuer and audience checks) | 15 minutes | Client memory |
| Refresh token (256-bit random) | 30 days | Server stores only its SHA-256 hash. The mobile app keeps it in the Android Keystore / iOS Keychain through `flutter_secure_storage` |

- **Rotation with reuse detection:** every refresh issues a new token and marks the old one used. If a used token is presented again, which indicates theft, every token in that session family is revoked and the user must sign in again.
- **Revocation takes effect immediately:** the user record is reloaded on every request. A deactivated account, or a staff member whose permissions changed, is affected on the next request, not when the token expires.

## Authorisation

- **Four roles:** `CITIZEN`, `STUDENT`, `STAFF`, `ADMIN` (the MLA / super administrator).
- **Granular permissions for staff:** 18 permission strings, for example `complaints.assign`, `schemes.verify` and `reports.export`. The MLA grants them per person, using presets for common jobs (grievance officer, field officer, internship coordinator, front office, communications). `ADMIN` holds every permission.
- **Data scoping:** staff without `complaints.view` see only the complaints assigned to them, and only those complaints' attachments. This is how field officers are set up.
- **Ownership checks:** citizens and students can only read their own complaints, applications, appointments and files. A request for someone else's record returns `404`, not `403`, so that the record's existence is not revealed.
- **Separation of duties:** content written by one person is published by another. Scheme information needs `schemes.verify`. Announcements need `announcements.publish`, which sends the push notification. When a non-verifier edits a published scheme, it returns to *Pending approval*.
- **Server-side enforcement:** every check is in the API. The dashboard and app hide what a user cannot do, but they are not relied on for security.

## Input, files and transport

| Area | Control |
|---|---|
| Validation | Every body, query and path parameter is validated with Zod before use. Unknown fields are dropped |
| SQL | All queries go through Prisma with bound parameters. The few raw queries (trend reports) use tagged templates, which are parameterised |
| File uploads | Size limit (`MAX_UPLOAD_MB`, default 10 MB). One file per request. The type is detected from the file's **magic bytes**, not its name or claimed MIME type, and checked against an allow-list for each purpose (images and PDF for complaints, PDF only for resumes). Files are stored under random keys with a SHA-256 checksum |
| File access | Protected files are served only through **signed URLs that expire after 10 minutes**, issued after an access check. Responses carry `X-Content-Type-Options: nosniff` |
| HTTP headers | Helmet: `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, HSTS, no `X-Powered-By` |
| CORS | Browser origins must be on `CORS_ORIGINS`. Native apps send no Origin header |
| Rate limiting | 300 requests per minute per IP across the API; 30 requests per 15 minutes on sign-in endpoints |
| Errors | Internal errors return a generic message. Every response carries an `x-request-id` header that links it to the server log entry, where the stack trace stays |
| Logs | Structured JSON (pino). `Authorization` headers, cookies, passwords, OTP codes and signed-URL tokens are redacted |

## Audit trail

`AuditLog` records the actor, action, entity, summary, IP address and user agent for:

- every administrative change: assignments, status changes, publishing, verification, staff and permission changes, settings
- every **view of a citizen's profile** and every opening of a resume or certificate by staff, so that access to personal data is accountable
- account deletion requests

Staff with `audit.view` can search the log in the dashboard. Audit rows cannot be edited through the application.

## DPDP Act, 2023

| DPDP requirement | How Jan Sampark meets it |
|---|---|
| **Notice and consent** (s. 5–6) | Registration shows a privacy notice and cannot complete without explicit consent. The accepted notice version and time are stored (`consentVersion`, `consentAcceptedAt`) |
| **Purpose limitation** | Data is collected for grievance redressal, internships, appointments and outreach, and only what those need. Date of birth and gender are optional |
| **Right to access** (s. 11) | *Download my data* in the app (`GET /me/export`) returns everything held about the user as JSON |
| **Right to correction** (s. 12) | Users can edit their profile at any time in the app |
| **Right to erasure** (s. 12) | *Delete account* (`DELETE /me`) removes the profiles, device tokens, notifications and event registrations, deletes the resume files, clears the addresses, landmarks and map locations on the user's grievances and the cover letters on their applications, cancels open appointments, revokes all sessions, and anonymises the user record (name replaced, phone and email removed). The grievances themselves are kept without personal identifiers, because the office must retain them as public records |
| **Security safeguards** (s. 8(5)) | The controls above: encryption in transit, hashed secrets, least-privilege access, audit logging |
| **Breach readiness** (s. 8(6)) | The audit log and request ids make it possible to establish what was accessed and by whom |
| **Grievance redressal** (s. 13) | The office helpline and contact details are shown in the app's *About* screen (configurable in Settings) |

**Retention.** Suggested policy, to be confirmed by the MLA's office:

- OTP challenges: purged after 24 hours (implemented)
- Expired sessions: purged automatically (implemented)
- Closed grievances: retained 5 years, then anonymised
- Internship records and certificates: retained 5 years
- Audit logs: retained 3 years

## Production checklist

Before going live:

- [ ] Generate new `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and `OTP_PEPPER` (32+ random bytes each), store them in a secret manager, and never reuse the development values
- [ ] Set `OTP_DEV_MODE=false` and configure the SMS gateway (`SMS_WEBHOOK_URL`, `SMS_WEBHOOK_TOKEN`) with a DLT-registered template
- [ ] Serve the API and dashboard over HTTPS only. Set `CORS_ORIGINS` to the dashboard's exact origin
- [ ] Run PostgreSQL with TLS and a dedicated, non-superuser application role. Restrict network access to the API hosts
- [ ] Change the seeded MLA password, or better, create the real MLA account and deactivate the demo accounts. Never run the seed against production
- [ ] Move file storage to encrypted object storage (the `StorageDriver` interface is ready for an S3-compatible driver), or encrypt the volume
- [ ] Enable automated, encrypted database and storage backups, and test a restore
- [ ] Put the API behind a reverse proxy or WAF. Keep `trust proxy` set to the number of proxies so that rate limits see real client IPs
- [ ] Have the privacy notice text reviewed and adopted by the MLA's office, and publish the retention policy
- [ ] Run `npm audit` and keep dependencies patched

## Reporting a vulnerability

Report security issues privately to NKSKILLEDGE Private Limited. Do not open a public issue.
