import { createReadStream } from 'node:fs';
import { mkdir, rm, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { env } from '../config/env.js';
import { prisma, type Tx } from '../lib/prisma.js';
import { sha256 } from '../lib/crypto.js';
import { badRequest } from '../lib/errors.js';
import type { FilePurpose } from '../generated/prisma/enums.js';

/**
 * Storage driver abstraction. The default driver writes to local disk outside
 * the web root; an S3 / Azure Blob / GCS driver can implement the same
 * interface for cloud deployments without touching the rest of the code.
 */
export interface StorageDriver {
  put(key: string, data: Buffer): Promise<void>;
  stream(key: string): NodeJS.ReadableStream;
  remove(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

class LocalDiskDriver implements StorageDriver {
  constructor(private readonly root: string) {}

  private resolve(key: string) {
    const full = path.resolve(this.root, key);
    // Defence in depth against path traversal in storage keys.
    if (!full.startsWith(path.resolve(this.root))) throw new Error('Invalid storage key');
    return full;
  }

  async put(key: string, data: Buffer) {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data, { flag: 'wx' });
  }

  stream(key: string) {
    return createReadStream(this.resolve(key));
  }

  async remove(key: string) {
    await rm(this.resolve(key), { force: true });
  }

  async exists(key: string) {
    try {
      await stat(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }
}

export const storage: StorageDriver = new LocalDiskDriver(path.resolve(env.STORAGE_DIR, 'files'));

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PDF = ['application/pdf'];

/** Allowed content types per purpose, checked against the file's real bytes, not its extension. */
export const ALLOWED_TYPES: Record<FilePurpose, string[]> = {
  COMPLAINT_ATTACHMENT: [...IMAGE_TYPES, ...PDF],
  RESUME: PDF,
  PUBLIC_ASSET: [...IMAGE_TYPES, ...PDF],
  CERTIFICATE: PDF,
};

const EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const safeName = (name: string) =>
  name
    .normalize('NFKC')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .slice(0, 150) || 'file';

export async function storeFile(
  input: { buffer: Buffer; originalName: string; purpose: FilePurpose; ownerId: string | null },
  tx: Tx | typeof prisma = prisma,
) {
  const detected = await fileTypeFromBuffer(input.buffer);
  const allowed = ALLOWED_TYPES[input.purpose];
  if (!detected || !allowed.includes(detected.mime)) {
    throw badRequest(
      `This file type is not allowed. Accepted: ${allowed.map((m) => EXT[m]?.slice(1).toUpperCase()).join(', ')}`,
      'UNSUPPORTED_FILE_TYPE',
    );
  }

  const now = new Date();
  const key = `${input.purpose.toLowerCase()}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${randomUUID()}${EXT[detected.mime]}`;
  await storage.put(key, input.buffer);

  try {
    return await tx.storedFile.create({
      data: {
        ownerId: input.ownerId,
        purpose: input.purpose,
        originalName: safeName(input.originalName),
        mimeType: detected.mime,
        sizeBytes: input.buffer.length,
        storageKey: key,
        sha256: sha256(input.buffer),
      },
    });
  } catch (err) {
    await storage.remove(key);
    throw err;
  }
}

export async function deleteStoredFile(fileId: string) {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return;
  await prisma.storedFile.delete({ where: { id: fileId } });
  await storage.remove(file.storageKey);
}
