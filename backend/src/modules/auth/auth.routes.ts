import { Router, type Request } from 'express';
import bcrypt from 'bcryptjs';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { env } from '../../config/env.js';
import { parse, indianPhone, trimmed, stringList, languageSchema, optionalText, uuid } from '../../lib/validation.js';
import { badRequest, conflict, forbidden, tooMany, unauthorized } from '../../lib/errors.js';
import { hmacOtp, randomNumericCode, safeEqualHex } from '../../lib/crypto.js';
import {
  issueSession,
  revokeAllSessions,
  revokeRefreshToken,
  rotateSession,
  signRegistrationToken,
  verifyRegistrationToken,
} from '../../lib/tokens.js';
import { authenticate, currentUser, requireStaff } from '../../middleware/auth.js';
import { sendOtpSms } from '../../services/sms.service.js';
import { audit, clientContext } from '../../services/audit.service.js';
import { getSerializedUser } from '../users/user.serializer.js';
import { langFromEnum, requestLang } from '../../lib/i18n.js';
import type { Language } from '../../generated/prisma/enums.js';

/** Explicit ?lang= wins; otherwise answer in the account's own language (no user is attached yet on these routes). */
const langFor = (req: Request, language: Language) => (typeof req.query.lang === 'string' ? requestLang(req) : langFromEnum(language));

export const authRouter = Router();

const OTP_TTL_SECONDS = 300;
const OTP_RESEND_SECONDS = 60;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;
const STAFF_MAX_FAILED_LOGINS = 5;
const STAFF_LOCK_MINUTES = 15;
export const CONSENT_VERSION = '2026-01';

let dummyHashPromise: Promise<string> | null = null;
const dummyHash = () => (dummyHashPromise ??= bcrypt.hash('timing-equaliser-not-a-password', 12));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please wait a few minutes.' } },
});

/**
 * Staff sign in from one office network, so a single per-IP budget would let a few
 * typos lock out the whole office. Count per IP + email instead (account lockout
 * still protects each account), with a looser per-IP ceiling against password spraying.
 */
const staffLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}:${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Please wait a few minutes.' } },
});
const officeNetworkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many sign-in attempts from this network. Please wait a few minutes.' } },
});

// ── OTP sign-in for citizens and students ───────────────────────────────────

authRouter.post('/otp/request', authLimiter, async (req, res) => {
  const { phone } = parse(z.object({ phone: indianPhone }), req.body);

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recent = await prisma.otpChallenge.findMany({
    where: { phone, createdAt: { gte: hourAgo } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < OTP_RESEND_SECONDS * 1000) {
    const wait = Math.ceil((OTP_RESEND_SECONDS * 1000 - (Date.now() - recent[0].createdAt.getTime())) / 1000);
    throw tooMany(`Please wait ${wait} seconds before requesting another code`, 'OTP_RESEND_TOO_SOON', { retryAfterSeconds: wait });
  }
  if (recent.length >= OTP_MAX_PER_HOUR) {
    throw tooMany('Too many codes requested for this number. Try again in an hour.', 'OTP_HOURLY_LIMIT');
  }

  const code = randomNumericCode(6);
  const challenge = await prisma.otpChallenge.create({
    data: {
      phone,
      codeHash: hmacOtp(phone, code),
      expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000),
      ip: req.ip,
    },
  });
  try {
    await sendOtpSms(phone, code);
  } catch (err) {
    // A code that never reached the phone must not count towards the resend gap or hourly limit.
    await prisma.otpChallenge.delete({ where: { id: challenge.id } }).catch(() => undefined);
    throw err;
  }

  res.json({
    sent: true,
    phone: `+${phone.slice(0, 2)} ${phone.slice(2, 7)} ${phone.slice(7)}`,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_SECONDS,
    // Only in development/demo deployments, so the app can be shown without SMS.
    ...(env.OTP_DEV_MODE ? { devCode: code } : {}),
  });
});

authRouter.post('/otp/verify', authLimiter, async (req, res) => {
  const { phone, code } = parse(
    z.object({ phone: indianPhone, code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code') }),
    req.body,
  );

  const challenge = await prisma.otpChallenge.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!challenge) throw badRequest('This code has expired. Request a new one.', 'OTP_EXPIRED');
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    throw tooMany('Too many incorrect attempts. Request a new code.', 'OTP_LOCKED');
  }
  if (!safeEqualHex(challenge.codeHash, hmacOtp(phone, code))) {
    const updated = await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    throw badRequest('Incorrect code', 'OTP_INVALID', { attemptsLeft: Math.max(0, OTP_MAX_ATTEMPTS - updated.attempts) });
  }
  // Conditional update so two concurrent requests cannot both consume one code.
  const consumed = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  if (consumed.count === 0) throw badRequest('This code has already been used. Request a new one.', 'OTP_EXPIRED');

  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) {
    res.json({ status: 'REGISTRATION_REQUIRED', registrationToken: signRegistrationToken(phone) });
    return;
  }
  if (user.role === 'STAFF' || user.role === 'ADMIN') {
    throw forbidden('Office accounts sign in on the dashboard with email and password', 'USE_STAFF_LOGIN');
  }
  if (!user.isActive) throw forbidden('This account has been disabled. Contact the MLA office.', 'ACCOUNT_DISABLED');

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date(), phoneVerifiedAt: user.phoneVerifiedAt ?? new Date() },
  });
  const session = await issueSession(user, clientContext(req));
  res.json({ status: 'AUTHENTICATED', ...session, user: await getSerializedUser(user.id, langFor(req, user.language)) });
});

