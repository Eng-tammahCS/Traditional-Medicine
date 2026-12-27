import { spawn, execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { host, localDatabase, port, root } from './local-database.mjs'

const mode = process.argv[2]
// A second terminal can signal this checkout's local runner without a public
// shutdown endpoint, PID-based termination or access to the database password.
const marker = join(root, 'storage', '.local', 'runner')
if (mode === 'stop') {
  if (!existsSync(marker)) {
    console.log('لا توجد نسخة محلية جاهزة للإيقاف.')
    process.exit(0)
  }
  writeFileSync(marker, 'stop', { flag: 'r+' })
  for (let attempt = 0; attempt < 120 && existsSync(marker); attempt++) await delay(250)
  if (existsSync(marker)) throw Error('لم يتأكد إيقاف النسخة المحلية. راجع نافذة التشغيل.')
  console.log('توقفت الواجهة والخادم وقاعدة التجربة المحلية.')
  process.exit(0)
}
if (!['dev', 'demo', 'verify-demo', 'test', 'local'].includes(mode)) throw Error('Choose dev, demo, verify-demo, local or test')
const test = mode === 'test'
const verifyDemo = mode === 'verify-demo'
const demo = mode === 'demo' || verifyDemo
const dev = mode === 'dev' || mode === 'demo'
const cwd = (app) => join(root, 'apps', app)
const children = new Set()
const config = join(root, '.env')
const localEnv = mode === 'dev' && existsSync(config) ? parseEnv(readFileSync(config, 'utf8')) : {}
const options = { ...localEnv, ...process.env }
const webPort = await port(test || verifyDemo ? 0 : demo ? options.DEMO_PORT || 3210 : options.WEB_PORT || 3000)
const apiPort = !demo && await port(test ? 0 : options.API_PORT || 4000)
if (apiPort === webPort) throw Error('يجب فصل منفذي الواجهة والخادم.')
const origin = 'http://' + host + ':' + webPort
const prefix = mode === 'dev' ? options.API_PREFIX || 'api/v1' : 'api/v1'
const apiBase = 'http://' + host + ':' + apiPort + '/' + prefix
const apiEnv = { ...options, API_HOST: host, API_PORT: apiPort, CORS_ORIGIN: origin, NODE_ENV: mode === 'dev' ? 'development' : 'test' }
const webEnv = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(DATABASE_URL|JWT_|PG|SEED_|STORAGE_)/i.test(k))),
  NODE_ENV: dev ? 'development' : 'production', NEXT_PUBLIC_DATA_MODE: demo ? 'demo' : 'live',
  WEB_ORIGIN: origin, API_INTERNAL_URL: apiBase, NEXT_TELEMETRY_DISABLED: '1',
}
function run(app, args, env) {
  execFileSync(process.execPath, args, { env, cwd: cwd(app), stdio: 'inherit', windowsHide: true })
}
function launch(app, args, env) {
  const child = spawn(process.execPath, args, { cwd: cwd(app), env, windowsHide: true, stdio: 'inherit' })
  children.add(child)
  child.once('exit', () => children.delete(child))
  return child
}
async function ready(url, child) {
  for (let i = 0; i < 150; i++) {
    if (!children.has(child)) throw Error('توقف أحد الخادمين قبل الجاهزية.')
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
      await res.body?.cancel()
      if (res.ok) return
    } catch { /* Startup in progress. */ }
    await delay(300)
  }
  throw Error('تعذّر التحقق من جاهزية ' + url)
}
let cluster
let monitor
let stopping = false
const shutdown = () => {
  stopping = true
  for (const child of children) child.kill()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)

try {
  if (!demo) {
    if (test || mode === 'local') cluster = await localDatabase(test, apiEnv, run)
    if (!apiEnv.DATABASE_URL) throw Error('اضبط .env أو استخدم pnpm start:local للتجربة المعزولة.')
    const api = launch('api', ['dist/main.js'], apiEnv)
    await ready(apiBase + '/public/categories', api)
  }
  if (verifyDemo) run('web', ['node_modules/next/dist/bin/next', 'build', '--webpack'], webEnv)
  const web = launch('web', ['node_modules/next/dist/bin/next', dev ? 'dev' : 'start',
    ...(dev ? ['--webpack'] : []), '--hostname', host, '--port', webPort], webEnv)
  await ready(origin + '/login', web)
  console.log('الواجهة ' + origin)
  if (!demo) console.log('الخادم ' + apiBase)
  if (verifyDemo) {
    run('web', ['scripts/verify-stage2.mjs'], { ...webEnv, PREVIEW_PORT: webPort })
    run('web', ['scripts/card-motion.mjs'], { ...webEnv, PREVIEW_PORT: webPort })
    run('web', ['scripts/hero-motion.mjs'], { ...webEnv, PREVIEW_PORT: webPort })
    run('web', ['scripts/theme.mjs'], { ...webEnv, PREVIEW_PORT: webPort })
    run('web', ['scripts/navigation.mjs'], { ...webEnv, PREVIEW_PORT: webPort })
  } else if (test) {
    run('web', ['scripts/e2e.mjs'], { ...webEnv, E2E_PASSWORD: cluster.seed, E2E_ORIGIN: origin })
  } else {
    if (mode === 'local') {
      writeFileSync(marker, 'live', { mode: 0o600 })
      monitor = setInterval(() => {
        if (existsSync(marker) && readFileSync(marker, 'utf8') === 'stop') shutdown()
      }, 750)
    }
    await Promise.race([...children].map((child) => once(child, 'exit')))
    if (!stopping) throw Error('توقف أحد خادمي المنصة.')
  }
} finally {
  clearInterval(monitor)
  const exits = [...children].map((child) => once(child, 'exit'))
  shutdown()
  await Promise.allSettled(exits)
  cluster?.stop()
  if (monitor && existsSync(marker)) unlinkSync(marker)
}
