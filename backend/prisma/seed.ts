/**
 * Seeds a complete, realistic demo dataset for Jan Sampark.
 *
 *   npm run db:seed          (development only — wipes existing data first)
 *
 * Demo sign-ins are printed at the end and documented in the README.
 */
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';
import { PERMISSIONS, STAFF_PRESETS, type Permission } from '../src/lib/permissions.js';
import { randomReadableCode } from '../src/lib/crypto.js';
import { generateCertificatePdf } from '../src/services/pdf.service.js';
import { storeFile } from '../src/services/storage.service.js';
import { DEFAULT_OFFICE_SETTINGS, saveOfficeSettings } from '../src/services/settings.service.js';
import type { ComplaintStatus, Priority, Language } from '../src/generated/prisma/enums.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import * as D from './seed-data.js';
import { departmentPhrase } from '../src/lib/messages.js';

if (env.isProduction && process.env.SEED_FORCE !== 'true') {
  console.error('Refusing to seed a production database. Set SEED_FORCE=true if you really mean it.');
  process.exit(1);
}

// ── Deterministic randomness so every seed produces the same demo ───────────
let state = 20261213;
const rand = () => {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const sample = <T>(arr: readonly T[], n: number) => [...arr].sort(() => rand() - 0.5).slice(0, n);
const chance = (p: number) => rand() < p;
const weighted = <T>(pairs: [T, number][]): T => {
  const total = pairs.reduce((a, [, w]) => a + w, 0);
  let r = rand() * total;
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
  return pairs[pairs.length - 1][0];
};

const NOW = new Date();
const DAY = 86400000;
const HOUR = 3600000;
const daysAgo = (d: number) => new Date(NOW.getTime() - d * DAY);
/** A time during office hours (IST) d days ago. */
const officeTime = (d: number) => {
  const base = daysAgo(d);
  base.setUTCHours(int(4, 11), int(0, 59), int(0, 59), 0); // 09:30–17:30 IST
  return base.getTime() > NOW.getTime() - HOUR ? new Date(NOW.getTime() - int(2, 6) * HOUR) : base;
};
/** Keeps first names and surnames from the same community. */
const MUSLIM_SURNAMES = ['Shaikh', 'Pathan', 'Inamdar'];
const fullName = (female: boolean) => {
  const last = pick(D.LAST_NAMES);
  const first = MUSLIM_SURNAMES.includes(last)
    ? pick(female ? ['Ayesha', 'Rukhsana', 'Nasreen', 'Shabana', 'Farzana'] : ['Imran', 'Salim', 'Javed', 'Farhan', 'Irfan'])
    : pick(female ? D.FIRST_NAMES_F : D.FIRST_NAMES_M);
  return { first, last, name: `${first} ${last}` };
};
const fill = (s: string) =>
  s
    .replace('{road}', pick(D.ROADS))
    .replace('{landmark}', pick(D.LANDMARKS))
    .replace('{area}', pick(D.AREAS))
    .replace('{n}', String(int(3, 8)));

async function wipe() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  if (list) await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

async function main() {
  console.log('Seeding Jan Sampark demo data…');
  await wipe();

  // ── Office, geography, departments, categories ────────────────────────────
  const constituency = await prisma.constituency.create({ data: D.CONSTITUENCY });

  const localities = await Promise.all([
    ...D.VILLAGES.map((v) => prisma.locality.create({ data: { ...v, type: 'VILLAGE', constituencyId: constituency.id } })),
    ...D.WARDS.map((w) => prisma.locality.create({ data: { ...w, type: 'WARD', constituencyId: constituency.id } })),
  ]);

  const departments = new Map<string, string>();
  for (const d of D.DEPARTMENTS) {
    const { key, ...data } = d;
    const row = await prisma.department.create({ data });
    departments.set(key, row.id);
  }

  const categories = new Map<string, { id: string; slaDays: number; dept: string | null }>();
  for (const [i, c] of D.CATEGORIES.entries()) {
    const { dept, ...data } = c;
    const row = await prisma.complaintCategory.create({
      data: { ...data, sortOrder: i, defaultDepartmentId: dept ? departments.get(dept)! : null },
    });
    categories.set(c.slug, { id: row.id, slaDays: c.slaDays, dept: dept ? departments.get(dept)! : null });
  }

  // ── Staff ─────────────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD ?? 'JanSampark@2026', 12);
  const staffHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD ?? 'Staff@2026', 12);
  const preset = (key: string) => STAFF_PRESETS.find((p) => p.key === key)!.permissions;

  const mla = await prisma.user.create({
    data: {
      role: 'ADMIN',
      name: 'Hon. MLA',
      email: process.env.SEED_ADMIN_EMAIL ?? 'mla@jansampark.in',
      passwordHash: adminHash,
      designation: 'Member of Legislative Assembly',
      lastLoginAt: daysAgo(1),
      createdAt: daysAgo(150),
    },
  });

  const staffSpec: { key: string; name: string; email: string; designation: string; dept?: string; permissions: Permission[] }[] = [
    { key: 'grievance', name: 'Priya Jadhav', email: 'priya.jadhav@jansampark.in', designation: 'Grievance Officer', permissions: preset('grievance_officer') },
    { key: 'pwd', name: 'Rahul Shinde', email: 'rahul.shinde@jansampark.in', designation: 'Field Officer (Roads)', dept: 'pwd', permissions: preset('field_officer') },
    { key: 'water', name: 'Sneha Kale', email: 'sneha.kale@jansampark.in', designation: 'Field Officer (Water & Sanitation)', dept: 'water', permissions: preset('field_officer') },
    { key: 'field', name: 'Ganesh Thorat', email: 'ganesh.thorat@jansampark.in', designation: 'Field Officer (Civic)', dept: 'municipal', permissions: preset('field_officer') },
    { key: 'intern', name: 'Amit Pawar', email: 'amit.pawar@jansampark.in', designation: 'Internship Coordinator', permissions: preset('internship_coordinator') },
    { key: 'front', name: 'Meena Gaikwad', email: 'meena.gaikwad@jansampark.in', designation: 'Front Office Executive', permissions: preset('front_office') },
    { key: 'comms', name: 'Vikas More', email: 'vikas.more@jansampark.in', designation: 'Communications Officer', permissions: preset('communications') },
    {
      key: 'analyst',
      name: 'Kavita Bhosale',
      email: 'kavita.bhosale@jansampark.in',
      designation: 'Data & Reports Analyst',
      permissions: [PERMISSIONS.COMPLAINTS_VIEW, PERMISSIONS.REPORTS_VIEW, PERMISSIONS.REPORTS_EXPORT, PERMISSIONS.AUDIT_VIEW],
    },
  ];
  const staff = new Map<string, { id: string; name: string }>();
  for (const s of staffSpec) {
    const row = await prisma.user.create({
      data: {
        role: 'STAFF',
        name: s.name,
        email: s.email,
        passwordHash: staffHash,
        designation: s.designation,
        departmentId: s.dept ? departments.get(s.dept) : null,
        permissions: s.permissions,
        lastLoginAt: daysAgo(int(0, 4)),
        createdAt: daysAgo(140),
      },
    });
    staff.set(s.key, { id: row.id, name: row.name });
  }
  const assigneeFor = (deptId: string | null) => {
    if (deptId === departments.get('pwd')) return staff.get('pwd')!;
    if (deptId === departments.get('water')) return staff.get('water')!;
    if (deptId === departments.get('municipal') || deptId === departments.get('power')) return staff.get('field')!;
    return staff.get('grievance')!;
  };

  await saveOfficeSettings(DEFAULT_OFFICE_SETTINGS, mla.id);

  // ── Citizens ──────────────────────────────────────────────────────────────
  const usedPhones = new Set<string>();
  const phone = () => {
    let p: string;
    do p = `91${pick(['98', '97', '96', '94', '93', '90', '88', '87', '80', '70'])}${String(int(10000000, 99999999))}`;
    while (usedPhones.has(p));
    usedPhones.add(p);
    return p;
  };
  const langOf = (): Language => weighted<Language>([['MR', 6], ['EN', 3], ['HI', 2]]);

  interface Person { id: string; name: string; localityId: string; language: Language }
  const citizens: Person[] = [];

  const demoCitizenPhone = '919876543210';
  const demoStudentPhone = '919123456780';
  usedPhones.add(demoCitizenPhone);
  usedPhones.add(demoStudentPhone);

  const pimpalgaon = localities.find((l) => l.name === 'Pimpalgaon')!;
  const demoCitizen = await prisma.user.create({
    data: {
      role: 'CITIZEN',
      name: 'Sunita Waghmare',
      phone: demoCitizenPhone,
      language: 'MR',
      phoneVerifiedAt: daysAgo(110),
      consentVersion: '2026-01',
      consentAcceptedAt: daysAgo(110),
      lastLoginAt: daysAgo(1),
      createdAt: daysAgo(110),
      citizenProfile: { create: { localityId: pimpalgaon.id, address: 'House 214, Mali Ali, near Hanuman Mandir, Pimpalgaon', pincode: '412205', gender: 'FEMALE' } },
    },
  });
  citizens.push({ id: demoCitizen.id, name: demoCitizen.name, localityId: pimpalgaon.id, language: 'MR' });

  for (let i = 0; i < 150; i++) {
    const female = chance(0.45);
    const { name } = fullName(female);
    const locality = pick(localities);
    const joined = int(1, 140);
    const language = langOf();
    const u = await prisma.user.create({
      data: {
        role: 'CITIZEN',
        name,
        phone: phone(),
        language,
        phoneVerifiedAt: daysAgo(joined),
        consentVersion: '2026-01',
        consentAcceptedAt: daysAgo(joined),
        lastLoginAt: daysAgo(int(0, joined)),
        createdAt: officeTime(joined),
        citizenProfile: {
          create: {
            localityId: locality.id,
            address: `${int(1, 480)}, ${pick(D.AREAS)}, ${locality.name}`,
            pincode: `4122${int(10, 99)}`,
            gender: female ? 'FEMALE' : 'MALE',
          },
        },
      },
    });
    citizens.push({ id: u.id, name, localityId: locality.id, language });
  }

  // ── Students ──────────────────────────────────────────────────────────────
  const students: Person[] = [];
  const demoStudent = await prisma.user.create({
    data: {
      role: 'STUDENT',
      name: 'Aditya Joshi',
      phone: demoStudentPhone,
      language: 'EN',
      phoneVerifiedAt: daysAgo(200),
      consentVersion: '2026-01',
      consentAcceptedAt: daysAgo(200),
      lastLoginAt: daysAgo(0),
      createdAt: daysAgo(200),
      citizenProfile: { create: { localityId: localities.find((l) => l.code === 'W02')!.id, address: 'Flat 6, Vrindavan Apartments, Station Road', pincode: '412201', gender: 'MALE' } },
      studentProfile: {
        create: {
          email: 'aditya.joshi@student.sahyadri.edu.in',
          institution: 'Sahyadri College of Engineering',
          course: 'B.E. Computer Engineering',
          qualification: 'B.E.',
          yearOfStudy: 4,
          graduationYear: 2027,
          technicalSkills: ['Flutter', 'Node.js', 'PostgreSQL', 'React', 'Python'],
          softSkills: ['Communication', 'Teamwork', 'Report writing'],
          interests: ['Data & technology', 'Governance'],
          bio: 'Final-year computer engineering student interested in building technology for local governance.',
          linkedinUrl: 'https://www.linkedin.com/in/aditya-joshi-demo',
        },
      },
    },
  });
  students.push({ id: demoStudent.id, name: demoStudent.name, localityId: '', language: 'EN' });

  for (let i = 0; i < 32; i++) {
    const female = chance(0.5);
    const { first, last } = fullName(female);
    const [course, qualification] = pick(D.COURSES);
    const joined = int(5, 90);
    const u = await prisma.user.create({
      data: {
        role: 'STUDENT',
        name: `${first} ${last}`,
        phone: phone(),
        language: langOf(),
        phoneVerifiedAt: daysAgo(joined),
        consentVersion: '2026-01',
        consentAcceptedAt: daysAgo(joined),
        lastLoginAt: daysAgo(int(0, joined)),
        createdAt: officeTime(joined),
        studentProfile: {
          create: {
            email: `${first}.${last}${int(1, 99)}@gmail.com`.toLowerCase(),
            institution: pick(D.INSTITUTIONS),
            course,
            qualification,
            yearOfStudy: int(2, 4),
            graduationYear: int(2026, 2028),
            technicalSkills: sample(D.SKILLS_TECH, int(2, 5)),
            softSkills: sample(D.SKILLS_SOFT, int(2, 3)),
            interests: sample(D.INTERESTS, int(1, 3)),
          },
        },
      },
    });
    students.push({ id: u.id, name: u.name, localityId: '', language: u.language });
  }

  // ── Complaints with full history ──────────────────────────────────────────
  type Plan = { createdDaysAgo: number; status: ComplaintStatus };
  const plans: Plan[] = [];
  for (let i = 0; i < 330; i++) {
    // Linearly more complaints recently (about 5 a day now, tapering to none 120 days ago).
    const age = Math.floor(120 * (1 - Math.sqrt(1 - rand())));
    let status: ComplaintStatus;
    if (age > 45) status = weighted<ComplaintStatus>([['CLOSED', 82], ['RESOLVED', 9], ['IN_PROGRESS', 6], ['ASSIGNED', 2], ['UNDER_REVIEW', 1]]);
    else if (age > 14) status = weighted<ComplaintStatus>([['CLOSED', 52], ['RESOLVED', 26], ['IN_PROGRESS', 13], ['ASSIGNED', 6], ['UNDER_REVIEW', 2], ['SUBMITTED', 1]]);
    else status = weighted<ComplaintStatus>([['SUBMITTED', 24], ['UNDER_REVIEW', 22], ['ASSIGNED', 20], ['IN_PROGRESS', 18], ['RESOLVED', 12], ['CLOSED', 4]]);
    plans.push({ createdDaysAgo: age, status });
  }
  plans.sort((a, b) => b.createdDaysAgo - a.createdDaysAgo);

  const categoryWeights: [string, number][] = [
    ['roads', 22], ['water', 20], ['electricity', 14], ['sanitation', 12], ['drainage', 10],
    ['documents', 8], ['health', 5], ['education', 4], ['land', 3], ['other', 2],
  ];
  // Some villages and wards get more complaints, which makes the locality report meaningful.
  const localityWeights: [typeof localities[number], number][] = localities.map((l, i) => [l, [9, 7, 4, 6, 3, 5, 2, 4, 8, 6, 5, 3, 7, 4][i] ?? 4]);
  const STEPS: ComplaintStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

  let seq = 0;
  const auditRows: Prisma.AuditLogCreateManyInput[] = [];
  const demoNotifications: Prisma.NotificationCreateManyInput[] = [];
  const complaintIds: { id: string; citizenId: string; status: ComplaintStatus }[] = [];

  for (const [index, plan] of plans.entries()) {
    const slug = weighted(categoryWeights);
    const cat = categories.get(slug)!;
    const citizen = index % 23 === 5 || (plan.createdDaysAgo < 100 && index % 47 === 0) ? citizens[0] : pick(citizens);
    const locality = citizen === citizens[0] ? pimpalgaon : chance(0.7) ? localities.find((l) => l.id === citizen.localityId)! : weighted(localityWeights);
    const [titleT, descT] = pick(D.COMPLAINT_TEMPLATES[slug]);
    const createdAt = officeTime(plan.createdDaysAgo);
    const priority = weighted<Priority>([['MEDIUM', 55], ['HIGH', 22], ['LOW', 15], ['URGENT', 8]]);
    const assignee = assigneeFor(cat.dept);
    const reviewer = staff.get('grievance')!;
    // Offices clear most work near its due date: many complaints already past due were in fact resolved.
    const pastDue = plan.createdDaysAgo > cat.slaDays;
    const status: ComplaintStatus =
      pastDue && !['RESOLVED', 'CLOSED'].includes(plan.status) && chance(0.45) ? (chance(0.6) ? 'CLOSED' : 'RESOLVED') : plan.status;
    const targetIdx = STEPS.indexOf(status);

    const events: Prisma.ComplaintEventCreateWithoutComplaintInput[] = [
      { type: 'CREATED', toStatus: 'SUBMITTED', message: 'Complaint submitted through the Jan Sampark app', createdAt, actor: { connect: { id: citizen.id } } },
    ];
    // Hours between consecutive steps of this complaint's history.
    const byCitizen = chance(0.6);
    const withNote = targetIdx >= 2 && chance(0.35);
    const gap = {
      review: int(2, 30),
      assign: int(4, 40),
      note: int(1, 10),
      start: int(12, 96),
      resolve: int(24, 24 * Math.max(2, cat.slaDays + int(-3, 6))),
      close: byCitizen ? int(6, 72) : 24 * 7 + int(1, 5),
    };
    const planned =
      (targetIdx >= 1 ? gap.review : 0) +
      (targetIdx >= 2 ? gap.assign + (withNote ? gap.note : 0) : 0) +
      (targetIdx >= 3 ? gap.start : 0) +
      (targetIdx >= 4 ? gap.resolve : 0) +
      (targetIdx >= 5 ? gap.close : 0);
    // A recent complaint has had less time: squeeze its history so it ends before now
    // instead of piling every late step onto today.
    const available = (NOW.getTime() - createdAt.getTime()) / HOUR - 1;
    const scale = planned > available ? (available * (0.4 + rand() * 0.5)) / planned : 1;
    let t = createdAt.getTime();
    const step = (hours: number) => {
      t += Math.max(0.05, hours * scale) * HOUR;
      // Office work happens in office hours: move a night-time step to the next
      // morning (10:00–12:59 IST), unless that would run past the present.
      const ist = new Date(t + 330 * 60000);
      const h = ist.getUTCHours();
      if (h < 10 || h >= 18) {
        const morning = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + (h >= 18 ? 1 : 0), int(10, 12), int(0, 59)));
        const next = morning.getTime() - 330 * 60000;
        if (next < NOW.getTime() - 30 * 60000) t = next;
      }
      return new Date(t);
    };
    let resolvedAt: Date | null = null;
    let closedAt: Date | null = null;
    let resolutionNote: string | null = null;

    if (targetIdx >= 1) {
      events.push({ type: 'STATUS_CHANGED', fromStatus: 'SUBMITTED', toStatus: 'UNDER_REVIEW', message: 'Your complaint is being reviewed by the grievance cell.', createdAt: step(gap.review), actor: { connect: { id: reviewer.id } } });
    }
    if (targetIdx >= 2) {
      const deptName = D.DEPARTMENTS.find((d) => departments.get(d.key) === cat.dept)?.name;
      events.push({
        type: 'ASSIGNED',
        fromStatus: 'UNDER_REVIEW',
        toStatus: 'ASSIGNED',
        message: deptName ? `Your complaint has been assigned to ${departmentPhrase(deptName)} for action.` : 'Your complaint has been assigned to an officer for action.',
        metadata: { assigneeId: assignee.id, assigneeName: assignee.name, departmentName: deptName ?? null },
        createdAt: step(gap.assign),
        actor: { connect: { id: reviewer.id } },
      });
      if (withNote) {
        events.push({ type: 'NOTE', message: pick(['Called the citizen to confirm the exact location.', 'Forwarded photos to the department engineer.', 'Similar complaint received from the same lane last month.', 'Department asked for a site inspection before estimating cost.']), isPublic: false, createdAt: step(gap.note), actor: { connect: { id: reviewer.id } } });
      }
    }
    if (targetIdx >= 3) {
      events.push({ type: 'STATUS_CHANGED', fromStatus: 'ASSIGNED', toStatus: 'IN_PROGRESS', message: pick(['Site inspection done. Work has been scheduled.', 'The department has started work on this.', 'Material has been sanctioned and work is under way.', null]), createdAt: step(gap.start), actor: { connect: { id: assignee.id } } });
    }
    if (targetIdx >= 4) {
      resolvedAt = step(gap.resolve);
      resolutionNote = pick(D.RESOLUTION_NOTES[slug]);
      events.push({ type: 'STATUS_CHANGED', fromStatus: 'IN_PROGRESS', toStatus: 'RESOLVED', message: resolutionNote, createdAt: resolvedAt, actor: { connect: { id: assignee.id } } });
    }
    let rating: number | null = null;
    let feedback: string | null = null;
    if (targetIdx >= 5) {
      closedAt = step(gap.close);
      if (!byCitizen && scale < 1) {
        // Too recent for the 7-day auto-close: the office closed it after a call.
        events.push({ type: 'STATUS_CHANGED', fromStatus: 'RESOLVED', toStatus: 'CLOSED', message: 'Closed after the citizen confirmed the resolution by phone', createdAt: closedAt, actor: { connect: { id: reviewer.id } } });
      } else if (byCitizen) {
        rating = weighted([[5, 40], [4, 35], [3, 14], [2, 7], [1, 4]]);
        feedback = rating >= 4 ? pick(['Work done properly. Thank you.', 'Quick action, thanks to the office.', 'Satisfied with the repair.', null]) : pick(['Work done but quality is poor.', 'Took too long.', null]);
        events.push({ type: 'FEEDBACK', message: `Citizen rated the resolution ${rating}/5${feedback ? `: “${feedback}”` : ''}`, isPublic: false, metadata: { rating }, createdAt: closedAt, actor: { connect: { id: citizen.id } } });
        events.push({ type: 'STATUS_CHANGED', fromStatus: 'RESOLVED', toStatus: 'CLOSED', message: 'Closed after the citizen confirmed the resolution', createdAt: closedAt, actor: { connect: { id: citizen.id } } });
      } else {
        events.push({ type: 'STATUS_CHANGED', fromStatus: 'RESOLVED', toStatus: 'CLOSED', message: 'Closed automatically 7 days after resolution', createdAt: closedAt });
      }
    }

    seq++;
    const trackingId = `GRV-${createdAt.getFullYear()}-${String(seq).padStart(6, '0')}`;
    const complaint = await prisma.complaint.create({
      data: {
        trackingId,
        citizenId: citizen.id,
        categoryId: cat.id,
        localityId: locality.id,
        title: fill(titleT),
        description: fill(descT),
        address: `${pick(D.AREAS)}, ${locality.name}`,
        landmark: chance(0.6) ? `Near ${pick(D.LANDMARKS)}` : null,
        status,
        priority,
        assignedToId: targetIdx >= 2 ? assignee.id : null,
        departmentId: cat.dept,
        dueAt: new Date(createdAt.getTime() + cat.slaDays * DAY),
        resolvedAt,
        closedAt,
        resolutionNote,
        citizenRating: rating,
        citizenFeedback: feedback,
        feedbackAt: rating ? closedAt : null,
        createdAt,
        updatedAt: new Date(Math.min(t, NOW.getTime() - 60000)),
        events: { create: events },
      },
    });
    complaintIds.push({ id: complaint.id, citizenId: citizen.id, status });

    for (const e of events) {
      if (e.actor && 'connect' in e.actor && e.type !== 'CREATED' && e.type !== 'FEEDBACK' && e.actor.connect!.id !== citizen.id) {
        auditRows.push({
          actorId: e.actor.connect!.id!,
          action: e.type === 'ASSIGNED' ? 'complaint.assigned' : e.type === 'NOTE' ? 'complaint.note_added' : 'complaint.status_changed',
          entityType: 'Complaint',
          entityId: complaint.id,
          summary: e.type === 'ASSIGNED' ? `Assigned ${trackingId} to ${assignee.name}` : e.type === 'NOTE' ? `Internal note on ${trackingId}` : `${trackingId}: ${e.fromStatus} → ${e.toStatus}`,
          ip: '10.0.0.12',
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131',
          createdAt: e.createdAt as Date,
        });
      }
      if (citizen.id === citizens[0].id && e.isPublic !== false && e.type !== 'CREATED') {
        demoNotifications.push({
          userId: citizen.id,
          type: 'COMPLAINT_UPDATE',
          title: `तक्रार ${trackingId}: ${{ UNDER_REVIEW: 'पडताळणी सुरू', ASSIGNED: 'सोपवली', IN_PROGRESS: 'काम सुरू', RESOLVED: 'निकाली निघाली', CLOSED: 'बंद', SUBMITTED: 'नोंदवली' }[e.toStatus ?? 'SUBMITTED']}`,
          body: `आपल्या “${complaint.title}” तक्रारीची स्थिती बदलली आहे.`,
          data: { complaintId: complaint.id },
          createdAt: e.createdAt as Date,
          readAt: (e.createdAt as Date) < daysAgo(3) ? new Date((e.createdAt as Date).getTime() + 2 * HOUR) : null,
        });
      }
    }
  }
  await prisma.counter.create({ data: { key: `GRV-${NOW.getFullYear()}`, value: seq } });

  // ── Internships ───────────────────────────────────────────────────────────
  const coordinator = staff.get('intern')!;
  const internshipSpecs = [
    {
      title: 'Constituency Data Analyst Intern',
      department: 'Digital Governance Cell',
      description: 'Work with the grievance cell to turn complaint data into weekly reports for the MLA. You will clean data exported from Jan Sampark, build village-wise dashboards and help identify recurring problems that need policy attention.',
      responsibilities: ['Prepare the weekly grievance summary for the MLA', 'Build village-wise and ward-wise dashboards', 'Spot recurring complaints and write short briefing notes', 'Maintain data quality checklists'],
      eligibility: 'Students in the 3rd or final year of B.E., B.Sc., BCA, B.Com or Economics. Comfortable with spreadsheets.',
      skillsRequired: ['Excel', 'Power BI', 'SQL', 'Data analysis'],
      location: 'Jan Sampark Karyalay, Station Road',
      mode: 'ONSITE' as const,
      durationWeeks: 12,
      stipend: 8000,
      openings: 2,
      startDate: daysAgo(-35),
      applicationDeadline: daysAgo(-18),
      status: 'OPEN' as const,
    },
    {
      title: 'Social Media & Public Communication Intern',
      department: 'Communications Office',
      description: 'Help the communications officer explain government schemes and local development work to citizens in Marathi, Hindi and English through short posts, posters and videos.',
      responsibilities: ['Draft announcements in Marathi and English', 'Design posters for public meetings and camps', 'Shoot and edit short videos of development work', 'Track engagement and citizen questions'],
      eligibility: 'Any undergraduate or postgraduate student with good written Marathi and English.',
      skillsRequired: ['Canva', 'Video editing', 'Marathi typing', 'Communication'],
      location: 'Hybrid — Station Road office, 3 days a week',
      mode: 'HYBRID' as const,
      durationWeeks: 8,
      stipend: 6000,
      openings: 2,
      startDate: daysAgo(-30),
      applicationDeadline: daysAgo(-12),
      status: 'OPEN' as const,
    },
    {
      title: 'Public Policy Research Intern',
      department: 'Policy & Research Cell',
      description: 'Research state and central schemes relevant to the constituency, compare them with local needs, and prepare short policy notes and questions for the MLA ahead of the legislative session.',
      responsibilities: ['Summarise scheme guidelines and recent government resolutions', 'Prepare background notes for assembly questions', 'Survey beneficiaries on scheme access', 'Maintain the scheme information library in Jan Sampark'],
      eligibility: 'Students of Political Science, Economics, Law, Public Policy or Social Work.',
      skillsRequired: ['Report writing', 'Public policy', 'MS Word'],
      location: 'Remote with fortnightly review meetings',
      mode: 'REMOTE' as const,
      durationWeeks: 10,
      stipend: 5000,
      openings: 3,
      startDate: daysAgo(-40),
      applicationDeadline: daysAgo(-25),
      status: 'OPEN' as const,
    },
    {
      title: 'Grievance Desk Assistant',
      department: 'Jan Sampark Desk',
      description: 'Assist citizens who walk into the constituency office to register complaints on Jan Sampark, follow up with departments by phone and keep citizens informed.',
      responsibilities: ['Help walk-in citizens register complaints', 'Follow up with departments on pending complaints', 'Call citizens to confirm resolution'],
      eligibility: 'Any student from the constituency who can speak Marathi fluently.',
      skillsRequired: ['Communication', 'Marathi typing'],
      location: 'Jan Sampark Karyalay, Station Road',
      mode: 'ONSITE' as const,
      durationWeeks: 8,
      stipend: 4000,
      openings: 4,
      startDate: daysAgo(-21),
      applicationDeadline: daysAgo(-9),
      status: 'OPEN' as const,
    },
    {
      title: 'Full-Stack Developer Intern — Jan Sampark Platform',
      department: 'Digital Governance Cell',
      description: 'Worked with the platform team on the Jan Sampark mobile app and dashboard: bug fixes, accessibility improvements and Marathi translations.',
      responsibilities: ['Fix reported bugs in the mobile app', 'Improve Marathi and Hindi translations', 'Write automated tests'],
      eligibility: 'Final-year Computer Engineering / IT / BCA / MCA students.',
      skillsRequired: ['Flutter', 'Node.js', 'React', 'PostgreSQL'],
      location: 'Hybrid',
      mode: 'HYBRID' as const,
      durationWeeks: 12,
      stipend: 12000,
      openings: 2,
      startDate: daysAgo(130),
      applicationDeadline: daysAgo(140),
      status: 'CLOSED' as const,
    },
    {
      title: 'Field Survey Volunteer — Village Water Audit',
      department: 'Rural Development Cell',
      description: 'Survey hand pumps, wells and tap connections in eight villages to build a water audit before summer.',
      responsibilities: ['Visit villages with the survey team', 'Record data in the survey app', 'Photograph water sources'],
      eligibility: 'Any student. Must be able to travel within the constituency.',
      skillsRequired: ['Field work', 'Survey tools'],
      location: 'Villages across Sahyadri Nagar',
      mode: 'ONSITE' as const,
      durationWeeks: 6,
      stipend: 3000,
      openings: 6,
      startDate: daysAgo(-60),
      applicationDeadline: daysAgo(-45),
      status: 'DRAFT' as const,
    },
  ];
  const internships: Awaited<ReturnType<typeof prisma.internship.create>>[] = [];
  for (const [i, spec] of internshipSpecs.entries()) {
    internships.push(
      await prisma.internship.create({
        data: { ...spec, code: `OPP-${NOW.getFullYear()}-${String(i + 1).padStart(3, '0')}`, createdById: coordinator.id, createdAt: daysAgo(spec.status === 'CLOSED' ? 160 : int(8, 25)) },
      }),
    );
  }
  await prisma.counter.create({ data: { key: `OPP-${NOW.getFullYear()}`, value: internships.length } });

  let appSeq = 0;
  const office = DEFAULT_OFFICE_SETTINGS;
  const createApplication = async (opts: {
    internshipIdx: number;
    student: Person;
    status: 'APPLIED' | 'UNDER_REVIEW' | 'SHORTLISTED' | 'SELECTED' | 'REJECTED' | 'COMPLETED' | 'WITHDRAWN';
    placement?: 'OFFERED' | 'CONFIRMED' | 'ONGOING' | 'COMPLETED';
    certificate?: boolean;
    appliedDaysAgo: number;
  }) => {
    const internship = internships[opts.internshipIdx];
    appSeq++;
    const referenceNo = `APP-${NOW.getFullYear()}-${String(appSeq).padStart(5, '0')}`;
    const createdAt = officeTime(opts.appliedDaysAgo);
    const events: Prisma.ApplicationEventCreateWithoutApplicationInput[] = [
      { toStatus: 'APPLIED', message: 'Application submitted', createdAt, actor: { connect: { id: opts.student.id } } },
    ];
    let t = createdAt.getTime();
    const at = (h: number) => new Date(Math.min((t += h * HOUR), NOW.getTime() - HOUR));
    const path: Record<string, string[]> = {
      APPLIED: [],
      UNDER_REVIEW: ['UNDER_REVIEW'],
      SHORTLISTED: ['UNDER_REVIEW', 'SHORTLISTED'],
      SELECTED: ['UNDER_REVIEW', 'SHORTLISTED', 'SELECTED'],
      REJECTED: ['UNDER_REVIEW', 'REJECTED'],
      COMPLETED: ['UNDER_REVIEW', 'SHORTLISTED', 'SELECTED'],
      WITHDRAWN: [],
    };
    let prev = 'APPLIED';
    for (const s of path[opts.status]) {
      events.push({
        fromStatus: prev as never,
        toStatus: s as never,
        message: s === 'SHORTLISTED' ? 'Shortlisted for a short interview at the constituency office.' : s === 'SELECTED' ? 'Congratulations, you have been selected.' : s === 'REJECTED' ? 'Thank you for applying. We could not take your application forward this time.' : null,
        createdAt: at(int(24, 96)),
        actor: { connect: { id: coordinator.id } },
      });
      prev = s;
    }
    if (opts.status === 'WITHDRAWN') {
      events.push({ fromStatus: 'APPLIED', toStatus: 'WITHDRAWN', message: 'Withdrawn by the student', createdAt: at(30), actor: { connect: { id: opts.student.id } } });
    }

    let placement: Prisma.PlacementCreateWithoutApplicationInput | undefined;
    if (opts.placement) {
      const joining = internship.startDate ?? at(72);
      placement = {
        status: opts.placement,
        joiningDate: joining,
        endDate: new Date(joining.getTime() + internship.durationWeeks * 7 * DAY),
        mentorName: 'Amit Pawar',
        reportingLocation: 'Jan Sampark Karyalay, Station Road',
        offerNote: 'Please bring your college ID and a copy of your Aadhaar on the first day.',
        respondedAt: opts.placement === 'OFFERED' ? null : at(30),
        completedAt: opts.placement === 'COMPLETED' ? new Date(joining.getTime() + internship.durationWeeks * 7 * DAY) : null,
      };
      events.push({ message: `Placement offered: joining on ${joining.toDateString()}`, createdAt: at(24), actor: { connect: { id: coordinator.id } } });
      if (opts.placement !== 'OFFERED') events.push({ message: 'Placement confirmed by the student', createdAt: at(20), actor: { connect: { id: opts.student.id } } });
      if (opts.placement === 'ONGOING' || opts.placement === 'COMPLETED') events.push({ message: 'Internship started', createdAt: joining, actor: { connect: { id: coordinator.id } } });
      if (opts.placement === 'COMPLETED') {
        events.push({ fromStatus: 'SELECTED', toStatus: 'COMPLETED', message: 'Internship completed', createdAt: placement.completedAt as Date, actor: { connect: { id: coordinator.id } } });
      }
    }

    const application = await prisma.internshipApplication.create({
      data: {
        referenceNo,
        internshipId: internship.id,
        studentId: opts.student.id,
        coverLetter: `I am a student keen to contribute to the ${internship.department}. I have worked on college projects related to ${pick(D.INTERESTS).toLowerCase()} and would like to learn how a constituency office serves citizens.`,
        status: opts.status,
        reviewedById: opts.status === 'APPLIED' ? null : coordinator.id,
        reviewerNote: opts.status === 'SHORTLISTED' ? 'Good communication in the phone screening.' : null,
        createdAt,
        events: { create: events },
        placement: placement ? { create: placement } : undefined,
      },
      include: { student: { include: { studentProfile: true } }, placement: true },
    });

    if (opts.certificate && application.placement) {
      const sp = application.student.studentProfile!;
      const certificateNo = `CERT-${NOW.getFullYear()}-${String(1).padStart(5, '0')}`;
      const verificationCode = randomReadableCode(10);
      const issuedAt = new Date(application.placement.completedAt!.getTime() + 3 * DAY);
      const pdf = await generateCertificatePdf({
        certificateNo,
        verificationCode,
        verifyUrl: `${env.PUBLIC_API_URL}/api/v1/public/certificates/verify/${verificationCode}`,
        studentName: application.student.name,
        institution: sp.institution,
        course: sp.course,
        internshipTitle: internship.title,
        department: internship.department,
        startDate: application.placement.joiningDate,
        endDate: application.placement.completedAt!,
        issuedAt,
        officeName: office.officeName,
        constituencyName: office.constituencyName,
      });
      const file = await storeFile({ buffer: pdf, originalName: `${certificateNo}.pdf`, purpose: 'CERTIFICATE', ownerId: opts.student.id });
      await prisma.certificate.create({
        data: { certificateNo, verificationCode, applicationId: application.id, issuedById: coordinator.id, fileId: file.id, issuedAt },
      });
      await prisma.applicationEvent.create({
        data: { applicationId: application.id, actorId: coordinator.id, message: `Certificate ${certificateNo} issued`, createdAt: issuedAt },
      });
      await prisma.counter.create({ data: { key: `CERT-${NOW.getFullYear()}`, value: 1 } });
      console.log(`  Certificate ${certificateNo} — verification code ${verificationCode}`);
    }
    return application;
  };

  const demo = students[0];
  const others = students.slice(1);
  // Past internship: the demo student completed it and received a certificate.
  await createApplication({ internshipIdx: 4, student: demo, status: 'COMPLETED', placement: 'COMPLETED', certificate: true, appliedDaysAgo: 150 });
  await createApplication({ internshipIdx: 4, student: others[0], status: 'COMPLETED', placement: 'COMPLETED', appliedDaysAgo: 148 });
  for (let i = 1; i < 6; i++) await createApplication({ internshipIdx: 4, student: others[i], status: 'REJECTED', appliedDaysAgo: 150 - i });
  // Current openings.
  await createApplication({ internshipIdx: 0, student: demo, status: 'SHORTLISTED', appliedDaysAgo: 9 });
  const plan0 = ['SELECTED', 'SHORTLISTED', 'UNDER_REVIEW', 'UNDER_REVIEW', 'APPLIED', 'APPLIED', 'APPLIED', 'REJECTED', 'APPLIED'] as const;
  let k = 6;
  for (const s of plan0) {
    await createApplication({ internshipIdx: 0, student: others[k++ % others.length], status: s, placement: s === 'SELECTED' ? 'OFFERED' : undefined, appliedDaysAgo: int(2, 14) });
  }
  for (const s of ['SELECTED', 'UNDER_REVIEW', 'APPLIED', 'APPLIED', 'SHORTLISTED', 'WITHDRAWN', 'APPLIED'] as const) {
    await createApplication({ internshipIdx: 1, student: others[k++ % others.length], status: s, placement: s === 'SELECTED' ? 'CONFIRMED' : undefined, appliedDaysAgo: int(2, 12) });
  }
  for (const s of ['APPLIED', 'APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'APPLIED', 'REJECTED'] as const) {
    await createApplication({ internshipIdx: 2, student: others[k++ % others.length], status: s, appliedDaysAgo: int(1, 10) });
  }
  for (const s of ['APPLIED', 'APPLIED', 'UNDER_REVIEW', 'APPLIED', 'SELECTED'] as const) {
    await createApplication({ internshipIdx: 3, student: others[k++ % others.length], status: s, placement: s === 'SELECTED' ? 'ONGOING' : undefined, appliedDaysAgo: int(1, 8) });
  }
  await prisma.counter.create({ data: { key: `APP-${NOW.getFullYear()}`, value: appSeq } });

  // ── Schemes ───────────────────────────────────────────────────────────────
  const comms = staff.get('comms')!;
  for (const s of D.SCHEMES) {
    const slug = s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    await prisma.scheme.create({
      data: {
        ...s,
        slug,
        officialUrl: s.officialUrl,
        translations: s.translations ?? undefined,
        createdById: comms.id,
        verifiedById: s.status === 'PUBLISHED' ? mla.id : null,
        lastVerifiedAt: s.status === 'PUBLISHED' ? daysAgo(int(5, 40)) : null,
        createdAt: daysAgo(int(40, 90)),
      },
    });
  }

  // ── Announcements ─────────────────────────────────────────────────────────
  const ward5 = localities.find((l) => l.code === 'W05')!;
  const announcements: Omit<Prisma.AnnouncementCreateManyInput, 'createdById'>[] = [
    {
      type: 'MEETING',
      title: 'Janata Darbar every Saturday at the constituency office',
      body: 'The MLA meets citizens in person every Saturday from 10:00 to 13:00 at the Jan Sampark Karyalay, Station Road. Bring your complaint docket number if you are following up on an existing complaint. You can also book an appointment from the app.',
      translations: {
        mr: { title: 'दर शनिवारी संपर्क कार्यालयात जनता दरबार', body: 'आमदार दर शनिवारी सकाळी १० ते दुपारी १ या वेळेत जन संपर्क कार्यालय, स्टेशन रोड येथे नागरिकांना प्रत्यक्ष भेटतात. आधीच्या तक्रारीचा पाठपुरावा करायचा असल्यास डॉकेट क्रमांक सोबत आणा. ॲपमधून भेटीची वेळही घेता येईल.' },
        hi: { title: 'हर शनिवार संपर्क कार्यालय में जनता दरबार', body: 'विधायक हर शनिवार सुबह 10 से दोपहर 1 बजे तक जन संपर्क कार्यालय, स्टेशन रोड पर नागरिकों से मिलते हैं। पुरानी शिकायत के बारे में आ रहे हैं तो डॉकेट नंबर साथ लाएँ। ऐप से भेंट का समय भी ले सकते हैं।' },
      },
      isPinned: true,
      publishedAt: daysAgo(30),
    },
    {
      type: 'DEVELOPMENT',
      title: 'Resurfacing of Station Road from next Monday',
      body: 'The Public Works Department will resurface Station Road between the bus stand and the railway crossing over ten days. Traffic will be diverted through Market Yard Road. Please cooperate with the traffic wardens.',
      translations: {
        mr: { title: 'पुढील सोमवारपासून स्टेशन रोडचे डांबरीकरण', body: 'सार्वजनिक बांधकाम विभाग बस स्थानक ते रेल्वे फाटक दरम्यान स्टेशन रोडचे दहा दिवसांत डांबरीकरण करणार आहे. वाहतूक मार्केट यार्ड रोडमार्गे वळवली जाईल.' },
      },
      publishedAt: daysAgo(2),
    },
    {
      type: 'PUBLIC_SERVICE',
      title: 'Free health check-up camp at Pimpalgaon PHC',
      body: 'A free health check-up camp with specialists in general medicine, eye care and women’s health will be held at the Pimpalgaon primary health centre. Blood sugar, blood pressure and haemoglobin tests are free. Register from the Events section of the app.',
      translations: {
        mr: { title: 'पिंपळगाव प्राथमिक आरोग्य केंद्रात मोफत आरोग्य तपासणी शिबिर', body: 'पिंपळगाव प्राथमिक आरोग्य केंद्रात सामान्य औषधोपचार, नेत्र तपासणी व महिला आरोग्य तज्ज्ञांचे मोफत तपासणी शिबिर होणार आहे. रक्तातील साखर, रक्तदाब व हिमोग्लोबिन तपासणी मोफत. ॲपच्या कार्यक्रम विभागातून नोंदणी करा.' },
        hi: { title: 'पिंपलगांव प्राथमिक स्वास्थ्य केंद्र में निःशुल्क स्वास्थ्य जाँच शिविर', body: 'पिंपलगांव प्राथमिक स्वास्थ्य केंद्र में सामान्य चिकित्सा, नेत्र और महिला स्वास्थ्य विशेषज्ञों का निःशुल्क जाँच शिविर होगा। शुगर, बीपी और हीमोग्लोबिन जाँच निःशुल्क। ऐप के कार्यक्रम सेक्शन से पंजीकरण करें।' },
      },
      publishedAt: daysAgo(4),
    },
    {
      type: 'INTERNSHIP',
      title: 'Applications open: four internships at the MLA office',
      body: 'Students can now apply for internships in data analysis, communications, policy research and the grievance desk. Stipends are paid. Apply from the Internships section of the app before the deadlines.',
      audience: 'STUDENTS',
      publishedAt: daysAgo(6),
    },
    {
      type: 'GRIEVANCE_UPDATE',
      title: 'Water supply restored in Gandhi Nagar after pipeline repair',
      body: 'The burst main pipeline near the water tank has been repaired. Regular supply to Ward 3 · Gandhi Nagar resumes from this evening. Thank you to everyone who reported the problem on Jan Sampark.',
      publishedAt: daysAgo(9),
    },
    {
      type: 'NOTICE',
      title: 'Aadhaar update camp at the Gram Panchayat office',
      body: 'An Aadhaar enrolment and update camp will be held at the Wadgaon Budruk Gram Panchayat office. Bring your original documents for address or date-of-birth changes. Mobile number updates are also available.',
      publishedAt: daysAgo(12),
    },
    {
      type: 'DEVELOPMENT',
      title: 'New borewell commissioned in Nandgaon',
      body: 'A new borewell with a 10,000-litre storage tank has been commissioned at Nandgaon under the MLA local area development fund, serving about 120 households on the eastern side of the village.',
      translations: { mr: { title: 'नांदगावमध्ये नवीन बोअरवेल कार्यान्वित', body: 'आमदार स्थानिक विकास निधीतून नांदगाव येथे १०,००० लिटर साठवण टाकीसह नवीन बोअरवेल कार्यान्वित झाली आहे. यामुळे गावाच्या पूर्व भागातील सुमारे १२० कुटुंबांना पाणी मिळेल.' } },
      publishedAt: daysAgo(18),
    },
    {
      type: 'PUBLIC_SERVICE',
      title: 'Scheduled power shutdown in Market Yard for maintenance',
      body: 'MSEDCL will carry out transformer maintenance in Ward 5 · Market Yard on Thursday from 09:00 to 14:00. Supply will be off during this period.',
      audience: 'LOCALITY',
      localityId: ward5.id,
      publishedAt: daysAgo(1),
    },
  ];
  for (const a of announcements) {
    await prisma.announcement.create({
      data: { audience: 'ALL', sendPush: true, ...a, status: 'PUBLISHED', createdById: comms.id, approvedById: mla.id, createdAt: a.publishedAt as Date },
    });
  }
  await prisma.announcement.create({
    data: {
      type: 'MEETING',
      title: 'Monsoon preparedness review with department heads',
      body: 'Citizens are invited to share drainage and waterlogging problems in their area before the monsoon preparedness review meeting.',
      status: 'PENDING_APPROVAL',
      createdById: comms.id,
    },
  });
  await prisma.announcement.create({
    data: { type: 'GENERAL', title: 'Office closed for the public holiday', body: 'The constituency office will remain closed on the public holiday. Complaints can still be filed on the app.', status: 'DRAFT', createdById: comms.id },
  });

  // ── Events ────────────────────────────────────────────────────────────────
  const nextSaturday = (() => {
    const d = new Date(NOW);
    d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7));
    d.setUTCHours(4, 30, 0, 0);
    return d;
  })();
  const events = [
    { title: 'Janata Darbar with the MLA', description: 'Meet the MLA in person to discuss problems in your area. Tokens are given on arrival; registered citizens are called first.', type: 'JANATA_DARBAR' as const, venue: 'Jan Sampark Karyalay, Station Road', startsAt: nextSaturday, endsAt: new Date(nextSaturday.getTime() + 3 * HOUR), capacity: 80, status: 'PUBLISHED' as const, translations: { mr: { title: 'आमदारांसोबत जनता दरबार', description: 'आपल्या भागातील समस्यांवर चर्चा करण्यासाठी आमदारांना प्रत्यक्ष भेटा. नोंदणी केलेल्या नागरिकांना प्रथम बोलावले जाईल.' } } },
    { title: 'Free health check-up camp', description: 'General medicine, eye check-up and women’s health. Free blood sugar, BP and haemoglobin tests.', type: 'HEALTH_CAMP' as const, venue: 'Primary Health Centre, Pimpalgaon', localityId: pimpalgaon.id, startsAt: new Date(nextSaturday.getTime() + 8 * DAY), endsAt: new Date(nextSaturday.getTime() + 8 * DAY + 6 * HOUR), capacity: 300, status: 'PUBLISHED' as const },
    { title: 'Career guidance workshop for students', description: 'Session on competitive exams, internships and scholarships, with officers from the district employment office.', type: 'WORKSHOP' as const, venue: 'Shivneri College Auditorium', startsAt: new Date(nextSaturday.getTime() + 13 * DAY), endsAt: new Date(nextSaturday.getTime() + 13 * DAY + 3 * HOUR), capacity: 120, status: 'PUBLISHED' as const },
    { title: 'Gram Sabha on water conservation', description: 'Public meeting on farm ponds and recharge pits ahead of summer.', type: 'PUBLIC_MEETING' as const, venue: 'Gram Panchayat Hall, Nandgaon', localityId: localities.find((l) => l.name === 'Nandgaon')!.id, startsAt: daysAgo(12), endsAt: new Date(daysAgo(12).getTime() + 2 * HOUR), capacity: null, status: 'COMPLETED' as const },
    { title: 'Tree plantation drive', description: 'Plantation of 1,000 saplings along the canal road.', type: 'PROGRAM' as const, venue: 'Canal Road', startsAt: new Date(NOW.getTime() + 30 * DAY), capacity: 200, status: 'DRAFT' as const },
  ];
  for (const [i, e] of events.entries()) {
    const ev = await prisma.event.create({ data: { ...e, createdById: staff.get('front')!.id } });
    if (e.status !== 'DRAFT') {
      const regs = sample(citizens, i === 0 ? 34 : i === 1 ? 52 : i === 3 ? 40 : 18);
      if (i === 0 && !regs.includes(citizens[0])) regs.push(citizens[0]);
      await prisma.eventRegistration.createMany({
        data: regs.map((c) => ({ eventId: ev.id, userId: c.id, attendees: weighted([[1, 6], [2, 3], [3, 1]]), status: e.status === 'COMPLETED' ? (chance(0.8) ? 'ATTENDED' : 'REGISTERED') : 'REGISTERED' })),
      });
    }
    if (i === 2) {
      await prisma.eventRegistration.create({ data: { eventId: ev.id, userId: demo.id, attendees: 1 } });
    }
  }

  // ── Appointment slots & requests ──────────────────────────────────────────
  const front = staff.get('front')!;
  const slotRows: Prisma.AppointmentSlotCreateManyInput[] = [];
  for (let d = 1; d <= 21; d++) {
    const day = new Date(NOW.getTime() + d * DAY);
    if (![1, 3, 5].includes(day.getUTCDay())) continue;
    for (let m = 0; m < 6; m++) {
      const start = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 4, 30) + m * 30 * 60000);
      slotRows.push({ startsAt: start, endsAt: new Date(start.getTime() + 30 * 60000), capacity: 3, location: 'Jan Sampark Karyalay, Station Road' });
    }
  }
  await prisma.appointmentSlot.createMany({ data: slotRows });
  const slots = await prisma.appointmentSlot.findMany({ orderBy: { startsAt: 'asc' } });

  const reasons = ['GRIEVANCE_FOLLOW_UP', 'PERSONAL_MEETING', 'DELEGATION', 'INVITATION', 'DOCUMENT_SUPPORT'] as const;
  const purposes: Record<(typeof reasons)[number], string[]> = {
    GRIEVANCE_FOLLOW_UP: ['Water problem in our lane is still not solved after three weeks.', 'Road repair promised in the last meeting has not started.'],
    PERSONAL_MEETING: ['Need guidance for my son’s admission to an engineering college.', 'Request for help with a medical emergency in the family.'],
    DELEGATION: ['Delegation of Pimpalgaon farmers about crop insurance claims.', 'Women’s self-help group wants to discuss a market shed.'],
    INVITATION: ['Invite the MLA to the annual day of Shivneri College.', 'Invitation for the Ganesh festival inauguration.'],
    DOCUMENT_SUPPORT: ['Recommendation letter needed for a scholarship application.', 'Help with a pending domicile certificate.'],
  };
  let aptSeq = 0;
  for (let i = 0; i < 26; i++) {
    const citizen = i === 0 ? citizens[0] : pick(citizens);
    const reason = pick(reasons);
    const status = i === 0 ? 'CONFIRMED' : weighted([['REQUESTED', 9], ['CONFIRMED', 6], ['RESCHEDULED', 2], ['COMPLETED', 6], ['REJECTED', 2], ['CANCELLED', 1]] as const);
    const past = status === 'COMPLETED' || status === 'REJECTED' || status === 'CANCELLED';
    const slot = !past && chance(0.6) ? pick(slots) : null;
    const scheduledAt = status === 'CONFIRMED' || status === 'RESCHEDULED' ? slot?.startsAt ?? pick(slots).startsAt : status === 'COMPLETED' ? officeTime(int(2, 30)) : null;
    aptSeq++;
    await prisma.appointment.create({
      data: {
        referenceNo: `APT-${NOW.getFullYear()}-${String(aptSeq).padStart(5, '0')}`,
        citizenId: citizen.id,
        reason,
        purpose: pick(purposes[reason]),
        preferredDate: slot?.startsAt ?? (past ? daysAgo(int(3, 30)) : new Date(NOW.getTime() + int(2, 14) * DAY)),
        slotId: slot?.id ?? null,
        peopleCount: reason === 'DELEGATION' ? int(3, 8) : 1,
        status,
        scheduledAt,
        location: scheduledAt ? 'Jan Sampark Karyalay, Station Road' : null,
        officeNote:
          status === 'CONFIRMED' ? 'Please arrive 10 minutes early and bring your documents.' : status === 'RESCHEDULED' ? 'The MLA will be in Mumbai for the session. Your meeting has been moved.' : status === 'REJECTED' ? 'This matter is handled by the Tehsil office directly. Please visit the Setu centre.' : null,
        handledById: status === 'REQUESTED' ? null : front.id,
        createdAt: past ? daysAgo(int(10, 40)) : daysAgo(int(0, 6)),
      },
    });
  }
  await prisma.counter.create({ data: { key: `APT-${NOW.getFullYear()}`, value: aptSeq } });

  // ── Notifications & audit trail ───────────────────────────────────────────
  if (demoNotifications.length) await prisma.notification.createMany({ data: demoNotifications });
  await prisma.notification.createMany({
    data: [
      { userId: demo.id, type: 'APPLICATION_UPDATE', title: 'Internship application APP-2026-00008', body: 'Your application for “Constituency Data Analyst Intern” is now: Shortlisted.', data: {}, createdAt: daysAgo(3) },
      { userId: demo.id, type: 'APPLICATION_UPDATE', title: 'Certificate issued', body: 'Your completion certificate CERT-2026-00001 for “Full-Stack Developer Intern — Jan Sampark Platform” is ready to download.', data: {}, createdAt: daysAgo(20), readAt: daysAgo(19) },
      { userId: citizens[0].id, type: 'APPOINTMENT_UPDATE', title: 'भेटीची निश्चिती', body: 'आपली भेट APT-2026-00001 निश्चित झाली आहे. कृपया १० मिनिटे आधी या.', data: {}, createdAt: daysAgo(1) },
    ],
  });
  for (const s of staff.values()) {
    for (let d = 0; d < 6; d++) {
      auditRows.push({ actorId: s.id, action: 'auth.login', entityType: 'User', entityId: s.id, summary: 'Signed in to the dashboard', ip: '10.0.0.12', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', createdAt: officeTime(d * 2) });
    }
  }
  auditRows.push({ actorId: mla.id, action: 'report.exported', entityType: 'Report', summary: 'Exported grievance summary PDF (All time)', createdAt: daysAgo(7) });
  for (let i = 0; i < auditRows.length; i += 1000) await prisma.auditLog.createMany({ data: auditRows.slice(i, i + 1000) });

  // ── Summary ───────────────────────────────────────────────────────────────
  const counts = await Promise.all([prisma.user.count(), prisma.complaint.count(), prisma.internshipApplication.count(), prisma.auditLog.count()]);
  console.log(`\nDone. ${counts[0]} users, ${counts[1]} complaints, ${counts[2]} internship applications, ${counts[3]} audit entries.\n`);
  console.log('Dashboard sign-in (http://localhost:5173)');
  console.log(`  MLA / Super Admin   ${mla.email}  /  ${process.env.SEED_ADMIN_PASSWORD ?? 'JanSampark@2026'}`);
  for (const s of staffSpec) console.log(`  ${s.designation.padEnd(34)} ${s.email}  /  ${process.env.SEED_STAFF_PASSWORD ?? 'Staff@2026'}`);
  console.log('\nMobile app sign-in (OTP is shown in the app while OTP_DEV_MODE=true)');
  console.log(`  Citizen   +91 98765 43210  (Sunita Waghmare, Pimpalgaon)`);
  console.log(`  Student   +91 91234 56780  (Aditya Joshi)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
