import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { adminFlows } from './admin-flows.mjs'

const { E2E_ORIGIN: origin, E2E_PASSWORD: password } = process.env
assert.ok(password && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin), 'Run through pnpm test:e2e on its isolated database')
const browser = await chromium.launch({ channel: process.env.PREVIEW_CHANNEL || 'chrome' })
const errors = []
const failures = []
const roles = ['admin', 'manager', 'researcher', 'reviewer', 'specialist']
const labels = ['SYSTEM_ADMIN', 'CONTENT_MANAGER', 'RESEARCHER', 'SCIENTIFIC_REVIEWER', 'HEALTH_SPECIALIST']
const button = (page, name) => page.getByRole('button', { name, exact: true })
const title = 'دليل الفهارس التراثية المصورة'
const source = 'فهرس النسخ المصورة للمخطوطات'
const warning = 'تنبيه توثيقي خاص بالمخطوطة المصورة'
const privateNote = 'تعليق المراجعة الداخلي المحجوب'
const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTKsAAAAASUVORK5CYII=', 'base64')

async function request(p, method, path, status = 200, data, headers) {
  const response = await p.request.fetch('/api/v1' + path, {
    method, headers: { Origin: origin, ...headers }, data, maxRedirects: 0,
  })
  assert.equal(response.status(), status, method + ' ' + path + ' returned ' + response.status())
  return response
}
async function read(p, path) {
  return (await request(p, 'GET', path)).json()
}
async function fits(p) {
  await p.evaluate(() => document.fonts.ready)
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(overflow <= 1, new URL(p.url()).pathname + ' overflowed by ' + overflow)
  assert.equal(await p.locator('html').getAttribute('dir'), 'rtl')
}

