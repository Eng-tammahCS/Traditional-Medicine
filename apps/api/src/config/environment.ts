import { resolve, relative, isAbsolute, sep } from 'node:path';

export const workspaceRoot = resolve(__dirname, '../../../..');

function integer(value: unknown, max: number, name: string) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) throw new Error('قيمة غير صالحة للإعداد ' + name);
  return n;
}

function inside(parent: string, child: string) {
  const path = relative(parent, child);
  return path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path);
}

export function validateEnvironment(env: Record<string, string | undefined>) {
  let database: URL, origin: URL;
  try {
    database = new URL(env.DATABASE_URL ?? '');
    origin = new URL(env.CORS_ORIGIN ?? 'http://localhost:3000');
  } catch {
    throw new Error('راجع إعدادات DATABASE_URL وCORS_ORIGIN.');
  }
  if (!['postgres:', 'postgresql:'].includes(database.protocol) || !database.hostname || database.pathname.length < 2) {
    throw new Error('يجب تحديد عنوان قاعدة PostgreSQL واسمها.');
  }
  if (!['https:', 'http:'].includes(origin.protocol) || origin.username || origin.password ||
      origin.search || origin.hash || origin.pathname !== '/' ||
      (env.NODE_ENV === 'production' && origin.protocol !== 'https:')) {
    throw new Error('يجب تحديد أصل واحد موثوق في CORS_ORIGIN.');
  }
  const prefix = env.API_PREFIX ?? 'api/v1';
  if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(prefix)) throw Error('بادئة API_PREFIX غير صالحة.');
  const uploads = resolve(workspaceRoot, env.STORAGE_UPLOADS_DIR || 'storage/uploads');
  const backups = resolve(workspaceRoot, env.STORAGE_BACKUPS_DIR || 'storage/backups');
  if (inside(uploads, backups) || inside(backups, uploads)) {
    throw new Error('يجب فصل مخزن المرفقات عن مجلد النسخ الاحتياطية.');
  }
  const config = {
    API_PORT: String(integer(env.API_PORT ?? 4000, 65535, 'API_PORT')),
    API_PREFIX: prefix,
    CORS_ORIGIN: origin.origin,
    STORAGE_UPLOADS_DIR: uploads,
    STORAGE_BACKUPS_DIR: backups,
    MAX_ATTACHMENT_SIZE_MB: String(integer(env.MAX_ATTACHMENT_SIZE_MB ?? 15, 100, 'MAX_ATTACHMENT_SIZE_MB')),
  };
  // ConfigModule leaves existing environment variables untouched, even if they are relative paths.
  Object.assign(process.env, config);
  return { ...env, ...config };
}