// ── Completing sign-up after phone verification ─────────────────────────────

const citizenDetails = z.object({
  localityId: uuid,
  address: trimmed(5, 300),
  pincode: z.string().trim().regex(/^\d{6}$/, 'PIN code must have 6 digits').optional().nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED']).optional().nullable(),
  dateOfBirth: z.coerce.date().refine((d) => d <= new Date(), 'Date of birth cannot be in the future').optional().nullable(),
});

export const studentDetails = z.object({
  email: z.email().trim().toLowerCase(),
  institution: trimmed(2, 200),
  course: trimmed(2, 120),
  qualification: trimmed(2, 80),
  yearOfStudy: z.coerce.number().int().min(1).max(6),
  graduationYear: z.coerce.number().int().min(2000).max(2040).optional().nullable(),
  technicalSkills: stringList(),
  softSkills: stringList(),
  interests: stringList(),
  bio: optionalText(1000),
  linkedinUrl: z.url().optional().nullable(),
  portfolioUrl: z.url().optional().nullable(),
});

const registerSchema = z
  .object({
    registrationToken: z.string().min(10),
    name: trimmed(2, 120),
    role: z.enum(['CITIZEN', 'STUDENT']),
    language: languageSchema.default('EN'),
    consent: z.literal(true, { error: 'You must accept the privacy policy to continue' }),
    citizen: citizenDetails.optional(),
    student: studentDetails.optional(),
  })
  .refine((v) => v.role !== 'CITIZEN' || !!v.citizen, { message: 'Address details are required', path: ['citizen'] })
  .refine((v) => v.role !== 'STUDENT' || !!v.student, { message: 'Student details are required', path: ['student'] });

authRouter.post('/register', authLimiter, async (req, res) => {
  const body = parse(registerSchema, req.body);
  const { phone } = verifyRegistrationToken(body.registrationToken);

  if (await prisma.user.findUnique({ where: { phone }, select: { id: true } })) {
    throw conflict('An account with this phone number already exists. Please sign in.', 'ACCOUNT_EXISTS');
  }
  if (body.citizen) {
    const locality = await prisma.locality.findFirst({ where: { id: body.citizen.localityId, isActive: true } });
    if (!locality) throw badRequest('Select a valid village or ward', 'INVALID_LOCALITY');
  }

  const now = new Date();
  const user = await prisma.user.create({
    data: {
      role: body.role,
      name: body.name,
      phone,
      language: body.language,
      phoneVerifiedAt: now,
      consentVersion: CONSENT_VERSION,
      consentAcceptedAt: now,
      lastLoginAt: now,
      citizenProfile: body.citizen
        ? {
            create: {
              localityId: body.citizen.localityId,
              address: body.citizen.address,
              pincode: body.citizen.pincode ?? null,
              gender: body.citizen.gender ?? null,
              dateOfBirth: body.citizen.dateOfBirth ?? null,
            },
          }
        : undefined,
      studentProfile: body.student ? { create: body.student } : undefined,
    },
  });

  const session = await issueSession(user, clientContext(req));
  res.status(201).json({ status: 'AUTHENTICATED', ...session, user: await getSerializedUser(user.id, langFor(req, user.language)) });
});

