import request from 'supertest';
import bcrypt from 'bcryptjs';
import { expect } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import type { Permission } from '../src/lib/permissions.js';

export const app = createApp();
export const api = () => request(app);
export const V1 = '/api/v1';

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Empties every table except Prisma's migration history. */
export async function resetDb() {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  await prisma.$executeRawUnsafe(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(', ')} CASCADE`);
}

// ── Reference data ──────────────────────────────────────────────────────────

export interface World {
  constituencyId: string;
  villageId: string;
  wardId: string;
  departmentId: string;
  roadsCategoryId: string;
  waterCategoryId: string;
}

export async function seedWorld(): Promise<World> {
  const constituency = await prisma.constituency.create({
    data: { code: 'AC-TEST', name: 'Test Nagar', district: 'Pune' },
  });
  const [village, ward] = await Promise.all([
    prisma.locality.create({ data: { constituencyId: constituency.id, type: 'VILLAGE', name: 'Pimpalgaon', nameMr: 'पिंपळगाव' } }),
    prisma.locality.create({ data: { constituencyId: constituency.id, type: 'WARD', name: 'Ward 3 – Shivaji Chowk' } }),
  ]);
  const department = await prisma.department.create({ data: { name: 'Public Works Department' } });
  const [roads, water] = await Promise.all([
    prisma.complaintCategory.create({
      data: { slug: 'roads', name: 'Roads and potholes', slaDays: 7, defaultDepartmentId: department.id },
    }),
    prisma.complaintCategory.create({ data: { slug: 'water', name: 'Water supply', slaDays: 3 } }),
  ]);
  return {
    constituencyId: constituency.id,
    villageId: village.id,
    wardId: ward.id,
    departmentId: department.id,
    roadsCategoryId: roads.id,
    waterCategoryId: water.id,
  };
}

// ── Office accounts ─────────────────────────────────────────────────────────

export const STAFF_PASSWORD = 'Office@12345';
let cachedHash: string | undefined;
const passwordHash = async () => (cachedHash ??= await bcrypt.hash(STAFF_PASSWORD, 4));

export async function createOfficeUser(opts: {
  email: string;
  role?: 'ADMIN' | 'STAFF';
  permissions?: Permission[];
  departmentId?: string;
  phone?: string;
}) {
  return prisma.user.create({
    data: {
      role: opts.role ?? 'STAFF',
      name: opts.email.split('@')[0]!.replace('.', ' '),
      email: opts.email,
      phone: opts.phone,
      passwordHash: await passwordHash(),
      permissions: opts.permissions ?? [],
      departmentId: opts.departmentId,
      designation: opts.role === 'ADMIN' ? 'MLA' : 'Officer',
    },
  });
}

export async function staffToken(email: string, password = STAFF_PASSWORD) {
  const res = await api().post(`${V1}/auth/staff/login`).send({ email, password });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.accessToken as string;
}

// ── Citizens and students (OTP flow) ────────────────────────────────────────

let phoneCounter = 0;
/** A fresh valid mobile number for each call: 9 + 9 digits. */
export const nextPhone = () => `9${String(800_000_000 + ++phoneCounter).padStart(9, '0')}`;

export async function requestOtp(phone: string) {
  const res = await api().post(`${V1}/auth/otp/request`).send({ phone });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.devCode as string;
}

export async function registrationTokenFor(phone: string) {
  const code = await requestOtp(phone);
  const res = await api().post(`${V1}/auth/otp/verify`).send({ phone, code });
  expect(res.body.status).toBe('REGISTRATION_REQUIRED');
  return res.body.registrationToken as string;
}

export async function registerCitizen(world: World, name = 'Sunita Waghmare') {
  const phone = nextPhone();
  const registrationToken = await registrationTokenFor(phone);
  const res = await api()
    .post(`${V1}/auth/register`)
    .send({
      registrationToken,
      name,
      role: 'CITIZEN',
      language: 'MR',
      consent: true,
      citizen: { localityId: world.villageId, address: 'House 12, Main Road, Pimpalgaon', pincode: '411045' },
    });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return { phone, token: res.body.accessToken as string, refreshToken: res.body.refreshToken as string, user: res.body.user };
}

export async function registerStudent(name = 'Aditya Joshi') {
  const phone = nextPhone();
  const registrationToken = await registrationTokenFor(phone);
  const res = await api()
    .post(`${V1}/auth/register`)
    .send({
      registrationToken,
      name,
      role: 'STUDENT',
      consent: true,
      student: {
        email: `${name.toLowerCase().replace(/\s+/g, '.')}@college.test`,
        institution: 'Savitribai Phule Pune University',
        course: 'B.E. Computer Engineering',
        qualification: 'Undergraduate',
        yearOfStudy: 3,
        technicalSkills: ['TypeScript', 'SQL'],
        softSkills: ['Communication'],
        interests: ['Governance'],
      },
    });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return { phone, token: res.body.accessToken as string, user: res.body.user };
}

export const daysFromNow = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
