import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import {
  api,
  bearer,
  createOfficeUser,
  daysFromNow,
  registerCitizen,
  resetDb,
  seedWorld,
  staffToken,
  V1,
  type World,
} from './helpers.js';

let world: World;
let admin: string;
let frontOffice: string;
let editor: string; // schemes.manage only
let verifier: string; // schemes.verify
let analyst: string; // reports.view + reports.export

beforeAll(async () => {
  await resetDb();
  world = await seedWorld();
  await Promise.all([
    createOfficeUser({ email: 'mla@office.test', role: 'ADMIN' }),
    createOfficeUser({ email: 'front@office.test', permissions: ['appointments.manage'] }),
    createOfficeUser({ email: 'editor@office.test', permissions: ['schemes.manage'] }),
    createOfficeUser({ email: 'verifier@office.test', permissions: ['schemes.manage', 'schemes.verify'] }),
    createOfficeUser({ email: 'analyst@office.test', permissions: ['reports.view', 'reports.export'] }),
  ]);
  [admin, frontOffice, editor, verifier, analyst] = await Promise.all(
    ['mla', 'front', 'editor', 'verifier', 'analyst'].map((n) => staffToken(`${n}@office.test`)),
  );
});
afterAll(() => prisma.$disconnect());

describe('access control', () => {
  it('keeps staff management with the MLA account', async () => {
    expect((await api().get(`${V1}/admin/staff`).set(bearer(analyst))).status).toBe(403);
    const res = await api().get(`${V1}/admin/staff`).set(bearer(admin));
    expect(res.status).toBe(200);
  });

  it('gates each office module by permission', async () => {
    expect((await api().get(`${V1}/admin/appointments`).set(bearer(editor))).status).toBe(403);
    expect((await api().get(`${V1}/admin/audit-logs`).set(bearer(frontOffice))).status).toBe(403);
    expect((await api().get(`${V1}/admin/complaints`).set(bearer(frontOffice))).status).toBe(403);
    expect((await api().get(`${V1}/admin/appointments`).set(bearer(frontOffice))).status).toBe(200);
  });

  it('lets the MLA create staff with a one-time password that works once', async () => {
    const res = await api()
      .post(`${V1}/admin/staff`)
      .set(bearer(admin))
      .send({ name: 'New Officer', email: 'new.officer@office.test', designation: 'Clerk', permissions: ['complaints.view'] });
    expect(res.status).toBe(201);
    expect(res.body.temporaryPassword).toMatch(/^JS-/);

    const login = await api().post(`${V1}/auth/staff/login`).send({ email: 'new.officer@office.test', password: res.body.temporaryPassword });
    expect(login.status).toBe(200);
    expect(login.body.user.permissions).toEqual(['complaints.view']);
  });

  it('rejects unknown permission strings', async () => {
    const res = await api()
      .post(`${V1}/admin/staff`)
      .set(bearer(admin))
      .send({ name: 'Bad Perms', email: 'bad.perms@office.test', permissions: ['everything.all'] });
    expect(res.status).toBe(400);
  });
});

describe('scheme verification', () => {
  const scheme = {
    title: 'Mukhyamantri Majhi Ladki Bahin Yojana',
    summary: 'Monthly financial assistance for eligible women in Maharashtra.',
    description: 'Eligible women aged 21 to 65 from families with annual income below ₹2.5 lakh receive monthly assistance by direct benefit transfer.',
    category: 'Women and child',
    level: 'STATE',
    department: 'Women and Child Development Department, Government of Maharashtra',
    eligibility: ['Resident of Maharashtra', 'Aged 21 to 65 years'],
    documentsRequired: ['Aadhaar card', 'Income certificate'],
    applicationProcess: 'Apply through the official portal or at the nearest anganwadi centre.',
    officialUrl: 'https://ladakibahin.maharashtra.gov.in',
  };

  it('keeps unverified schemes off the public list', async () => {
    const created = await api().post(`${V1}/admin/schemes`).set(bearer(editor)).send(scheme);
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('DRAFT');

    await api().post(`${V1}/admin/schemes/${created.body.id}/submit`).set(bearer(editor));
    expect((await api().post(`${V1}/admin/schemes/${created.body.id}/verify`).set(bearer(editor))).status).toBe(403);

    const before = await api().get(`${V1}/schemes`);
    expect(before.body.items.map((s: { id: string }) => s.id)).not.toContain(created.body.id);

    const verified = await api().post(`${V1}/admin/schemes/${created.body.id}/verify`).set(bearer(verifier));
    expect(verified.status).toBe(200);
    expect(verified.body.status).toBe('PUBLISHED');

    const after = await api().get(`${V1}/schemes`);
    expect(after.body.items.map((s: { id: string }) => s.id)).toContain(created.body.id);
    expect(after.body.disclaimer).toBeTruthy();
  });

  it('sends a published scheme back for verification when a non-verifier edits it', async () => {
    const created = await api().post(`${V1}/admin/schemes`).set(bearer(verifier)).send({ ...scheme, title: 'PM Kisan Samman Nidhi' });
    await api().post(`${V1}/admin/schemes/${created.body.id}/verify`).set(bearer(verifier));

    const edited = await api()
      .put(`${V1}/admin/schemes/${created.body.id}`)
      .set(bearer(editor))
      .send({ ...scheme, title: 'PM Kisan Samman Nidhi', summary: 'Income support of ₹6,000 a year for landholding farmer families.' });
    expect(edited.status).toBe(200);
    expect(edited.body.status).toBe('PENDING_APPROVAL');
  });
});

