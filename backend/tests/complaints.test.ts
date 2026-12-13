import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import {
  api,
  bearer,
  createOfficeUser,
  registerCitizen,
  resetDb,
  seedWorld,
  staffToken,
  V1,
  type World,
} from './helpers.js';

let world: World;
let citizen: { token: string; user: { id: string } };
let neighbour: { token: string };
let admin: string;
let officer: string; // grievance officer: view + assign + update
let field: string; // field officer: update only, sees only assigned work
let fieldUserId: string;

const newComplaint = (overrides: Record<string, unknown> = {}) => ({
  categoryId: world.roadsCategoryId,
  title: 'Deep pothole near the bus stand',
  description: 'There is a deep pothole on the main road near the bus stand that fills with water and causes accidents.',
  localityId: world.villageId,
  landmark: 'Opposite the gram panchayat office',
  ...overrides,
});

beforeAll(async () => {
  await resetDb();
  world = await seedWorld();
  await createOfficeUser({ email: 'mla@office.test', role: 'ADMIN' });
  await createOfficeUser({
    email: 'grievance@office.test',
    permissions: ['complaints.view', 'complaints.assign', 'complaints.update'],
  });
  const f = await createOfficeUser({ email: 'field@office.test', permissions: ['complaints.update'], departmentId: world.departmentId });
  fieldUserId = f.id;
  [admin, officer, field] = await Promise.all([
    staffToken('mla@office.test'),
    staffToken('grievance@office.test'),
    staffToken('field@office.test'),
  ]);
  citizen = await registerCitizen(world, 'Sunita Waghmare');
  neighbour = await registerCitizen(world, 'Ramesh Pawar');
});
afterAll(() => prisma.$disconnect());

