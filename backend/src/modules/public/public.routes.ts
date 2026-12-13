import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid } from '../../lib/validation.js';
import { notFound } from '../../lib/errors.js';
import { localizedName, requestLang } from '../../lib/i18n.js';
import { optionalAuth } from '../../middleware/auth.js';
import { storage } from '../../services/storage.service.js';
import { getOfficeSettings } from '../../services/settings.service.js';
import { CONSENT_VERSION } from '../auth/auth.routes.js';
import { SCHEME_DISCLAIMER } from '../schemes/schemes.routes.js';
import { MAX_ATTACHMENTS } from '../complaints/complaints.routes.js';
import { env } from '../../config/env.js';

/** Unauthenticated lookups used by the apps before and during sign-up — /api/v1/public */
export const publicRouter = Router();
publicRouter.use(optionalAuth);

publicRouter.get('/config', async (req, res) => {
  const office = await getOfficeSettings();
  const lang = requestLang(req);
  res.json({
    appName: 'Jan Sampark',
    tagline: 'Connecting Citizens. Empowering Students. Strengthening Public Service.',
    developedBy: 'NKSKILLEDGE Private Limited',
    office: {
      mlaName: office.mlaName,
      officeName: office.officeName,
      constituencyName: office.constituencyName,
      district: office.district,
      officeAddress: office.officeAddress,
      helpline: office.helpline,
      email: office.email,
      officeHours: office.officeHours,
      whatsapp: office.whatsapp,
      website: office.website,
    },
    languages: [
      { code: 'EN', label: 'English' },
      { code: 'HI', label: 'हिन्दी' },
      { code: 'MR', label: 'मराठी' },
    ],
    consentVersion: CONSENT_VERSION,
    schemeDisclaimer: SCHEME_DISCLAIMER[lang],
    limits: { maxAttachments: MAX_ATTACHMENTS, maxUploadMb: env.MAX_UPLOAD_MB },
  });
});

publicRouter.get('/constituencies', async (req, res) => {
  const lang = requestLang(req);
  const rows = await prisma.constituency.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { localities: { where: { isActive: true } } } } },
  });
  res.json(rows.map((c) => ({ id: c.id, code: c.code, name: localizedName(c, lang), district: c.district, localityCount: c._count.localities })));
});

publicRouter.get('/localities', async (req, res) => {
  const lang = requestLang(req);
  const f = parse(
    z.object({
      constituencyId: uuid.optional(),
      type: z.enum(['VILLAGE', 'WARD']).optional(),
      q: z.string().trim().max(60).optional(),
    }),
    req.query,
  );
  const rows = await prisma.locality.findMany({
    where: {
      isActive: true,
      ...(f.constituencyId ? { constituencyId: f.constituencyId } : {}),
      ...(f.type ? { type: f.type } : {}),
      ...(f.q
        ? {
            OR: [
              { name: { contains: f.q, mode: 'insensitive' } },
              { nameMr: { contains: f.q } },
              { nameHi: { contains: f.q } },
            ],
          }
        : {}),
    },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  });
  res.json(rows.map((l) => ({ id: l.id, type: l.type, name: localizedName(l, lang), nameEn: l.name, code: l.code, constituencyId: l.constituencyId })));
});

publicRouter.get('/complaint-categories', async (req, res) => {
  const lang = requestLang(req);
  const rows = await prisma.complaintCategory.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  res.json(rows.map((c) => ({ id: c.id, slug: c.slug, name: localizedName(c, lang), description: c.description, icon: c.icon, slaDays: c.slaDays })));
});

/** Public images and documents attached to announcements, schemes and events. */
publicRouter.get('/files/:id', async (req, res) => {
  const id = parse(uuid, req.params.id);
  const file = await prisma.storedFile.findFirst({ where: { id, purpose: 'PUBLIC_ASSET' } });
  if (!file || !(await storage.exists(file.storageKey))) throw notFound('File');
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  storage.stream(file.storageKey).pipe(res);
});

/** Anyone can check that a certificate is genuine using the code printed on it. */
publicRouter.get('/certificates/verify/:code', async (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const cert = await prisma.certificate.findUnique({
    where: { verificationCode: code },
    include: {
      application: {
        select: {
          student: { select: { name: true } },
          internship: { select: { title: true, department: true, durationWeeks: true } },
          placement: { select: { joiningDate: true, completedAt: true, endDate: true } },
        },
      },
    },
  });
  if (!cert) {
    res.status(404).json({ valid: false, message: 'No certificate matches this code' });
    return;
  }
  const office = await getOfficeSettings();
  res.json({
    valid: !cert.revokedAt,
    status: cert.revokedAt ? 'REVOKED' : 'VALID',
    certificateNo: cert.certificateNo,
    studentName: cert.application.student.name,
    internshipTitle: cert.application.internship.title,
    department: cert.application.internship.department,
    startDate: cert.application.placement?.joiningDate ?? null,
    endDate: cert.application.placement?.completedAt ?? cert.application.placement?.endDate ?? null,
    issuedAt: cert.issuedAt,
    issuedBy: `${office.officeName}, ${office.constituencyName}`,
  });
});
