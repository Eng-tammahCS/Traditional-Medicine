import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve, dirname, basename } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:net'
import { once } from 'node:events'

export const root = resolve(import.meta.dirname, '..')
export const host = '127.0.0.1'
const windows = process.platform === 'win32'
const standard = windows && process.env.ProgramFiles && join(process.env.ProgramFiles, 'PostgreSQL', '17', 'bin')
const bin = process.env.PG_BIN_DIR || (standard && existsSync(standard) ? standard : '')
const secret = () => randomBytes(24).toString('hex')

export async function port(requested = 0) {
  const listener = createServer().listen(Number(requested), host)
  await once(listener, 'listening')
  const value = listener.address().port
  await new Promise((ok) => listener.close(ok))
  return String(value)
}

// Both modes own their own database. Never deploy or seed the caller's DATABASE_URL here.
export async function localDatabase(test, env, run) {
  const db = test ? 'archive_e2e_test' : 'archive_local'
  const temp = realpathSync(tmpdir())
  const dir = test ? mkdtempSync(join(temp, 'archive-e2e-')) : join(root, 'storage', '.local')
  const data = join(dir, 'postgres')
  const credentials = join(dir, 'db-password')
  const account = join(dir, 'initial-password')
  const pgPort = await port()
  const pg = (name, ...args) => execFileSync(join(bin, name + (windows ? '.exe' : '')), args, {
    env, encoding: 'utf8', stdio: ['ignore', name === 'pg_ctl' && args.includes('start') ? 'ignore' : 'pipe', 'inherit'], windowsHide: true,
  })
  let started = false
  function stop() {
    if (started && existsSync(join(data, 'postmaster.pid'))) {
      pg('pg_ctl', '-D', data, '-m', 'fast', '-w', 'stop')
      started = false
    }
    if (test && existsSync(dir) && realpathSync(dir) === dir &&
        dirname(dir) === temp && basename(dir).startsWith('archive-e2e-')) {
      rmSync(dir, { recursive: true, maxRetries: 5, retryDelay: 300 })
    }
  }
  try {
    if (!/\b17\./.test(pg('pg_ctl', '--version'))) throw Error('يتطلب التشغيل المحلي PostgreSQL 17.')
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    if (existsSync(join(data, 'postmaster.pid'))) throw Error('قاعدة التشغيل المحلي قيد الاستخدام.')
    for (const name of Object.keys(env))
      if (/^(PG|JWT_|API_PREFIX|SEED_|STORAGE_)/i.test(name)) delete env[name]
    const init = !existsSync(join(data, 'PG_VERSION'))
    if (init && !existsSync(credentials)) writeFileSync(credentials, secret(), { flag: 'wx', mode: 0o600 })
    const password = readFileSync(credentials, 'utf8').trim()
    Object.assign(env, {
      PG_BIN_DIR: bin, PGHOST: host, PGPORT: pgPort, PGUSER: 'archive_owner', PGPASSWORD: password, PGDATABASE: db,
      JWT_SECRET: secret(), JWT_EXPIRES_IN: '8h', API_PREFIX: 'api/v1', MAX_ATTACHMENT_SIZE_MB: '15',
      STORAGE_UPLOADS_DIR: join(dir, 'uploads'), STORAGE_BACKUPS_DIR: join(dir, 'backups'),
      DATABASE_URL: 'postgresql://archive_owner:' + password + '@' + host + ':' + pgPort + '/' + db + '?schema=public',
    })
    if (init) pg('initdb', '-D', data, '-U', env.PGUSER, '-A', 'scram-sha-256', '--pwfile=' + credentials,
      '--no-locale', '-E', 'UTF8', '--no-instructions')
    pg('pg_ctl', '-D', data, '-l', join(dir, 'postgres.log'), '-o', '-p ' + pgPort + ' -h ' + host, '-w', 'start')
    started = true
    if (!pg('psql', '-X', '-w', '-d', 'postgres', '-Atc', "SELECT 1 FROM pg_database WHERE datname = '" + db + "'").trim()) {
      pg('createdb', db)
    }
    run('api', ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], env)
    const initialized = pg('psql', '-X', '-w', '-Atc', 'SELECT count(*) FROM "User"').trim() !== '0'
    const seed = test ? secret() : undefined
    if (!initialized) {
      if (!test && !existsSync(account)) writeFileSync(account, secret(), { flag: 'wx', mode: 0o600 })
      run('api', ['--import', 'tsx', 'prisma/seed.ts'], {
        ...env, SEED_DEMO: 'true', SEED_PASSWORD: seed || readFileSync(account, 'utf8').trim(),
      })
    }
    if (!test) console.log('كلمة مرور الحسابات المحلية الأولية محفوظة في storage/.local/initial-password')
    return { stop, seed }
  } catch (error) {
    stop()
    throw error
  }
}
