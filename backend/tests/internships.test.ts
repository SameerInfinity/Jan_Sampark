import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import {
  api,
  bearer,
  createOfficeUser,
  daysFromNow,
  registerCitizen,
  registerStudent,
  resetDb,
  seedWorld,
  staffToken,
  V1,
  type World,
} from './helpers.js';

let world: World;
let coordinator: string;
let comms: string;
let student: { token: string };
let secondStudent: { token: string };
let citizen: { token: string };
let internshipId: string;

const internshipBody = (overrides: Record<string, unknown> = {}) => ({
  title: 'Constituency data analysis intern',
  department: 'MLA Office — Planning cell',
  description: 'Work with the planning cell to analyse grievance data, village needs and scheme coverage across the constituency.',
  responsibilities: ['Clean and analyse grievance data', 'Prepare ward-wise summaries'],
  eligibility: 'Students in the second year or above of any degree',
  skillsRequired: ['Excel', 'SQL'],
  location: 'MLA Office, Sahyadri Nagar',
  mode: 'HYBRID',
  durationWeeks: 8,
  stipend: 5000,
  openings: 1,
  applicationDeadline: daysFromNow(14),
  status: 'OPEN',
  ...overrides,
});

beforeAll(async () => {
  await resetDb();
  world = await seedWorld();
  await createOfficeUser({
    email: 'coordinator@office.test',
    permissions: ['internships.manage', 'applications.review', 'certificates.issue'],
  });
  await createOfficeUser({ email: 'comms@office.test', permissions: ['announcements.create'] });
  [coordinator, comms] = await Promise.all([staffToken('coordinator@office.test'), staffToken('comms@office.test')]);
  student = await registerStudent('Aditya Joshi');
  secondStudent = await registerStudent('Pooja Kulkarni');
  citizen = await registerCitizen(world, 'Citizen Without Profile');
});
afterAll(() => prisma.$disconnect());

describe('postings', () => {
  it('only lets internship staff create postings', async () => {
    expect((await api().post(`${V1}/admin/internships`).set(bearer(comms)).send(internshipBody())).status).toBe(403);
    const res = await api().post(`${V1}/admin/internships`).set(bearer(coordinator)).send(internshipBody());
    expect(res.status).toBe(201);
    internshipId = res.body.id;
  });

  it('shows open postings publicly and hides drafts', async () => {
    const draft = await api().post(`${V1}/admin/internships`).set(bearer(coordinator)).send(internshipBody({ title: 'Draft posting not ready', status: 'DRAFT' }));
    const list = await api().get(`${V1}/internships`);
    expect(list.status).toBe(200);
    const ids = list.body.items.map((i: { id: string }) => i.id);
    expect(ids).toContain(internshipId);
    expect(ids).not.toContain(draft.body.id);
    expect((await api().get(`${V1}/internships/${draft.body.id}`)).status).toBe(404);
  });
});

