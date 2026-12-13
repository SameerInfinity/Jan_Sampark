import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { randomToken, sha256 } from './crypto.js';
import { unauthorized } from './errors.js';
import type { Role } from '../generated/prisma/enums.js';

const ISSUER = 'jansampark';
const AUDIENCE = 'jansampark-api';

interface AccessPayload {
  sub: string;
  role: Role;
  typ: 'access';
}

interface RegistrationPayload {
  phone: string;
  typ: 'registration';
}

export function signAccessToken(user: { id: string; role: Role }) {
  return jwt.sign({ role: user.role, typ: 'access' }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: ISSUER, audience: AUDIENCE }) as AccessPayload;
    if (payload.typ !== 'access') throw new Error('wrong token type');
    return payload;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) throw unauthorized('Session expired', 'TOKEN_EXPIRED');
    throw unauthorized('Invalid access token', 'INVALID_TOKEN');
  }
}

/** Short-lived proof that a phone number passed OTP verification, used to finish sign-up. */
export function signRegistrationToken(phone: string) {
  return jwt.sign({ phone, typ: 'registration' }, env.JWT_ACCESS_SECRET, {
    issuer: ISSUER,
    audience: `${AUDIENCE}:registration`,
    expiresIn: '20m',
  });
}

export function verifyRegistrationToken(token: string): RegistrationPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: ISSUER,
      audience: `${AUDIENCE}:registration`,
    }) as RegistrationPayload;
    if (payload.typ !== 'registration') throw new Error('wrong token type');
    return payload;
  } catch {
    throw unauthorized('Registration session expired. Please verify your phone number again.', 'REGISTRATION_EXPIRED');
  }
}

export interface ClientContext {
  ip?: string;
  userAgent?: string;
}

/** Issues an access token plus an opaque, rotating refresh token. */
export async function issueSession(user: { id: string; role: Role }, ctx: ClientContext, familyId: string = randomUUID()) {
  const refreshToken = randomToken();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      familyId,
      expiresAt,
      ip: ctx.ip,
      userAgent: ctx.userAgent?.slice(0, 255),
    },
  });
  return {
    accessToken: signAccessToken(user),
    refreshToken,
    refreshTokenExpiresAt: expiresAt.toISOString(),
  };
}

/**
 * Exchanges a refresh token for a new session. Each refresh token can be used
 * exactly once; presenting an already-rotated token revokes the whole family,
 * which logs out a thief and the legitimate user alike (reuse detection).
 */
export async function rotateSession(rawToken: string, ctx: ClientContext) {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(rawToken) },
    include: { user: { select: { id: true, role: true, isActive: true, deletedAt: true } } },
  });
  if (!record) throw unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');

  if (record.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: record.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized('Refresh token was already used. Please sign in again.', 'REFRESH_TOKEN_REUSED');
  }
  if (record.expiresAt < new Date()) throw unauthorized('Session expired. Please sign in again.', 'SESSION_EXPIRED');
  if (!record.user.isActive || record.user.deletedAt) throw unauthorized('Account is disabled', 'ACCOUNT_DISABLED');

  const revoked = await prisma.refreshToken.updateMany({
    where: { id: record.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  // A concurrent request rotated it first.
  if (revoked.count === 0) throw unauthorized('Refresh token was already used', 'REFRESH_TOKEN_REUSED');

  return issueSession(record.user, ctx, record.familyId);
}

export async function revokeRefreshToken(rawToken: string) {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(rawToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(userId: string) {
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}
