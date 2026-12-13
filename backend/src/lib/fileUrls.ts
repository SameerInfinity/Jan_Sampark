import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const AUDIENCE = 'jansampark-file';
const TTL = '10m';

/**
 * Files are never served from a public folder. Serializers attach a short-lived
 * signed URL after the caller has passed the access check for the parent record
 * (complaint, application, ...), so <img> tags and download links work without
 * an Authorization header and links stop working after 10 minutes.
 */
export function signedFileUrl(fileId: string) {
  const token = jwt.sign({ fid: fileId }, env.JWT_ACCESS_SECRET, { audience: AUDIENCE, expiresIn: TTL });
  return `/api/v1/files/${fileId}/content?token=${token}`;
}

export function verifyFileToken(token: string, fileId: string) {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { audience: AUDIENCE }) as { fid: string };
    return payload.fid === fileId;
  } catch {
    return false;
  }
}

export const publicFileUrl = (fileId: string) => `/api/v1/public/files/${fileId}`;

export function fileView(file: { id: string; originalName: string; mimeType: string; sizeBytes: number; createdAt?: Date }) {
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    createdAt: file.createdAt,
    url: signedFileUrl(file.id),
  };
}
