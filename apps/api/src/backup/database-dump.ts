import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

export const DUMP_TIMEOUT_MS = 5 * 60 * 1000;

// Do not forward unrelated application secrets or include credentials in the command line.
export function dumpOptions(connection: URL, snapshot: string, directory: string) {
  const schema = connection.searchParams.get('schema') ?? 'public';
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
    throw new Error('اسم مخطط قاعدة البيانات غير صالح.');
  }
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    PGHOST: connection.hostname.replace(/^\[|\]$/g, ''),
    PGPORT: connection.port || '5432',
    PGUSER: decodeURIComponent(connection.username),
    PGPASSWORD: decodeURIComponent(connection.password),
    PGDATABASE: decodeURIComponent(connection.pathname.slice(1)),
    PGSSLMODE: connection.searchParams.get('sslmode') ?? process.env.PGSSLMODE,
    PGCONNECT_TIMEOUT: '15',
  };
  const executable = process.platform === 'win32' ? 'pg_dump.exe' : 'pg_dump';
  const command = process.env.PG_BIN_DIR ? join(process.env.PG_BIN_DIR, executable) : executable;
  const args = [
    '-Fc', '--no-password', '--file=database.dump',
    '--strict-names', '--schema="' + schema + '"', '--snapshot=' + snapshot,
  ];
  return {
    command, args, schema,
    options: { env, cwd: directory, windowsHide: true, timeout: DUMP_TIMEOUT_MS, shell: false },
  };
}

export async function dumpDatabase(snapshot: string, directory: string) {
  const config = dumpOptions(new URL(process.env.DATABASE_URL!), snapshot, directory);
  await promisify(execFile)(config.command, config.args, config.options);
  return config.schema;
}
