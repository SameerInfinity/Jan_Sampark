import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

export const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

export const hmacOtp = (phone: string, code: string) =>
  createHmac('sha256', env.OTP_PEPPER).update(`${phone}:${code}`).digest('hex');

export const safeEqualHex = (a: string, b: string) => {
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ab.length === bb.length && timingSafeEqual(ab, bb);
};

export const randomToken = (bytes = 48) => randomBytes(bytes).toString('base64url');

export const randomNumericCode = (length = 6) =>
  Array.from({ length }, () => randomInt(0, 10)).join('');

// Crockford-style alphabet without look-alike characters (0/O, 1/I/L).
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const randomReadableCode = (length = 10) =>
  Array.from({ length }, () => CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)]).join('');
