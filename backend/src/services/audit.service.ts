import type { Request } from 'express';
import { prisma, type Tx } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import type { Prisma } from '../generated/prisma/client.js';

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Records an administrative action. Audit failures are logged but never block
 * the action itself, except when written inside a transaction (then they
 * commit or roll back together with it).
 */
export async function audit(req: Request, entry: AuditEntry, tx?: Tx) {
  const data = {
    actorId: req.user?.id ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    summary: entry.summary,
    metadata: entry.metadata,
    ip: req.ip,
    userAgent: req.headers['user-agent']?.slice(0, 255),
  };
  if (tx) {
    await tx.auditLog.create({ data });
    return;
  }
  try {
    await prisma.auditLog.create({ data });
  } catch (err) {
    logger.error({ err, action: entry.action }, 'Failed to write audit log');
  }
}

export const clientContext = (req: Request) => ({ ip: req.ip, userAgent: req.headers['user-agent'] });
