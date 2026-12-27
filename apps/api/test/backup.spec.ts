import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import { AuditAction, RoleCode } from '@traditional-medicine/shared';
import { AuditService } from '../src/audit/audit.service';
import { BackupController } from '../src/backup/backup.controller';
import { BackupService } from '../src/backup/backup.service';
import * as pg from '../src/backup/database-dump';
import { REQUIRED_ROLES } from '../src/common/access';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Local backups', () => {
  const actor = randomUUID();
  const storageKey = randomUUID();
  const previous = process.env;
  const db = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ snapshot: 'snapshot-id' }]),
    attachment: { findMany: jest.fn() },
  };
  const audit = { record: jest.fn() };
  const service = new BackupService(db as unknown as PrismaService, audit as unknown as AuditService);
  let dir: string, uploads: string, backups: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'tm-backup-test-'));
    uploads = join(dir, 'uploads');
    backups = join(dir, 'backups');
    await mkdir(uploads);
    process.env = { ...previous, STORAGE_UPLOADS_DIR: uploads, STORAGE_BACKUPS_DIR: backups };
    db.$transaction.mockImplementation(work => work(db));
    db.attachment.findMany.mockResolvedValue([{ storageKey, sizeBytes: 4 }]);
    await writeFile(join(uploads, storageKey), 'data');
    jest.spyOn(pg, 'dumpDatabase').mockImplementation(async (_, stage) => {
      await writeFile(join(stage, 'database.dump'), 'PGDMP');
      return 'public';
    });
  });

  afterEach(async () => {
    process.env = previous;
    jest.restoreAllMocks();
    if (dirname(resolve(dir)) === resolve(tmpdir())) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('requires administrator access for export and listing', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, BackupController)).toEqual([RoleCode.SYSTEM_ADMIN]);
  });

  it('passes DB connection options only to the child environment and quotes schema names', () => {
    const uri = new URL('postgresql://user:dummy%40sample@localhost:5437/mydb?schema=Demo&sslmode=require');
    const { options, args } = pg.dumpOptions(uri, 'snapshot-id', dir);
    expect(options.env).toMatchObject({
      PGHOST: 'localhost', PGPORT: '5437', PGDATABASE: 'mydb', PGSSLMODE: 'require',
      PGUSER: 'user', PGPASSWORD: 'dummy@sample',
    });
    expect(options.shell).toBe(false);
    expect(args.join(' ')).not.toContain('dummy');
    expect(args).toContain('--schema="Demo"');
    expect(args).toContain('--snapshot=snapshot-id');
    uri.searchParams.set('schema', '*');
    expect(() => pg.dumpOptions(uri, 'snapshot-id', dir)).toThrow();
  });

  it('publishes only a complete dump and files visible in the same DB snapshot', async () => {
    await writeFile(join(uploads, 'unreferenced'), 'skip');
    const summary = await service.create(actor);
    expect(db.$transaction.mock.calls[0][1].isolationLevel).toBe(Prisma.TransactionIsolationLevel.RepeatableRead);
    expect(pg.dumpDatabase).toHaveBeenCalledWith('snapshot-id', expect.any(String));
    expect(summary).toMatchObject({ attachmentCount: 1, attachmentBytes: 4, databaseBytes: 5 });
    expect(JSON.stringify(summary)).not.toContain('storageKey');
    expect(audit.record).toHaveBeenCalledWith(db, actor, AuditAction.BACKUP_EXPORTED, 'Backup', summary.id, summary);

    const location = join(backups, summary.id);
    expect(await readdir(join(location, 'uploads'))).toEqual([storageKey]);
    expect(await readFile(join(location, 'uploads', storageKey), 'utf8')).toBe('data');
    expect(JSON.parse(await readFile(join(location, 'manifest.json'), 'utf8'))).toEqual(summary);
    await mkdir(join(backups, '.partial-xyz'));
    await mkdir(join(backups, '20260101T000000000Z-' + randomUUID()));
    const page = { page: 1, pageSize: 10 };
    expect(await service.list(page)).toEqual({ ...page, total: 1, items: [summary] });
    await writeFile(join(location, 'database.dump'), '');
    expect((await service.list(page)).total).toBe(0);
  });

  it.each(['dump', 'missing', 'traversal', 'audit', 'commit'])(
    'removes incomplete data on %s failure without exposing system paths',
    async fault => {
      if (fault === 'dump') jest.mocked(pg.dumpDatabase).mockRejectedValueOnce(new Error('failed'));
      if (fault === 'missing' || fault === 'traversal') {
        db.attachment.findMany.mockResolvedValueOnce([
          { storageKey: fault === 'missing' ? randomUUID() : '../escape', sizeBytes: 4 },
        ]);
      }
      if (fault === 'audit') audit.record.mockRejectedValueOnce(new Error('failed'));
      if (fault === 'commit') db.$transaction
        .mockImplementationOnce(work => work(db))
        .mockImplementationOnce(async work => { await work(db); throw new Error('failed'); });
      await expect(service.create(actor)).rejects.toMatchObject({ status: 503 });
      expect(await readdir(backups)).toEqual([]);
      expect(await readFile(join(uploads, storageKey), 'utf8')).toBe('data');
    },
  );
});
