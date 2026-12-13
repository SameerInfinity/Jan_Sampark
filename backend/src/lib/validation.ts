import { z } from 'zod';
import { badRequest } from './errors.js';

/** Parses input with a Zod schema and throws a 400 with field-level details on failure. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      if (!fields[key]) fields[key] = issue.message;
    }
    throw badRequest('Some fields are invalid', 'VALIDATION_ERROR', { fields });
  }
  return result.data;
}

// ── Reusable field schemas ──────────────────────────────────────────────────

export const uuid = z.uuid();

/** Indian mobile number; normalised to 91XXXXXXXXXX. Accepts +91, 0 or bare 10-digit input. */
export const indianPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-()]/g, ''))
  .transform((v) => v.replace(/^\+/, ''))
  .transform((v) => (v.length === 11 && v.startsWith('0') ? v.slice(1) : v))
  .transform((v) => (v.length === 10 ? `91${v}` : v))
  .refine((v) => /^91[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian mobile number');

export const trimmed = (min = 1, max = 500) => z.string().trim().min(min).max(max);

export const optionalText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const stringList = (maxItems = 30, maxLen = 80) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).default([]);

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const isoDate = z.coerce.date();

export const languageSchema = z.enum(['EN', 'HI', 'MR']);

/** `?status=A,B` or `?status=A&status=B` → string[] */
export const csvEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (v === undefined ? undefined : (Array.isArray(v) ? v : v.split(',')).filter(Boolean)))
    .pipe(z.array(z.enum(values)).optional());
