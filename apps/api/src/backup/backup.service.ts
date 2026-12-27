import { ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditAction } from '@traditional-medicine/shared';
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { lstat, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { openStoredAttachment } from '../attachments/attachment-file';
import { AuditService } from '../audit/audit.service';
import { PageQueryDto, pagination } from '../common/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { DUMP_TIMEOUT_MS, dumpDatabase } from './database-dump';

type Manifest = {
  id: string;
  createdAt: string;
  schema: string;
  attachmentCount: number;
  attachmentBytes: number;
  databaseBytes: number;
};

const backupName = /^\d{8}T\d{9}Z-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

async function readCompletedBackup(root: string, id: string): Promise<Manifest | null> {
  const directory = join(root, id);
  try {
    const path = join(directory, 'manifest.json');
    const file = await lstat(path);
    if (!file.isFile() || file.size > 4096) return null;
    const { id: savedId, createdAt, schema, attachmentCount, attachmentBytes, databaseBytes } =
      JSON.parse(await readFile(path, 'utf8')) as Manifest;
    if (savedId !== id || typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt)) ||
        typeof schema !== 'string' || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema) ||
        ![attachmentCount, attachmentBytes, databaseBytes].every(n => Number.isSafeInteger(n) && n >= 0)) {
      return null;
    }
    const dump = await lstat(join(directory, 'database.dump'));
    if (!dump.isFile() || !databaseBytes || dump.size !== databaseBytes) return null;
    const uploads = join(directory, 'uploads');
    if (!(await lstat(uploads)).isDirectory() || (await readdir(uploads)).length !== attachmentCount) {
      return null;
    }
    return { id, createdAt, schema, attachmentCount, attachmentBytes, databaseBytes };
  } catch {
    return null;
  }
}

@Injectable()
export class BackupService {
  private running = false;

  constructor(private readonly db: PrismaService, private readonly audit: AuditService) {}

  private async root() {
    const root = resolve(process.env.STORAGE_BACKUPS_DIR!);
    await mkdir(root, { recursive: true, mode: 0o700 });
    return root;
  }

  async list(query: PageQueryDto) {
    const root = await this.root();
    const names = (await readdir(root, { withFileTypes: true }))
      .filter(entry => entry.isDirectory() && backupName.test(entry.name))
      .map(entry => entry.name).sort().reverse();
    const { skip, take } = pagination(query);
    const items: Manifest[] = [];
    let total = 0;
    for (const id of names) {
      const manifest = await readCompletedBackup(root, id);
      if (!manifest) continue;
      if (total >= skip && items.length < take) items.push(manifest);
      total++;
    }
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  private async snapshot(stage: string) {
    // The external pg_dump process and the attachment query must see the exact same committed rows.
    return this.db.$transaction(async tx => {
      const [row] = await tx.$queryRaw<{ snapshot: string }[]>`SELECT pg_export_snapshot() AS snapshot`;
      const schema = await dumpDatabase(row.snapshot, stage);
      const attachments = await tx.attachment.findMany({ select: { storageKey: true, sizeBytes: true } });
      return { schema, attachments };
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: DUMP_TIMEOUT_MS + 30_000,
    });
  }

  async create(actorId: string) {
    if (this.running) throw new ConflictException('هناك نسخة احتياطية قيد الإنشاء.');
    this.running = true;
    try {
      const root = await this.root();
      const createdAt = new Date().toISOString();
      const id = createdAt.replace(/[-.:]/g, '') + '-' + randomUUID();
      const stage = await mkdtemp(join(root, '.partial-'));
      const destination = join(root, id);
      let workingDir = stage;
      try {
        const { schema, attachments } = await this.snapshot(stage);
        const databaseBytes = (await lstat(join(stage, 'database.dump'))).size;
        if (!databaseBytes) throw new Error('ملف قاعدة البيانات فارغ.');
        // Attachments are immutable. Release the DB snapshot before streaming their contents.
        const uploads = join(stage, 'uploads');
        await mkdir(uploads, { mode: 0o700 });
        let attachmentBytes = 0;
        for (const row of attachments) {
          const source = await openStoredAttachment(row);
          const out = createWriteStream(join(uploads, row.storageKey), { flags: 'wx', mode: 0o600 });
          await pipeline(source, out);
          if (out.bytesWritten !== row.sizeBytes) throw new Error('ملف مرفق غير مكتمل.');
          attachmentBytes += out.bytesWritten;
        }
        const manifest: Manifest = {
          id, createdAt, schema, attachmentCount: attachments.length, attachmentBytes, databaseBytes,
        };
        await writeFile(join(stage, 'manifest.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 });
        await this.db.$transaction(async tx => {
          await this.audit.record(tx, actorId, AuditAction.BACKUP_EXPORTED, 'Backup', id, manifest);
          await rename(stage, destination);
          workingDir = destination;
        });
        return manifest;
      } catch (error) {
        if (dirname(workingDir) === root) await rm(workingDir, { recursive: true, force: true });
        throw error;
      }
    } catch {
      throw new ServiceUnavailableException('تعذر إنشاء النسخة الاحتياطية. تحقّق من أداة pg_dump والتخزين والمرفقات.');
    } finally {
      this.running = false;
    }
  }
}
