import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { AppError } from '../lib/errors.js';

/**
 * Sends the OTP. In development the code is written to the log (and returned
 * by the API) so the apps can be demonstrated without an SMS gateway. In
 * production the code is POSTed to a configurable gateway webhook (MSG91,
 * Twilio, Gupshup or the state SMS gateway can sit behind it).
 */
export async function sendOtpSms(phone: string, code: string) {
  const message = `${code} is your Jan Sampark verification code. It expires in 5 minutes. Do not share it with anyone.`;

  if (env.OTP_DEV_MODE) {
    logger.info({ phone: `xxxxxx${phone.slice(-4)}` }, `[DEV OTP] ${code}`);
  }

  if (!env.SMS_WEBHOOK_URL) {
    if (!env.OTP_DEV_MODE) {
      throw new AppError(503, 'SMS_UNAVAILABLE', 'SMS service is not configured');
    }
    return;
  }

  const res = await fetch(env.SMS_WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(env.SMS_WEBHOOK_TOKEN ? { authorization: `Bearer ${env.SMS_WEBHOOK_TOKEN}` } : {}),
    },
    body: JSON.stringify({ phone, message }),
    signal: AbortSignal.timeout(8000),
  }).catch((err: unknown) => {
    logger.error({ err }, 'SMS gateway unreachable');
    return null;
  });

  if (!res?.ok && !env.OTP_DEV_MODE) {
    throw new AppError(503, 'SMS_UNAVAILABLE', 'Could not send the verification code. Please try again shortly.');
  }
}
