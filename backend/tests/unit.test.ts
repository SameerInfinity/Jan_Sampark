import { describe, expect, it } from 'vitest';
import { indianPhone } from '../src/lib/validation.js';
import { allowedTransitions, canTransition, COMPLAINT_TRANSITIONS, requiresNote } from '../src/modules/complaints/complaint.workflow.js';
import { APPLICATION_TRANSITIONS, canMoveApplication, WITHDRAWABLE } from '../src/modules/internships/application.workflow.js';
import { ALL_PERMISSIONS, PERMISSION_GROUPS, STAFF_PRESETS } from '../src/lib/permissions.js';
import { applicationStatusLabel, complaintStatusLabel, formatDateTime, message, templates, type MessageKey } from '../src/lib/messages.js';
import { generateCertificatePdf } from '../src/services/pdf.service.js';

describe('phone numbers', () => {
  const parse = (v: string) => indianPhone.safeParse(v);

  it.each([
    ['9876543210', '919876543210'],
    ['+91 98765 43210', '919876543210'],
    ['098765-43210', '919876543210'],
    ['(+91) 98765-43210', '919876543210'],
  ])('normalises %s', (input, expected) => {
    expect(parse(input)).toMatchObject({ success: true, data: expected });
  });

  it.each(['12345', '5876543210', '91987654321', 'abcdefghij', ''])('rejects %s', (input) => {
    expect(parse(input).success).toBe(false);
  });
});

describe('complaint workflow', () => {
  it('never lets staff leave Closed, but the MLA can reopen', () => {
    expect(allowedTransitions('CLOSED', 'STAFF')).toEqual([]);
    expect(canTransition('CLOSED', 'UNDER_REVIEW', 'ADMIN')).toBe(true);
  });

  it('does not allow skipping straight from Submitted to Resolved', () => {
    expect(canTransition('SUBMITTED', 'RESOLVED', 'ADMIN')).toBe(false);
  });

  it('has no self-transitions', () => {
    for (const [from, to] of Object.entries(COMPLAINT_TRANSITIONS)) expect(to).not.toContain(from);
  });

  it('asks for a note whenever the citizen needs an explanation', () => {
    expect(requiresNote('IN_PROGRESS', 'RESOLVED')).toBe(true);
    expect(requiresNote('SUBMITTED', 'CLOSED')).toBe(true);
    expect(requiresNote('RESOLVED', 'IN_PROGRESS')).toBe(true);
    expect(requiresNote('RESOLVED', 'CLOSED')).toBe(false);
    expect(requiresNote('SUBMITTED', 'UNDER_REVIEW')).toBe(false);
  });
});

describe('application workflow', () => {
  it('only reaches Completed through a placement, never by decision', () => {
    for (const to of Object.values(APPLICATION_TRANSITIONS)) expect(to).not.toContain('COMPLETED');
  });

  it('treats Completed and Withdrawn as final', () => {
    expect(APPLICATION_TRANSITIONS.COMPLETED).toEqual([]);
    expect(APPLICATION_TRANSITIONS.WITHDRAWN).toEqual([]);
  });

  it('does not allow withdrawing after selection', () => {
    expect(WITHDRAWABLE).not.toContain('SELECTED');
    expect(canMoveApplication('APPLIED', 'SELECTED')).toBe(false);
  });
});

describe('permissions', () => {
  it('describes every permission exactly once for the staff editor', () => {
    const described = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.key));
    expect(new Set(described).size).toBe(described.length);
    expect([...described].sort()).toEqual([...ALL_PERMISSIONS].sort());
  });

  it('builds presets only from known permissions', () => {
    for (const preset of STAFF_PRESETS) for (const p of preset.permissions) expect(ALL_PERMISSIONS).toContain(p);
  });
});

describe('translations', () => {
  const langs = ['en', 'hi', 'mr'] as const;

  it('labels every status in all three languages', () => {
    for (const table of [complaintStatusLabel, applicationStatusLabel]) {
      for (const labels of Object.values(table)) for (const l of langs) expect(labels[l]?.trim()).toBeTruthy();
    }
  });

  it('has every notification template in all three languages with the same placeholders', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(templates) as MessageKey[]) {
      const en = templates[key].en;
      for (const l of langs) {
        const t = templates[key][l];
        expect(t, `${key}.${l}`).toBeTruthy();
        expect(placeholders(t.title + t.body), `${key}.${l}`).toEqual(placeholders(en.title + en.body));
      }
    }
  });

  it('fills placeholders', () => {
    const m = message('complaintCreated', 'mr', { id: 'GRV-2026-000001' });
    expect(m.title + m.body).toContain('GRV-2026-000001');
    expect(m.title + m.body).not.toMatch(/\{\w+\}/);
  });

  it('formats times in India Standard Time', () => {
    expect(formatDateTime(new Date('2026-01-26T04:30:00Z'), 'en')).toMatch(/10:00/);
  });
});

describe('certificate PDF', () => {
  it('renders a PDF with the certificate details', async () => {
    const pdf = await generateCertificatePdf({
      certificateNo: 'CERT-2026-00001',
      verificationCode: 'K7J27D2KVA',
      verifyUrl: 'http://localhost:4000/api/v1/public/certificates/verify/K7J27D2KVA',
      studentName: 'Aditya Joshi',
      institution: 'Savitribai Phule Pune University',
      course: 'B.E. Computer Engineering',
      internshipTitle: 'Constituency data analysis intern',
      department: 'Planning cell',
      startDate: new Date('2026-06-01'),
      endDate: new Date('2026-07-27'),
      issuedAt: new Date('2026-08-01'),
      officeName: 'Office of the MLA',
      constituencyName: 'Sahyadri Nagar Assembly Constituency',
    });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(2_000);
  });
});