async function keepDraft(p) {
  await p.bringToFront()
  const pending = '**/api/v1/notifications?pageSize=1'
  await p.route(pending, (route) => route.abort('internetdisconnected'))
  const message = p.getByText('تعذّر تحديث البيانات. قد تكون بعض المعلومات قديمة.', { exact: false }).last()
  await message.waitFor()
  assert.equal(await p.locator('#item-title').inputValue(), title)
  await p.unroute(pending)
  await button(p, 'إعادة المحاولة').click()
  await message.waitFor({ state: 'hidden' })
  assert.equal(await p.locator('#item-title').inputValue(), title)
  assert.equal(await p.locator('input[type=file]').evaluate((el) => el.files.length), 1)
  assert.equal(await p.locator('.role-list').count(), 0)
  console.log('✓ Background network interruption and recovery preserve unsaved text and file')
}
async function page(role, width = 1366) {
  const ctx = await browser.newContext({
    baseURL: origin, locale: 'ar', reducedMotion: 'reduce', viewport: { width, height: 900 },
    colorScheme: ['manager', 'specialist'].includes(role) ? 'dark' : 'light',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(15000)
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('response', (r) => {
    if (r.status() >= 400) failures.push([r.status(), new URL(r.url()).pathname])
  })
  if (!role) return p
  await p.goto('/login')
  await p.locator('html[data-theme=' + (['manager', 'specialist'].includes(role) ? 'dark' : 'light') + ']').waitFor()
  await p.locator('input[type=email]').fill(role + '@example.test')
  await p.locator('[name=password]').fill(password)
  assert.equal(await p.locator('.mode-switch').count(), 0)
  await button(p, 'تسجيل الدخول').click()
  await p.waitForURL('**/dashboard')
  await p.locator('main h1').first().waitFor()
  assert.ok((await ctx.cookies()).find((row) => row.name === 'tm_session')?.httpOnly)
  assert.equal((await read(p, '/session')).role, labels[roles.indexOf(role)])
  await fits(p)
  return p
}
async function confirm(p, label, note) {
  const dialog = p.getByRole('dialog')
  await button(p, label).click()
  await dialog.waitFor()
  if (note) {
    const reason = dialog.locator('#decision-reason')
    if (await reason.getAttribute('required') !== null) assert.ok(await dialog.locator('[type=submit]').isDisabled())
    await reason.fill(note)
  }
  await dialog.locator('button[type=submit]').click()
  await dialog.waitFor({ state: 'hidden' })
}
async function permissions(pages, visitor) {
  const id = '/items/00000000-0000-4000-8000-000000000001'
  const writers = ['manager', 'researcher']
  const controls = [
    ['GET', '/users', ['admin']], ['POST', '/categories', ['admin']], ['GET', '/audit-logs', ['admin']],
    ['GET', '/backups', ['admin']], ['POST', '/backups', ['admin']], ['POST', '/items', writers],
    ['PATCH', id, writers], ['POST', id + '/submit', writers], ['POST', '/sources', writers],
    ['POST', '/attachments/upload', writers], ['POST', id + '/reviews', ['reviewer']],
    ['POST', id + '/publish', ['manager']], ['POST', id + '/return-to-review', ['manager']],
    ['POST', id + '/archive', ['admin', 'manager']], ['POST', id + '/warnings', roles.slice(1)],
    ['PATCH', id + '/incomplete', ['specialist', 'reviewer', 'manager']],
    ['GET', '/reviews/queue', roles.filter((r) => r !== 'researcher')],
    ['GET', '/reports/mine', ['reviewer', 'researcher']], ['GET', '/reports/my-reviews', ['reviewer']],
    ['GET', '/reports/activity', ['admin']],
    ...['categories', 'publication', 'in-review', 'top-categories', 'search-terms'].map((n) =>
      ['GET', '/reports/' + n, ['admin', 'manager']]),
  ]
  let count = 0
  for (const [method, path, allowed] of controls) {
    const data = method === 'GET' ? undefined : {}
    await request(visitor, method, path, 401, data)
    count++
    for (const role of roles) {
      if (allowed.includes(role) && method !== 'GET') continue
      await request(pages[role], method, path, allowed.includes(role) ? 200 : 403, data)
      count++
    }
  }
  await request(pages.admin, 'POST', '/categories', 403, {}, { Origin: 'https://example.invalid' })
  await pages.researcher.goto('/users')
  await pages.researcher.getByText('تُعرض في القائمة الصفحات المتاحة لدورك الحالي.').waitFor()
  assert.equal(await pages.researcher.locator('a[href="/users"]').count(), 0)
  console.log('✓ ' + count + ' permission checks, cross-origin rejection and restricted navigation')
}
function clean(value) {
  assert.doesNotMatch(value, /@example\.test|تعليق المراجعة الداخلي المحجوب|passwordHash|authorId|reviewerId|storagePath|رسم\.png/)
}
async function journey() {
  const visitor = await page(null, 375)
  await visitor.goto('/users')
  await visitor.waitForURL((u) => u.pathname === '/login')
  assert.equal(await read(visitor, '/session'), null)
  const pages = {}
  for (const role of roles) pages[role] = await page(role, role === 'specialist' ? 390 : 1366)
  const { researcher, manager, specialist, reviewer } = pages
  await permissions(pages, visitor)
  const records = (await read(manager, '/items')).items
  const initial = (await read(visitor, '/public/items')).items
  assert.equal(initial.length, 1)
  assert.equal(initial[0].slug, 'demo-published')
  for (const status of ['DRAFT', 'IN_REVIEW', 'NEEDS_REVISION', 'APPROVED', 'REJECTED', 'ARCHIVED']) {
    const item = records.find((row) => row.status === status)
    assert.ok(item, status)
    await request(visitor, 'GET', '/public/items/' + item.id, 404)
    await request(visitor, 'GET', '/public/items/' + item.slug, 404)
    assert.ok(!(await read(visitor, '/public/items?q=' + encodeURIComponent(item.title))).items.some((i) => i.id === item.id))
  }
  await request(visitor, 'GET', '/public/items?status=APPROVED', 400)
  const draft = '/items/' + records.find((i) => i.status === 'DRAFT').id
  const version = (await read(researcher, draft)).version
  const match = { 'If-Match': '"' + version + '"' }
  const edits = await Promise.all([manager, researcher].map((p, index) =>
    p.request.patch('/api/v1' + draft, { headers: { Origin: origin, ...match }, data: { region: 'المنطقة ' + index } })))
  // PostgreSQL can reject a concurrent serializable transaction before the
  // second writer reaches the version check. In either case exactly one wins.
  assert.equal(edits.filter((r) => r.status() === 200).length, 1)
  assert.equal(edits.filter((r) => [409, 412].includes(r.status())).length, 1)
  assert.equal((await read(manager, draft)).version, version + 1)
  await request(researcher, 'PATCH', draft, 412, { title }, match)
  await request(manager, 'POST', draft + '/publish', 409)
  console.log('✓ Six private states, unauthenticated access, conflicting versions and premature publication')
  await researcher.goto('/items/new')
  await researcher.locator('#item-title').fill(title)
  await researcher.locator('#main-category').click()
  await researcher.getByRole('option').nth(1).click()
  await researcher.locator('#description').fill('وصف للفهارس في نسخ المخطوطات التراثية ورموزها.')
  await button(researcher, 'مصدر جديد').click()
  await researcher.getByRole('dialog').locator('input[name=title]').fill(source)
  await button(researcher, 'إضافة المصدر').click()
  await researcher.getByRole('dialog').waitFor({ state: 'hidden' })
  await researcher.getByText(source, { exact: true }).first().waitFor()
  await researcher.locator('input[type=file]').setInputFiles({ name: 'رسم.png', mimeType: 'image/png', buffer: bytes })
  await researcher.getByRole('checkbox', { name: /أقرّ بحقي/ }).check()
  await keepDraft(researcher)
  await button(researcher, 'إرسال للمراجعة').click()
  await researcher.waitForURL(/\/items\/[a-f0-9-]{36}$/)
  const path = new URL(researcher.url()).pathname
  const state = async (status) => {
    const row = await read(manager, path)
    assert.equal(row.status, status)
    return row
  }
  const item = await state('IN_REVIEW')
  assert.equal(item.attachments.length, 1)
  const file = '/public/attachments/' + item.attachments[0].id
  const publicPath = '/public' + path
  const hidden = async () => {
    await request(visitor, 'GET', publicPath, 404)
    await request(visitor, 'GET', file, 404)
    assert.equal((await read(visitor, '/public/items?q=' + encodeURIComponent(title))).total, 0)
    const detail = await visitor.request.get('/archive/' + item.id)
    assert.ok(!(await detail.text()).includes(title))
  }
  await hidden()
  await request(researcher, 'PATCH', path, 409, { title: 'تعديل محظور' })
  await request(manager, 'POST', path + '/publish', 409)
  console.log('✓ UC-001 create, link source, upload, submit and lock')
  await reviewer.goto(path)
  await confirm(reviewer, 'طلب تعديل', privateNote)
  await state('NEEDS_REVISION')
  await researcher.goto('/notifications')
  await researcher.getByText(privateNote, { exact: false }).first().waitFor()
  await button(researcher, 'تحديد الكل كمقروء').click()
  await button(researcher, 'تحديد الكل كمقروء').waitFor({ state: 'hidden' })
  assert.equal((await read(researcher, '/notifications')).unread, 0)
  await researcher.goto(path + '/edit')
  await researcher.locator('#description').fill('وصف منقح للفهارس في نسخ المخطوطات التراثية ورموزها.')
  await button(researcher, 'إعادة الإرسال للمراجعة').click()
  await researcher.waitForURL((u) => u.pathname === path)
  await state('IN_REVIEW')
  await specialist.goto(path)
  await button(specialist, 'إضافة محذور').click()
  await specialist.getByRole('dialog').locator('textarea').fill(warning)
  await button(specialist, 'إضافة المحذور').click()
  await specialist.getByRole('dialog').waitFor({ state: 'hidden' })
  await specialist.getByText(warning, { exact: true }).first().waitFor()
  await button(specialist, 'تمييز المعلومات كغير مكتملة').click()
  await button(specialist, 'إزالة علامة النقص').waitFor()
  await fits(specialist)
  await reviewer.goto(path)
  await confirm(reviewer, 'اعتماد علمي', privateNote)
  await state('APPROVED')
  await hidden()
  console.log('✓ UC-002 revision, notification, resubmission, safety, approval and embargo')
  const publish = async () => {
    await manager.goto(path)
    await confirm(manager, 'نشر المادة')
    await state('PUBLISHED')
  }
  await publish()
  const detail = await read(visitor, publicPath)
  clean(JSON.stringify(detail))
  assert.equal(detail.isIncomplete, true)
  assert.equal(detail.sources[0].title, source)
  assert.equal(detail.warnings[0].text, warning)
  const download = await request(visitor, 'GET', file)
  assert.deepEqual(await download.body(), bytes)
  assert.match(download.headers()['cache-control'], /no-store/)
  await visitor.goto('/')
  await visitor.locator('.theme-toggle').click()
  await visitor.locator('html[data-theme=dark]').waitFor()
  await visitor.getByLabel('ميثاق السلامة').waitFor()
  await fits(visitor)
  const search = visitor.getByRole('searchbox')
  await search.fill(title)
  await search.press('Enter')
  await visitor.waitForURL((u) => u.pathname === '/archive' && u.searchParams.get('q') === title)
  const result = visitor.getByRole('link', { name: title, exact: true })
  await result.waitFor()
  await fits(visitor)
  await result.click()
  await visitor.locator('.doc-seal').first().waitFor()
  assert.equal(await visitor.locator('html').getAttribute('data-theme'), 'dark')
  await visitor.getByText(warning, { exact: true }).first().waitFor()
  await visitor.getByLabel('ميثاق السلامة').waitFor()
  await fits(visitor)
  clean(await visitor.content())
  const html = await (await visitor.request.get('/archive/' + item.id)).text()
  assert.ok(html.includes(title) && html.includes(source))
  clean(html)
  await visitor.goto('/archive?sort=oldest&sourceId=' + detail.sources[0].id)
  await result.waitFor()
  await visitor.goto('/archive?sort=invalid')
  // Next can temporarily retain a hidden Suspense copy while streaming the response.
  await visitor.getByRole('heading', { name: 'تحقّق من مرشحات البحث', exact: true }).waitFor()
  await visitor.goto('/subjects')
  await visitor.locator('.subject').first().waitFor()
  await fits(visitor)
  await visitor.goto('/about')
  await visitor.locator('.about-body').waitFor()
  await fits(visitor)
  console.log('✓ UC-004 and UC-003 publish, mobile search, source filter, SSR projection and file bytes')
  await manager.goto(path + '/edit')
  await manager.locator('#description').fill('إضافة وصف جديد يستدعي إعادة المراجعة العلمية.')
  await confirm(manager, 'حفظ وإعادة للمراجعة', privateNote)
  await state('IN_REVIEW')
  await hidden()
  await reviewer.goto('/review-queue')
  await reviewer.getByRole('link', { name: title, exact: true }).first().waitFor()
  await reviewer.goto(path)
  await confirm(reviewer, 'اعتماد علمي')
  await manager.goto(path)
  await confirm(manager, 'إعادة للمراجعة', privateNote)
  await state('IN_REVIEW')
  await reviewer.goto(path)
  await confirm(reviewer, 'اعتماد علمي')
  await publish()
  await confirm(manager, 'أرشفة المادة', privateNote)
  await state('ARCHIVED')
  await hidden()
  const other = '/items/' + records.find((i) => i.status === 'IN_REVIEW').id
  await reviewer.goto(other)
  await confirm(reviewer, 'رفض المادة', privateNote)
  assert.equal((await read(manager, other)).status, 'REJECTED')
  await request(manager, 'POST', other + '/publish', 409)
  await request(visitor, 'GET', '/public' + other, 404)
  console.log('✓ Withdrawal on edit, reapproval, archive, revocation of access to files and rejection')
  const tab = await researcher.context().newPage()
  await tab.goto('/dashboard')
  await tab.locator('main h1').first().waitFor()
  await researcher.goto('/login')
  await researcher.locator('input[type=email]').fill('specialist@example.test')
  await researcher.locator('input[name=password]').fill(password)
  await button(researcher, 'تسجيل الدخول').click()
  await researcher.waitForURL('**/dashboard')
  await tab.locator('a[href="/review-queue"]').first().waitFor()
  assert.equal(await tab.locator('a[href="/reports"]').count(), 0)
  await request(tab, 'POST', '/auth/logout', 204)
  await tab.goto('/items')
  await tab.waitForURL((u) => u.pathname === '/login')
  assert.equal(await read(tab, '/session'), null)
  console.log('✓ Account switch across tabs and session revocation')
  for (const [p, routes] of [
    [manager, ['/items', '/publishing', '/sources', '/warnings', '/categories', '/reports']],
    [pages.admin, ['/users', '/settings', '/profile']],
  ]) {
    await p.setViewportSize({ width: 375, height: 812 })
    for (const route of routes) {
      await p.goto(route)
      await p.locator('main h1').first().waitFor()
      await fits(p)
    }
  }
  console.log('✓ Mobile layouts for editorial and administration screens')
  for (const ctx of browser.contexts()) await ctx.close()
  await adminFlows({ browser, origin, password })
  assert.deepEqual(errors, [])
}

try {
  await journey()
  console.log('✓ Stage 3 passed')
} catch (error) {
  console.error('Last HTTP failures', failures.slice(-6))
  for (const p of browser.contexts().flatMap((ctx) => ctx.pages())) {
    console.error(new URL(p.url()).pathname, (await p.locator('[role=alert],[data-sonner-toast]').allTextContents().catch(() => [])).join(' ').slice(0, 180))
  }
  throw error
} finally {
  await browser.close()
}
