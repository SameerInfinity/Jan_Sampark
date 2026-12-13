import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import {
  api,
  bearer,
  createOfficeUser,
  nextPhone,
  registerCitizen,
  registrationTokenFor,
  requestOtp,
  resetDb,
  seedWorld,
  STAFF_PASSWORD,
  V1,
  type World,
} from './helpers.js';

let world: World;

beforeAll(async () => {
  await resetDb();
  world = await seedWorld();
});
afterAll(() => prisma.$disconnect());

describe('OTP sign-in', () => {
  it('rejects a malformed phone number with a field error', async () => {
    const res = await api().post(`${V1}/auth/otp/request`).send({ phone: '12345' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.fields.phone).toBeTruthy();
  });

  it('normalises the number and returns a dev code in demo mode', async () => {
    const res = await api().post(`${V1}/auth/otp/request`).send({ phone: '+91 98111-22233' });
    expect(res.status).toBe(200);
    expect(res.body.phone).toBe('+91 98111 22233');
    expect(res.body.devCode).toMatch(/^\d{6}$/);
  });

  it('enforces the resend gap', async () => {
    const phone = nextPhone();
    await requestOtp(phone);
    const res = await api().post(`${V1}/auth/otp/request`).send({ phone });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('OTP_RESEND_TOO_SOON');
  });

  it('counts wrong attempts and locks the code after five', async () => {
    const phone = nextPhone();
    const code = await requestOtp(phone);
    const wrong = code === '000000' ? '111111' : '000000';

    const first = await api().post(`${V1}/auth/otp/verify`).send({ phone, code: wrong });
    expect(first.status).toBe(400);
    expect(first.body.error.code).toBe('OTP_INVALID');
    expect(first.body.error.details.attemptsLeft).toBe(4);

    for (let i = 0; i < 4; i++) await api().post(`${V1}/auth/otp/verify`).send({ phone, code: wrong });
    const locked = await api().post(`${V1}/auth/otp/verify`).send({ phone, code });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('OTP_LOCKED');
  });

  it('does not accept the same code twice', async () => {
    const phone = nextPhone();
    const code = await requestOtp(phone);
    const ok = await api().post(`${V1}/auth/otp/verify`).send({ phone, code });
    expect(ok.body.status).toBe('REGISTRATION_REQUIRED');
    const again = await api().post(`${V1}/auth/otp/verify`).send({ phone, code });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('OTP_EXPIRED');
  });
});

describe('registration', () => {
  it('requires consent', async () => {
    const registrationToken = await registrationTokenFor(nextPhone());
    const res = await api()
      .post(`${V1}/auth/register`)
      .send({
        registrationToken,
        name: 'No Consent',
        role: 'CITIZEN',
        consent: false,
        citizen: { localityId: world.villageId, address: 'Somewhere in the village' },
      });
    expect(res.status).toBe(400);
    expect(res.body.error.details.fields.consent).toBeTruthy();
  });

  it('creates a citizen with a localized locality and records consent', async () => {
    const { user, phone } = await registerCitizen(world);
    expect(user.role).toBe('CITIZEN');
    expect(user.language).toBe('MR');
    expect(user.citizenProfile.locality.name).toBe('पिंपळगाव');

    const row = await prisma.user.findUniqueOrThrow({ where: { phone: `91${phone}` } });
    expect(row.consentVersion).toBeTruthy();
    expect(row.consentAcceptedAt).toBeInstanceOf(Date);
    expect(row.phoneVerifiedAt).toBeInstanceOf(Date);
  });

  it('refuses a second account for the same number', async () => {
    const phone = nextPhone();
    const registrationToken = await registrationTokenFor(phone);
    const body = {
      registrationToken,
      name: 'First Person',
      role: 'CITIZEN',
      consent: true,
      citizen: { localityId: world.wardId, address: 'Flat 4, Shivaji Chowk' },
    };
    expect((await api().post(`${V1}/auth/register`).send(body)).status).toBe(201);
    const dup = await api().post(`${V1}/auth/register`).send(body);
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ACCOUNT_EXISTS');
  });

  it('signs a returning citizen straight in', async () => {
    const { phone } = await registerCitizen(world, 'Returning Citizen');
    await prisma.otpChallenge.deleteMany({}); // skip the resend gap
    const code = await requestOtp(phone);
    const res = await api().post(`${V1}/auth/otp/verify`).send({ phone, code });
    expect(res.body.status).toBe('AUTHENTICATED');
    expect(res.body.user.name).toBe('Returning Citizen');
  });
});

describe('sessions', () => {
  it('protects /auth/me', async () => {
    expect((await api().get(`${V1}/auth/me`)).status).toBe(401);
    expect((await api().get(`${V1}/auth/me`).set(bearer('not-a-token'))).status).toBe(401);
  });

  it('rotates refresh tokens and revokes the family when an old one is replayed', async () => {
    const { token, refreshToken } = await registerCitizen(world, 'Rotation Check');
    expect((await api().get(`${V1}/auth/me`).set(bearer(token))).status).toBe(200);

    const first = await api().post(`${V1}/auth/refresh`).send({ refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.refreshToken).not.toBe(refreshToken);

    // Replaying the used token looks like theft: the whole family is revoked.
    const replay = await api().post(`${V1}/auth/refresh`).send({ refreshToken });
    expect(replay.status).toBe(401);
    const afterReplay = await api().post(`${V1}/auth/refresh`).send({ refreshToken: first.body.refreshToken });
    expect(afterReplay.status).toBe(401);
  });

  it('logs out by revoking the refresh token', async () => {
    const { refreshToken } = await registerCitizen(world, 'Logout Check');
    expect((await api().post(`${V1}/auth/logout`).send({ refreshToken })).status).toBe(204);
    expect((await api().post(`${V1}/auth/refresh`).send({ refreshToken })).status).toBe(401);
  });

  it('rejects a disabled account even with a valid access token', async () => {
    const { token, user } = await registerCitizen(world, 'Disabled Later');
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    expect((await api().get(`${V1}/auth/me`).set(bearer(token))).status).toBe(401);
  });
});

describe('staff sign-in', () => {
  it('signs in with email and password and returns permissions', async () => {
    await createOfficeUser({ email: 'officer@office.test', permissions: ['complaints.view'] });
    const res = await api().post(`${V1}/auth/staff/login`).send({ email: 'OFFICER@office.test', password: STAFF_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.permissions).toEqual(['complaints.view']);
  });

  it('gives the same answer for an unknown email and a wrong password', async () => {
    await createOfficeUser({ email: 'known@office.test' });
    const unknown = await api().post(`${V1}/auth/staff/login`).send({ email: 'nobody@office.test', password: 'Whatever@123' });
    const wrong = await api().post(`${V1}/auth/staff/login`).send({ email: 'known@office.test', password: 'Whatever@123' });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.error).toEqual(wrong.body.error);
  });

  it('locks the account after five failed attempts', async () => {
    await createOfficeUser({ email: 'lockme@office.test' });
    for (let i = 0; i < 5; i++) {
      await api().post(`${V1}/auth/staff/login`).send({ email: 'lockme@office.test', password: 'Wrong@12345' });
    }
    const res = await api().post(`${V1}/auth/staff/login`).send({ email: 'lockme@office.test', password: STAFF_PASSWORD });
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('sends office accounts away from the OTP flow', async () => {
    const phone = nextPhone();
    await createOfficeUser({ email: 'phone.staff@office.test', phone: `91${phone}` });
    const code = await requestOtp(phone);
    const res = await api().post(`${V1}/auth/otp/verify`).send({ phone, code });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('USE_STAFF_LOGIN');
  });
});

describe('optional sign-in on public routes', () => {
  it('serves anonymous callers but asks a stale token to refresh', async () => {
    expect((await api().get(`${V1}/events`)).status).toBe(200);
    const res = await api().get(`${V1}/events`).set(bearer('expired.or.forged'));
    expect(res.status).toBe(401);
  });

  it('says how long to wait before another code', async () => {
    const phone = nextPhone();
    await requestOtp(phone);
    const res = await api().post(`${V1}/auth/otp/request`).send({ phone });
    expect(res.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
  });
});