describe('appointments', () => {
  let citizen: { token: string };
  let slotId: string;

  beforeAll(async () => {
    citizen = await registerCitizen(world, 'Appointment Citizen');
  });

  it('creates weekly office-hour slots in IST', async () => {
    const res = await api()
      .post(`${V1}/admin/appointment-slots/bulk`)
      .set(bearer(frontOffice))
      .send({
        fromDate: daysFromNow(1),
        toDate: daysFromNow(14),
        weekdays: [1, 3, 5],
        startTime: '10:00',
        endTime: '12:00',
        durationMinutes: 30,
        capacity: 1,
        location: 'MLA Office, ground floor',
      });
    expect(res.status).toBe(201);
    expect(res.body.created).toBeGreaterThanOrEqual(16); // at least 4 days × 4 slots

    const slots = await api().get(`${V1}/appointments/slots`).set(bearer(citizen.token));
    expect(slots.body.items.length).toBeGreaterThan(0);
    const first = new Date(slots.body.items[0].startsAt);
    // 10:00 IST is 04:30 UTC.
    expect(first.getUTCHours() * 60 + first.getUTCMinutes()).toBe(4 * 60 + 30);
    slotId = slots.body.items[0].id;
  });

  it('books a slot and refuses a full one', async () => {
    const body = { reason: 'GRIEVANCE_FOLLOW_UP', purpose: 'Follow up on the water pipeline complaint in our lane.', preferredDate: daysFromNow(1), slotId };
    const res = await api().post(`${V1}/appointments`).set(bearer(citizen.token)).send(body);
    expect(res.status).toBe(201);
    expect(res.body.referenceNo).toMatch(/^APT-\d{4}-\d{5}$/);

    const other = await registerCitizen(world, 'Second Citizen');
    const full = await api().post(`${V1}/appointments`).set(bearer(other.token)).send(body);
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe('SLOT_FULL');
  });

  it('limits a citizen to three open requests', async () => {
    const body = { reason: 'PERSONAL_MEETING', purpose: 'Discuss a road widening proposal for the ward.', preferredDate: daysFromNow(5) };
    await api().post(`${V1}/appointments`).set(bearer(citizen.token)).send(body);
    await api().post(`${V1}/appointments`).set(bearer(citizen.token)).send(body);
    const fourth = await api().post(`${V1}/appointments`).set(bearer(citizen.token)).send(body);
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.code).toBe('TOO_MANY_ACTIVE');
  });

  it('lets the front office confirm and the citizen see it', async () => {
    const list = await api().get(`${V1}/admin/appointments?status=REQUESTED`).set(bearer(frontOffice));
    const id = list.body.items[0].id;
    const scheduledAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const res = await api()
      .post(`${V1}/admin/appointments/${id}/confirm`)
      .set(bearer(frontOffice))
      .send({ scheduledAt, location: 'MLA Office, meeting room 2', officeNote: 'Please bring your complaint receipt.' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONFIRMED');

    const again = await api().post(`${V1}/admin/appointments/${id}/confirm`).set(bearer(frontOffice)).send({ scheduledAt, location: 'MLA Office' });
    expect(again.status).toBe(409);

    const notes = await api().get(`${V1}/notifications`).set(bearer(citizen.token));
    expect(notes.body.items.some((n: { type: string }) => n.type === 'APPOINTMENT_UPDATE')).toBe(true);
  });
});

describe('reports and exports', () => {
  it('exports complaints as a real Excel workbook', async () => {
    const res = await api()
      .get(`${V1}/admin/reports/export/complaints.xlsx`)
      .set(bearer(analyst))
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename=.*\.xlsx/);
    expect((res.body as Buffer).subarray(0, 2).toString()).toBe('PK'); // xlsx is a zip
  });

  it('exports a PDF summary', async () => {
    const res = await api()
      .get(`${V1}/admin/reports/export/summary.pdf`)
      .set(bearer(analyst))
      .buffer(true)
      .parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('refuses exports without the export permission', async () => {
    expect((await api().get(`${V1}/admin/reports/export/complaints.xlsx`).set(bearer(frontOffice))).status).toBe(403);
  });
});

describe('DPDP rights', () => {
  it('exports the citizen’s own data', async () => {
    const c = await registerCitizen(world, 'Export Me');
    const res = await api().get(`${V1}/me/export`).set(bearer(c.token));
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain('Export Me');
  });

  it('anonymises the account on deletion and keeps the public record', async () => {
    const c = await registerCitizen(world, 'Delete Me');
    await api()
      .post(`${V1}/complaints`)
      .set(bearer(c.token))
      .send({
        categoryId: world.roadsCategoryId,
        title: 'Streetlight not working',
        description: 'The streetlight outside the school has not worked for two weeks, the road is dark at night.',
        localityId: world.villageId,
        address: 'House 7, Mali Ali, Pimpalgaon',
      });

    expect((await api().delete(`${V1}/me`).set(bearer(c.token)).send({ confirm: 'yes' })).status).toBe(400);
    const res = await api().delete(`${V1}/me`).set(bearer(c.token)).send({ confirm: 'DELETE' });
    expect(res.status).toBe(200);

    const row = await prisma.user.findUniqueOrThrow({ where: { id: c.user.id }, include: { citizenProfile: true } });
    expect(row).toMatchObject({ name: 'Deleted user', phone: null, isActive: false });
    expect(row.citizenProfile).toBeNull();
    expect(await prisma.complaint.count({ where: { citizenId: c.user.id } })).toBe(1);
    const kept = await prisma.complaint.findFirstOrThrow({ where: { citizenId: c.user.id } });
    expect(kept.address).toBeNull();
    expect((await api().get(`${V1}/auth/me`).set(bearer(c.token))).status).toBe(401);
  });
});

describe('office workflow guards', () => {
  it('does not create the same slots twice', async () => {
    const pattern = {
      fromDate: daysFromNow(20),
      toDate: daysFromNow(27),
      weekdays: [2, 4],
      startTime: '15:00',
      endTime: '16:00',
      durationMinutes: 30,
      capacity: 2,
      location: 'MLA Office, ground floor',
    };
    expect((await api().post(`${V1}/admin/appointment-slots/bulk`).set(bearer(frontOffice)).send(pattern)).status).toBe(201);
    const again = await api().post(`${V1}/admin/appointment-slots/bulk`).set(bearer(frontOffice)).send(pattern);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('SLOTS_EXIST');
  });

  it('only reschedules appointments that were given a time', async () => {
    const c = await registerCitizen(world, 'Reschedule Check');
    const req = await api()
      .post(`${V1}/appointments`)
      .set(bearer(c.token))
      .send({ reason: 'OTHER', purpose: 'Request for a recommendation letter for a scholarship.', preferredDate: daysFromNow(4) });
    const res = await api()
      .post(`${V1}/admin/appointments/${req.body.id}/reschedule`)
      .set(bearer(frontOffice))
      .send({ scheduledAt: new Date(Date.now() + 5 * 86_400_000).toISOString(), location: 'MLA Office', officeNote: 'Moved to Friday' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_CONFIRMED');
  });

  it('refuses to publish an announcement that has already expired', async () => {
    const created = await api()
      .post(`${V1}/admin/announcements`)
      .set(bearer(admin))
      .send({ type: 'NOTICE', title: 'Water cut on Sunday', body: 'Water supply will be off on Sunday for pipeline repairs.', audience: 'ALL', expiresAt: daysFromNow(-1) });
    expect(created.status).toBe(201);
    const res = await api().post(`${V1}/admin/announcements/${created.body.id}/publish`).set(bearer(admin));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EXPIRED');
  });

  it('names export files with the IST date', async () => {
    const res = await api().get(`${V1}/admin/reports/export/complaints.xlsx`).set(bearer(analyst));
    const ist = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
    expect(res.headers['content-disposition']).toContain(ist);
  });
});