describe('filing a complaint', () => {
  it('validates the form with field-level errors', async () => {
    const res = await api()
      .post(`${V1}/complaints`)
      .set(bearer(citizen.token))
      .send(newComplaint({ description: 'Too short' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details.fields.description).toBeTruthy();
  });

  it('issues a tracking number and routes to the category department', async () => {
    const res = await api().post(`${V1}/complaints`).set(bearer(citizen.token)).send(newComplaint());
    expect(res.status).toBe(201);
    expect(res.body.trackingId).toMatch(/^GRV-\d{4}-\d{6}$/);
    expect(res.body.status).toBe('SUBMITTED');

    const row = await prisma.complaint.findUniqueOrThrow({ where: { trackingId: res.body.trackingId } });
    expect(row.departmentId).toBe(world.departmentId);
    expect(row.dueAt).toBeInstanceOf(Date);
  });

  it('numbers complaints sequentially', async () => {
    const a = await api().post(`${V1}/complaints`).set(bearer(citizen.token)).send(newComplaint());
    const b = await api().post(`${V1}/complaints`).set(bearer(citizen.token)).send(newComplaint());
    const seq = (id: string) => Number(id.split('-')[2]);
    expect(seq(b.body.trackingId)).toBe(seq(a.body.trackingId) + 1);
  });

  it('keeps complaints private to the citizen who filed them', async () => {
    const mine = await api().post(`${V1}/complaints`).set(bearer(citizen.token)).send(newComplaint());
    expect((await api().get(`${V1}/complaints/${mine.body.trackingId}`).set(bearer(citizen.token))).status).toBe(200);
    expect((await api().get(`${V1}/complaints/${mine.body.id}`).set(bearer(neighbour.token))).status).toBe(404);
  });

  it('does not let citizens reach the office API', async () => {
    expect((await api().get(`${V1}/admin/complaints`).set(bearer(citizen.token))).status).toBe(403);
  });
});

describe('office workflow', () => {
  let complaintId: string;

  beforeAll(async () => {
    const res = await api()
      .post(`${V1}/complaints`)
      .set(bearer(citizen.token))
      .send(newComplaint({ title: 'Water pipeline leaking for a week', categoryId: world.waterCategoryId }));
    complaintId = res.body.id;
  });

  it('lists with status counts for the office', async () => {
    const res = await api().get(`${V1}/admin/complaints?status=SUBMITTED`).set(bearer(officer));
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.statusCounts.SUBMITTED).toBe(res.body.total);
  });

  it('rejects a transition the workflow does not allow', async () => {
    const res = await api().post(`${V1}/admin/complaints/${complaintId}/status`).set(bearer(officer)).send({ status: 'RESOLVED', note: 'Fixed' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('hides unassigned complaints from a field officer', async () => {
    const list = await api().get(`${V1}/admin/complaints`).set(bearer(field));
    expect(list.status).toBe(200);
    expect(list.body.items.find((c: { id: string }) => c.id === complaintId)).toBeUndefined();
    expect((await api().get(`${V1}/admin/complaints/${complaintId}`).set(bearer(field))).status).toBe(404);
  });

  it('assigns to an officer and moves the complaint to Assigned', async () => {
    const res = await api().post(`${V1}/admin/complaints/${complaintId}/assign`).set(bearer(officer)).send({ assigneeId: fieldUserId });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ASSIGNED');
    expect(res.body.assignedTo.id).toBe(fieldUserId);
  });

  it('shows the assigned officer their queue and the allowed next steps', async () => {
    const list = await api().get(`${V1}/admin/complaints`).set(bearer(field));
    expect(list.body.items.map((c: { id: string }) => c.id)).toContain(complaintId);

    const detail = await api().get(`${V1}/admin/complaints/${complaintId}`).set(bearer(field));
    expect(detail.status).toBe(200);
    expect(detail.body.allowedTransitions).toEqual(expect.arrayContaining(['IN_PROGRESS', 'RESOLVED']));
  });

  it('does not let a field officer reassign', async () => {
    const res = await api().post(`${V1}/admin/complaints/${complaintId}/assign`).set(bearer(field)).send({ assigneeId: null });
    expect(res.status).toBe(403);
  });

  it('requires a note before resolving', async () => {
    expect(
      (await api().post(`${V1}/admin/complaints/${complaintId}/status`).set(bearer(field)).send({ status: 'IN_PROGRESS' })).status,
    ).toBe(200);
    const noNote = await api().post(`${V1}/admin/complaints/${complaintId}/status`).set(bearer(field)).send({ status: 'RESOLVED' });
    expect(noNote.status).toBe(400);
    expect(noNote.body.error.code).toBe('NOTE_REQUIRED');

    const ok = await api()
      .post(`${V1}/admin/complaints/${complaintId}/status`)
      .set(bearer(field))
      .send({ status: 'RESOLVED', note: 'The leaking joint was replaced by the water supply team on Tuesday.' });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('RESOLVED');
  });

  it('keeps internal notes away from the citizen', async () => {
    await api()
      .post(`${V1}/admin/complaints/${complaintId}/notes`)
      .set(bearer(officer))
      .send({ message: 'Contractor billed twice for this joint, check with accounts.', isPublic: false });

    const res = await api().get(`${V1}/complaints/${complaintId}`).set(bearer(citizen.token));
    const text = JSON.stringify(res.body);
    expect(text).toContain('leaking joint was replaced');
    expect(text).not.toContain('Contractor billed twice');
  });

  it('closes the complaint when the citizen rates the resolution', async () => {
    const res = await api().post(`${V1}/complaints/${complaintId}/feedback`).set(bearer(citizen.token)).send({ rating: 4, comment: 'Thank you' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CLOSED');

    const again = await api().post(`${V1}/complaints/${complaintId}/feedback`).set(bearer(citizen.token)).send({ rating: 5 });
    expect(again.status).toBe(409);
  });

  it('lets only the MLA reopen a closed complaint', async () => {
    const staff = await api().post(`${V1}/admin/complaints/${complaintId}/status`).set(bearer(officer)).send({ status: 'UNDER_REVIEW', note: 'Citizen called again' });
    expect(staff.status).toBe(409);

    const mla = await api().post(`${V1}/admin/complaints/${complaintId}/status`).set(bearer(admin)).send({ status: 'UNDER_REVIEW', note: 'Citizen reports the leak is back' });
    expect(mla.status).toBe(200);
    expect(mla.body.status).toBe('UNDER_REVIEW');
  });

  it('writes an audit trail for office actions', async () => {
    const rows = await prisma.auditLog.findMany({ where: { entityId: complaintId } });
    const actions = rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining([expect.stringMatching(/assign/), expect.stringMatching(/status/)]));
  });
});

describe('reassignment details', () => {
  it('keeps work in progress when only the department changes, and words it once', async () => {
    const filed = await api().post(`${V1}/complaints`).set(bearer(citizen.token)).send(newComplaint({ title: 'Broken culvert on the school road' }));
    const id = filed.body.id;
    await api().post(`${V1}/admin/complaints/${id}/assign`).set(bearer(officer)).send({ assigneeId: fieldUserId });
    await api().post(`${V1}/admin/complaints/${id}/status`).set(bearer(field)).send({ status: 'IN_PROGRESS' });

    const moved = await api().post(`${V1}/admin/complaints/${id}/assign`).set(bearer(officer)).send({ departmentId: world.departmentId });
    expect(moved.status).toBe(200);
    expect(moved.body.status).toBe('IN_PROGRESS');

    const view = await api().get(`${V1}/complaints/${id}`).set(bearer(citizen.token));
    const text = JSON.stringify(view.body);
    expect(text).toContain('assigned to the Public Works Department for action');
    expect(text).not.toMatch(/Department department/i);
  });

  it('audits notes', async () => {
    const filed = await api().post(`${V1}/complaints`).set(bearer(citizen.token)).send(newComplaint({ title: 'Streetlight pole leaning dangerously' }));
    await api().post(`${V1}/admin/complaints/${filed.body.id}/notes`).set(bearer(officer)).send({ message: 'Spoke to MSEDCL lineman', isPublic: false });
    const rows = await prisma.auditLog.findMany({ where: { entityId: filed.body.id, action: 'complaint.note_added' } });
    expect(rows).toHaveLength(1);
  });
});
