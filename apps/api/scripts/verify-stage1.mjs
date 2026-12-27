import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const windows = process.platform === 'win32';
const defaultBin = windows && process.env.ProgramFiles && join(process.env.ProgramFiles, 'PostgreSQL', '17', 'bin');
const bin = process.env.PG_BIN_DIR || (defaultBin && existsSync(defaultBin) ? defaultBin : '');
const executable = name => join(bin, windows ? name + '.exe' : name);
const cwd = resolve(import.meta.dirname, '..');
const host = '127.0.0.1';
const db = 'am_api_test';
const restored = 'am_restored_test';
const secret = () => randomBytes(32).toString('hex');

async function freePort() {
  const probe = createServer().listen(0, host);
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise((ok, fail) => probe.close(error => error ? fail(error) : ok()));
  return String(port);
}

// Use new credentials and a new local cluster even if the caller normally uses another database.
const version = execFileSync(executable('pg_ctl'), ['--version'], { encoding: 'utf8', windowsHide: true });
if (!/\b17\./.test(version)) throw Error('تتطلب اختبارات المرحلة الأولى أدوات PostgreSQL 17.');
const port = await freePort();
const root = realpathSync(tmpdir());
const dir = mkdtempSync(join(root, 'am-check-'));
const data = join(dir, 'data');
const backups = join(dir, 'backups');
const uploads = join(dir, 'uploads');
const password = secret();
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(PG|SEED_|API_|JWT_|STORAGE_)/i.test(key))),
  NODE_ENV: 'test', PGHOST: host, PGPORT: port, PGUSER: 'am_check', PGPASSWORD: password, PGDATABASE: db,
  PG_BIN_DIR: bin, CORS_ORIGIN: 'http://localhost:3000', JWT_SECRET: secret(), SEED_DEMO: 'true', SEED_PASSWORD: secret(),
  MAX_ATTACHMENT_SIZE_MB: '15', STORAGE_UPLOADS_DIR: uploads, STORAGE_BACKUPS_DIR: backups,
  DATABASE_URL: 'postgresql://am_check:' + password + '@' + host + ':' + port + '/' + db + '?schema=public',
};
function run(file, args, quiet = false) {
  return execFileSync(file, args, {
    cwd, env, windowsHide: true, encoding: 'utf8', stdio: ['ignore', quiet ? 'pipe' : 'inherit', 'inherit'],
  })?.trim();
}
const pg = (name, ...args) => run(executable(name), args);
const prisma = (...args) => run(process.execPath, ['node_modules/prisma/build/index.js', ...args]);
const sql = (name, query) => run(executable('psql'), ['-X', '-w', '-d', name, '-At', '-v', 'ON_ERROR_STOP=1', '-c', query], true);
const counts = 'SELECT (SELECT count(*) FROM "Role"), (SELECT count(*) FROM "User"), ' +
  '(SELECT count(*) FROM "Category"), (SELECT count(DISTINCT status) FROM "KnowledgeItem"), ' +
  '(SELECT count(*) FROM "KnowledgeItem")';

try {
  const credentials = join(dir, 'pw');
  writeFileSync(credentials, password, { mode: 0o600, flag: 'wx' });
  pg('initdb', '-D', data, '-U', env.PGUSER, '-A', 'scram-sha-256', '--pwfile=' + credentials,
    '--no-locale', '-E', 'UTF8', '--no-instructions');
  pg('pg_ctl', '-D', data, '-l', join(dir, 'postgres.log'), '-o', '-p ' + port + ' -h ' + host, '-w', 'start');
  pg('createdb', db);
  prisma('validate');
  prisma('migrate', 'deploy');
  prisma('migrate', 'status');
  for (let i = 0; i < 2; i++) {
    run(process.execPath, ['--import', 'tsx', 'prisma/seed.ts']);
    assert.equal(sql(db, counts), '6|5|8|7|7', 'بيانات التهيئة غير مكتملة أو مكررة');
  }
  run(process.execPath, ['node_modules/jest/bin/jest.js', '--runInBand', '--testRegex=stage1[.]integration[.]ts$']);

  const snapshots = readdirSync(backups);
  assert.equal(snapshots.length, 1);
  const snapshot = join(backups, snapshots[0]);
  pg('createdb', restored);
  sql(restored, 'CREATE EXTENSION IF NOT EXISTS pg_trgm');
  pg('pg_restore', '--exit-on-error', '--single-transaction', '--schema=public', '--no-owner', '--no-privileges',
    '-d', restored, join(snapshot, 'database.dump'));
  assert.equal(sql(restored, counts), sql(db, counts));
  // The export event itself commits after pg_dump has taken the snapshot.
  for (const table of ['Role', 'User', 'Category', 'KnowledgeItem', 'Source', 'ItemSource', 'Keyword', 'ItemKeyword',
    'Review', 'Warning', 'ItemRevision', 'Attachment', 'Notification', 'SearchLog', 'AuditLog', '_prisma_migrations']) {
    const query = 'SELECT row_to_json(t)::text FROM "' + table + '" t';
    const where = table === 'AuditLog' ? " WHERE action <> 'BACKUP_EXPORTED'" : '';
    // Compare only in memory; a failing check must not dump account fields.
    const matches = sql(restored, query + ' ORDER BY 1') === sql(db, query + where + ' ORDER BY 1');
    assert.ok(matches, 'اختلاف بيانات ' + table + ' بعد الاستعادة');
  }
  const keys = sql(restored, 'SELECT "storageKey" FROM "Attachment"').split(/\r?\n/);
  for (const key of keys) {
    assert.match(key, /^[0-9a-f-]{36}$/);
    assert.deepEqual(readFileSync(join(snapshot, 'uploads', key)), readFileSync(join(uploads, key)));
  }
  console.log('اكتملت اختبارات المرحلة الأولى ومطابقة البيانات والملفات المستعادة.');
} finally {
  if (existsSync(join(data, 'postmaster.pid'))) pg('pg_ctl', '-D', data, '-m', 'fast', '-w', 'stop');
  if (dirname(dir) === root && basename(dir).startsWith('am-check-') && realpathSync(dir) === dir) {
    rmSync(dir, { recursive: true, maxRetries: 4, retryDelay: 250 });
  }
}
