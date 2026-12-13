import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { verifyAccessToken } from '../lib/tokens.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import type { Permission } from '../lib/permissions.js';
import type { Language, Role } from '../generated/prisma/enums.js';

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
  language: Language;
  permissions: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function bearer(req: Request) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function loadUser(token: string): Promise<AuthUser> {
  const payload = verifyAccessToken(token);
  // The user is re-read on every request so that deactivation and permission
  // changes take effect immediately, not when the access token expires.
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, name: true, language: true, permissions: true, isActive: true, deletedAt: true },
  });
  if (!user || user.deletedAt) throw unauthorized('Account not found', 'ACCOUNT_NOT_FOUND');
  if (!user.isActive) throw unauthorized('Account is disabled', 'ACCOUNT_DISABLED');
  return { id: user.id, role: user.role, name: user.name, language: user.language, permissions: user.permissions };
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = bearer(req);
  if (!token) throw unauthorized();
  req.user = await loadUser(token);
  next();
}

/**
 * For routes that anyone may call but that show more to a signed-in user.
 * No token: the request continues anonymously. A token that is expired or
 * invalid is rejected with 401, so the client refreshes and retries instead of
 * silently getting the anonymous view (e.g. "Register" for an event the user
 * is already registered for).
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = bearer(req);
  if (token) req.user = await loadUser(token);
  next();
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };

export const hasPermission = (user: AuthUser | undefined, permission: Permission) =>
  !!user && (user.role === 'ADMIN' || (user.role === 'STAFF' && user.permissions.includes(permission)));

/** Passes when the user is ADMIN, or STAFF holding at least one of the given permissions. */
export const requirePermission =
  (...permissions: Permission[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized();
    if (!permissions.some((p) => hasPermission(req.user, p))) throw forbidden();
    next();
  };

export const requireStaff = requireRole('STAFF', 'ADMIN');
export const requirePublicUser = requireRole('CITIZEN', 'STUDENT');
export const requireAdmin = requireRole('ADMIN');

export const currentUser = (req: Request): AuthUser => {
  if (!req.user) throw unauthorized();
  return req.user;
};
