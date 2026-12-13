import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { parse, uuid } from '../../lib/validation.js';
import { badRequest, forbidden, notFound } from '../../lib/errors.js';
import { fileView, verifyFileToken } from '../../lib/fileUrls.js';
import { PERMISSIONS } from '../../lib/permissions.js';
import { authenticate, currentUser, hasPermission, type AuthUser } from '../../middleware/auth.js';
import { storage, storeFile } from '../../services/storage.service.js';
import { audit } from '../../services/audit.service.js';
import type { StoredFile } from '../../generated/prisma/client.js';

export const filesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 5 },
});

const uploadablePurpose = z.enum(['COMPLAINT_ATTACHMENT', 'RESUME', 'PUBLIC_ASSET']);

/** Upload a single file (multipart field "file", text field "purpose"). */
filesRouter.post('/', authenticate, upload.single('file'), async (req, res) => {
  const user = currentUser(req);
  const { purpose } = parse(z.object({ purpose: uploadablePurpose }), req.body);
  if (!req.file) throw badRequest('Attach a file in the "file" field', 'FILE_REQUIRED');

  if (purpose === 'PUBLIC_ASSET') {
    const canPublish =
      hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_CREATE) ||
      hasPermission(user, PERMISSIONS.ANNOUNCEMENTS_PUBLISH) ||
      hasPermission(user, PERMISSIONS.SCHEMES_MANAGE) ||
      hasPermission(user, PERMISSIONS.EVENTS_MANAGE);
    if (!canPublish) throw forbidden('Only office staff can upload public files');
  }
  if (purpose === 'RESUME' && user.role !== 'STUDENT' && user.role !== 'CITIZEN') {
    throw forbidden('Only students can upload a resume');
  }

  const file = await storeFile({
    buffer: req.file.buffer,
    originalName: req.file.originalname,
    purpose,
    ownerId: user.id,
  });
  res.status(201).json({ ...fileView(file), purpose: file.purpose });
});

/** Decides whether a signed-in user may read a stored file. */
async function canAccess(user: AuthUser, file: StoredFile): Promise<boolean> {
  if (file.purpose === 'PUBLIC_ASSET') return true;
  if (file.ownerId === user.id) return true;

  switch (file.purpose) {
    case 'COMPLAINT_ATTACHMENT': {
      const attachment = await prisma.complaintAttachment.findUnique({
        where: { fileId: file.id },
        include: { complaint: { select: { citizenId: true, assignedToId: true } } },
      });
      if (!attachment) return false;
      if (attachment.complaint.citizenId === user.id && !attachment.isInternal) return true;
      if (hasPermission(user, PERMISSIONS.COMPLAINTS_VIEW)) return true;
      return hasPermission(user, PERMISSIONS.COMPLAINTS_UPDATE) && attachment.complaint.assignedToId === user.id;
    }
    case 'RESUME':
      return hasPermission(user, PERMISSIONS.APPLICATIONS_REVIEW);
    case 'CERTIFICATE':
      return hasPermission(user, PERMISSIONS.CERTIFICATES_ISSUE) || hasPermission(user, PERMISSIONS.APPLICATIONS_REVIEW);
    default:
      return false;
  }
}

/** File metadata plus a fresh signed URL, after an access check. */
filesRouter.get('/:id', authenticate, async (req, res) => {
  const id = parse(uuid, req.params.id);
  const user = currentUser(req);
  const file = await prisma.storedFile.findUnique({ where: { id } });
  if (!file || !(await canAccess(user, file))) throw notFound('File');

  if ((user.role === 'STAFF' || user.role === 'ADMIN') && (file.purpose === 'RESUME' || file.purpose === 'CERTIFICATE')) {
    await audit(req, {
      action: 'file.accessed',
      entityType: 'StoredFile',
      entityId: file.id,
      summary: `Opened ${file.purpose.toLowerCase()} “${file.originalName}”`,
    });
  }
  res.json({ ...fileView(file), purpose: file.purpose });
});

async function streamFile(res: Response, file: StoredFile, download: boolean) {
  if (!(await storage.exists(file.storageKey))) throw notFound('File');
  const encoded = encodeURIComponent(file.originalName);
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Length', String(file.sizeBytes));
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${encoded}`);
  res.setHeader('Cache-Control', 'private, max-age=600');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  storage.stream(file.storageKey).pipe(res);
}

/**
 * Streams file bytes. Accepts either a signed `?token=` (for <img> tags and
 * download links) or a Bearer token with the same access check as above.
 */
filesRouter.get('/:id/content', async (req: Request, res: Response, next) => {
  const id = parse(uuid, req.params.id);
  const download = req.query.download === '1';
  const token = typeof req.query.token === 'string' ? req.query.token : undefined;

  if (token) {
    if (!verifyFileToken(token, id)) throw forbidden('This link has expired. Refresh the page to get a new one.', 'LINK_EXPIRED');
    const file = await prisma.storedFile.findUnique({ where: { id } });
    if (!file) throw notFound('File');
    await streamFile(res, file, download);
    return;
  }

  await authenticate(req, res, async () => {
    const file = await prisma.storedFile.findUnique({ where: { id } });
    if (!file || !(await canAccess(currentUser(req), file))) {
      next(notFound('File'));
      return;
    }
    await streamFile(res, file, download);
  });
});