describe('applications through to a verified certificate', () => {
  let applicationId: string;

  it('lets only students apply, once', async () => {
    expect((await api().post(`${V1}/internships/${internshipId}/apply`).set(bearer(citizen.token)).send({})).status).toBe(403);

    const res = await api()
      .post(`${V1}/internships/${internshipId}/apply`)
      .set(bearer(student.token))
      .send({ coverLetter: 'I want to learn how a constituency office uses data.' });
    expect(res.status).toBe(201);
    expect(res.body.referenceNo).toMatch(/^APP-\d{4}-\d{5}$/);
    expect(res.body.status).toBe('APPLIED');
    applicationId = res.body.id;

    const dup = await api().post(`${V1}/internships/${internshipId}/apply`).set(bearer(student.token)).send({});
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_APPLIED');
  });

  it('enforces the review workflow', async () => {
    const skip = await api().post(`${V1}/admin/applications/${applicationId}/status`).set(bearer(coordinator)).send({ status: 'SELECTED' });
    expect(skip.status).toBe(409);

    for (const status of ['SHORTLISTED', 'SELECTED'] as const) {
      const res = await api()
        .post(`${V1}/admin/applications/${applicationId}/status`)
        .set(bearer(coordinator))
        .send({ status, message: `Moved to ${status.toLowerCase()}`, reviewerNote: 'Strong SQL test' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe(status);
    }
  });

  it('does not select more students than there are openings', async () => {
    const other = await api().post(`${V1}/internships/${internshipId}/apply`).set(bearer(secondStudent.token)).send({});
    await api().post(`${V1}/admin/applications/${other.body.id}/status`).set(bearer(coordinator)).send({ status: 'SHORTLISTED' });
    const res = await api().post(`${V1}/admin/applications/${other.body.id}/status`).set(bearer(coordinator)).send({ status: 'SELECTED' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OPENINGS_FILLED');
  });

  it('keeps reviewer notes out of the student view', async () => {
    const res = await api().get(`${V1}/applications/${applicationId}`).set(bearer(student.token));
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('Strong SQL test');
  });

  it('runs the placement: offer, accept, start, complete', async () => {
    const offer = await api()
      .post(`${V1}/admin/applications/${applicationId}/placement`)
      .set(bearer(coordinator))
      .send({ joiningDate: daysFromNow(3), mentorName: 'Priya Jadhav', reportingLocation: 'MLA Office, first floor' });
    expect(offer.status).toBe(200);

    expect((await api().post(`${V1}/admin/applications/${applicationId}/placement/start`).set(bearer(coordinator))).status).toBe(409);

    const accept = await api().post(`${V1}/applications/${applicationId}/placement/respond`).set(bearer(student.token)).send({ accept: true });
    expect(accept.status).toBe(200);

    expect((await api().post(`${V1}/admin/applications/${applicationId}/placement/start`).set(bearer(coordinator))).status).toBe(200);
    const done = await api()
      .post(`${V1}/admin/applications/${applicationId}/complete`)
      .set(bearer(coordinator))
      .send({ performanceNote: 'Delivered the ward-wise dashboard on time.' });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('COMPLETED');
  });

  it('issues a certificate anyone can verify, and revocation shows up', async () => {
    const issued = await api().post(`${V1}/admin/applications/${applicationId}/certificate`).set(bearer(coordinator));
    expect(issued.status).toBe(201);
    const { certificateNo, verificationCode } = issued.body.certificate;
    expect(certificateNo).toMatch(/^CERT-\d{4}-\d{5}$/);

    const verify = await api().get(`${V1}/public/certificates/verify/${verificationCode.toLowerCase()}`);
    expect(verify.status).toBe(200);
    expect(verify.body).toMatchObject({ valid: true, status: 'VALID', certificateNo, studentName: 'Aditya Joshi' });

    const certs = await api().get(`${V1}/certificates`).set(bearer(student.token));
    expect(certs.body.items?.[0]?.certificateNo ?? certs.body[0]?.certificateNo).toBe(certificateNo);

    const dup = await api().post(`${V1}/admin/applications/${applicationId}/certificate`).set(bearer(coordinator));
    expect(dup.status).toBe(409);

    await api().post(`${V1}/admin/applications/${applicationId}/certificate/revoke`).set(bearer(coordinator)).send({ reason: 'Issued with a wrong date' });
    const revoked = await api().get(`${V1}/public/certificates/verify/${verificationCode}`);
    expect(revoked.body).toMatchObject({ valid: false, status: 'REVOKED' });

    expect((await api().get(`${V1}/public/certificates/verify/NOSUCHCODE`)).status).toBe(404);
  });

  it('serves the certificate PDF to the student through a signed link', async () => {
    const cert = await prisma.certificate.findFirstOrThrow({ include: { file: true } });
    expect(cert.file?.mimeType).toBe('application/pdf');

    const meta = await api().get(`${V1}/files/${cert.fileId}`).set(bearer(student.token));
    expect(meta.status).toBe(200);
    const url = new URL(meta.body.url, 'http://api.test');
    const pdf = await api().get(url.pathname + url.search).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(pdf.status).toBe(200);
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

    // Another student cannot open it, and a tampered token is refused.
    expect((await api().get(`${V1}/files/${cert.fileId}`).set(bearer(secondStudent.token))).status).toBe(404);
    expect((await api().get(`${url.pathname}?token=${url.searchParams.get('token')}x`)).status).toBe(403);
  });
});

describe('withdrawal', () => {
  it('lets a student withdraw an application under review, then reapply', async () => {
    const posting = await api().post(`${V1}/admin/internships`).set(bearer(coordinator)).send(internshipBody({ title: 'Field survey intern', openings: 5 }));
    const applied = await api().post(`${V1}/internships/${posting.body.id}/apply`).set(bearer(secondStudent.token)).send({});
    const withdrawn = await api().post(`${V1}/applications/${applied.body.id}/withdraw`).set(bearer(secondStudent.token));
    expect(withdrawn.body.status).toBe('WITHDRAWN');

    const again = await api().post(`${V1}/internships/${posting.body.id}/apply`).set(bearer(secondStudent.token)).send({});
    expect(again.status).toBe(201);
    expect(again.body.referenceNo).toBe(applied.body.referenceNo);
  });
});

describe('placement dates', () => {
  it('will not complete an internship that has not started, and starting early sets the real joining date', async () => {
    const posting = await api().post(`${V1}/admin/internships`).set(bearer(coordinator)).send(internshipBody({ title: 'Ward survey intern', openings: 3 }));
    const s = await registerStudent('Sneha Patil');
    const app = await api().post(`${V1}/internships/${posting.body.id}/apply`).set(bearer(s.token)).send({});
    const id = app.body.id;
    await api().post(`${V1}/admin/applications/${id}/status`).set(bearer(coordinator)).send({ status: 'SHORTLISTED' });
    await api().post(`${V1}/admin/applications/${id}/status`).set(bearer(coordinator)).send({ status: 'SELECTED' });
    await api().post(`${V1}/admin/applications/${id}/placement`).set(bearer(coordinator)).send({ joiningDate: daysFromNow(10) });
    await api().post(`${V1}/applications/${id}/placement/respond`).set(bearer(s.token)).send({ accept: true });

    const early = await api().post(`${V1}/admin/applications/${id}/complete`).set(bearer(coordinator)).send({});
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('NOT_STARTED');

    const started = await api().post(`${V1}/admin/applications/${id}/placement/start`).set(bearer(coordinator));
    expect(new Date(started.body.placement.joiningDate).getTime()).toBeLessThanOrEqual(Date.now());

    const done = await api().post(`${V1}/admin/applications/${id}/complete`).set(bearer(coordinator)).send({ performanceNote: 'Thorough and punctual.' });
    expect(done.status).toBe(200);
    expect(done.body.placement.performanceNote).toBe('Thorough and punctual.');
    const own = await api().get(`${V1}/applications/${id}`).set(bearer(s.token));
    expect(JSON.stringify(own.body)).not.toContain('Thorough and punctual');
  });

  it('tells the student when a certificate is revoked', async () => {
    const notes = await api().get(`${V1}/notifications`).set(bearer(student.token));
    expect(notes.body.items.some((n: { title: string }) => n.title === 'Certificate withdrawn')).toBe(true);
  });
});

describe('openings', () => {
  it('frees the seat when a selected student declines the offer', async () => {
    const posting = await api().post(`${V1}/admin/internships`).set(bearer(coordinator)).send(internshipBody({ title: 'Single seat intern', openings: 1 }));
    const [a, b] = [await registerStudent('Rohit Deshmukh'), await registerStudent('Kavya Bhosale')];
    const appA = await api().post(`${V1}/internships/${posting.body.id}/apply`).set(bearer(a.token)).send({});
    const appB = await api().post(`${V1}/internships/${posting.body.id}/apply`).set(bearer(b.token)).send({});
    for (const id of [appA.body.id, appB.body.id]) {
      await api().post(`${V1}/admin/applications/${id}/status`).set(bearer(coordinator)).send({ status: 'SHORTLISTED' });
    }
    await api().post(`${V1}/admin/applications/${appA.body.id}/status`).set(bearer(coordinator)).send({ status: 'SELECTED' });
    expect((await api().post(`${V1}/admin/applications/${appB.body.id}/status`).set(bearer(coordinator)).send({ status: 'SELECTED' })).status).toBe(409);

    await api().post(`${V1}/admin/applications/${appA.body.id}/placement`).set(bearer(coordinator)).send({ joiningDate: daysFromNow(7) });
    await api().post(`${V1}/applications/${appA.body.id}/placement/respond`).set(bearer(a.token)).send({ accept: false });
    expect((await api().post(`${V1}/admin/applications/${appB.body.id}/status`).set(bearer(coordinator)).send({ status: 'SELECTED' })).status).toBe(200);
  });
});
