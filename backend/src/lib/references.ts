import type { Tx } from './prisma.js';
import { prisma } from './prisma.js';

export type ReferencePrefix = 'GRV' | 'APP' | 'APT' | 'CERT' | 'OPP';

const WIDTH: Record<ReferencePrefix, number> = { GRV: 6, APP: 5, APT: 5, CERT: 5, OPP: 3 };

/**
 * Returns the next human-readable docket number for a prefix, e.g. GRV-2026-000421.
 * Counters restart every calendar year. The increment is a single atomic upsert,
 * so concurrent requests never receive the same number.
 */
export async function nextReference(prefix: ReferencePrefix, tx: Tx | typeof prisma = prisma, date = new Date()) {
  const year = date.getFullYear();
  const key = `${prefix}-${year}`;
  const counter = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${prefix}-${year}-${String(counter.value).padStart(WIDTH[prefix], '0')}`;
}