// ── Staff / MLA sign-in ─────────────────────────────────────────────────────

authRouter.post('/staff/login', officeNetworkLimiter, staffLoginLimiter, async (req, res) => {
  const { email, password } = parse(
    z.object({ email: z.email().trim().toLowerCase(), password: z.string().min(1).max(200) }),
    req.body,
  );

  const user = await prisma.user.findUnique({ where: { email } });
  const invalid = () => unauthorized('Incorrect email or password', 'INVALID_CREDENTIALS');

  if (!user || !user.passwordHash || (user.role !== 'STAFF' && user.role !== 'ADMIN') || user.deletedAt) {
    // Equalise timing with the real comparison so accounts cannot be enumerated.
    await bcrypt.compare(password, await dummyHash());
    throw invalid();
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw tooMany(`Account temporarily locked. Try again in ${minutes} minute(s).`, 'ACCOUNT_LOCKED');
  }
  if (!user.isActive) throw forbidden('This account has been disabled', 'ACCOUNT_DISABLED');

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    const failed = user.failedLoginCount + 1;
    const lock = failed >= STAFF_MAX_FAILED_LOGINS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: lock ? 0 : failed,
        lockedUntil: lock ? new Date(Date.now() + STAFF_LOCK_MINUTES * 60 * 1000) : null,
      },
    });
    await audit(req, {
      action: lock ? 'auth.account_locked' : 'auth.login_failed',
      entityType: 'User',
      entityId: user.id,
      summary: lock ? `Account locked after ${STAFF_MAX_FAILED_LOGINS} failed sign-in attempts` : 'Failed sign-in attempt',
    });
    throw invalid();
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  req.user = { id: user.id, role: user.role, name: user.name, language: user.language, permissions: user.permissions };
  await audit(req, { action: 'auth.login', entityType: 'User', entityId: user.id, summary: 'Signed in to the dashboard' });

  const session = await issueSession(user, clientContext(req));
  res.json({ status: 'AUTHENTICATED', ...session, user: await getSerializedUser(user.id) });
});

// ── Session management ──────────────────────────────────────────────────────

authRouter.post('/refresh', async (req, res) => {
  const { refreshToken } = parse(z.object({ refreshToken: z.string().min(20) }), req.body);
  res.json(await rotateSession(refreshToken, clientContext(req)));
});

authRouter.post('/logout', async (req, res) => {
  const { refreshToken } = parse(z.object({ refreshToken: z.string().min(20) }), req.body);
  await revokeRefreshToken(refreshToken);
  res.status(204).end();
});

authRouter.get('/me', authenticate, async (req, res) => {
  res.json(await getSerializedUser(currentUser(req).id, requestLang(req)));
});

const strongPassword = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Use letters and numbers');

authRouter.post('/change-password', authenticate, requireStaff, async (req, res) => {
  const { currentPassword, newPassword } = parse(
    z.object({ currentPassword: z.string().min(1), newPassword: strongPassword }),
    req.body,
  );
  const user = await prisma.user.findUniqueOrThrow({ where: { id: currentUser(req).id } });
  if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw badRequest('Current password is incorrect', 'INVALID_PASSWORD');
  }
  if (currentPassword === newPassword) throw badRequest('Choose a password you have not used just now', 'PASSWORD_REUSED');

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 12) } });
  await revokeAllSessions(user.id);
  await audit(req, { action: 'auth.password_changed', entityType: 'User', entityId: user.id, summary: 'Changed own password' });
  res.json({ ok: true, message: 'Password changed. Please sign in again on your other devices.' });
});

export { strongPassword };
