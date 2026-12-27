import {
  BadRequestException, NotFoundException, PayloadTooLargeException, StreamableFile,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { Attachment } from '@prisma/client';
import { constants } from 'node:fs';
import { lstat, mkdir, open, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, join } from 'node:path';

export function maxAttachmentBytes() {
  return Number(process.env.MAX_ATTACHMENT_SIZE_MB ?? 15) * 1024 * 1024;
}

const formats = [
  {
    mime: 'application/pdf', extensions: ['.pdf'],
    matches: (data: Buffer) => /^%PDF-(1\.[0-7]|2\.0)\s/.test(data.toString('latin1', 0, 9)) &&
      /%%EOF\s*$/.test(data.subarray(-1024).toString('latin1')),
  },
  {
    mime: 'image/png', extensions: ['.png'],
    matches: (data: Buffer) => data.length > 45 &&
      data.subarray(0, 16).equals(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')) &&
      data.subarray(-12).equals(Buffer.from('0000000049454e44ae426082', 'hex')),
  },
  {
    mime: 'image/jpeg', extensions: ['.jpg', '.jpeg'],
    matches: (data: Buffer) => data.length > 10 &&
      data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) &&
      data.subarray(-2).equals(Buffer.from('ffd9', 'hex')),
  },
];

export function validateFile(file?: Express.Multer.File) {
  if (!file?.buffer?.length) throw new BadRequestException('أرفق ملفًا غير فارغ.');
  if (file.buffer.length > maxAttachmentBytes()) throw new PayloadTooLargeException('حجم المرفق كبير.');
  const name = file.originalname.trim();
  if (name.length > 255 || /[\x00-\x1f\x7f/\\:\u202a-\u202e\u2066-\u2069]/.test(name)) {
    throw new BadRequestException('اسم الملف غير صالح.');
  }
  const format = formats.find(f => f.mime === file.mimetype);
  if (!format || !format.extensions.includes(extname(name).toLowerCase()) ||
      !format.matches(file.buffer)) {
    throw new UnsupportedMediaTypeException('يجب أن يتطابق محتوى الملف ونوعه وامتداده مع PDF أو PNG أو JPEG.');
  }
  return { originalName: name, mimeType: format.mime, sizeBytes: file.buffer.length };
}

// Storage keys are generated internally. Never construct a path from a client filename.
function storagePath(key: string) {
  if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(key)) {
    throw new NotFoundException('المرفق غير موجود.');
  }
  return join(process.env.STORAGE_UPLOADS_DIR!, key);
}

export async function saveFile(data: Buffer) {
  await mkdir(process.env.STORAGE_UPLOADS_DIR!, { recursive: true, mode: 0o700 });
  const key = randomUUID();
  const handle = await open(storagePath(key), 'wx', 0o600);
  try {
    try {
      await handle.writeFile(data);
    } finally {
      await handle.close();
    }
    return key;
  } catch (error) {
    await removeFile(key);
    throw error;
  }
}

export function removeFile(key: string) {
  return unlink(storagePath(key));
}

export async function openStoredAttachment(row: Pick<Attachment, 'storageKey' | 'sizeBytes'>) {
  const missing = new NotFoundException('المرفق غير موجود.');
  const path = storagePath(row.storageKey);
  const expected = await lstat(path).catch(() => null);
  if (!expected?.isFile() || expected.size !== row.sizeBytes) throw missing;
  const handle = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0)).catch(() => null);
  if (!handle) throw missing;
  try {
    const file = await handle.stat();
    if (!file.isFile() || file.size !== row.sizeBytes ||
        file.dev !== expected.dev || file.ino !== expected.ino) throw missing;
    return handle.createReadStream();
  } catch (error) {
    await handle.close();
    throw error;
  }
}

export async function openFile(row: Pick<Attachment, 'storageKey' | 'mimeType' | 'sizeBytes'>) {
  const format = formats.find(f => f.mime === row.mimeType);
  if (!format) throw new NotFoundException('المرفق غير موجود.');
  return new StreamableFile(await openStoredAttachment(row), {
    type: format.mime,
    disposition: 'attachment; filename="attachment' + format.extensions[0] + '"',
    length: row.sizeBytes,
  });
}
