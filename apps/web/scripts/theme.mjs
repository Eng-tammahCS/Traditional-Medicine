// Run against a local demo build. Only the isolated context's role picker is used.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'

const port = Number(process.env.PREVIEW_PORT || 3210)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid PREVIEW_PORT')
const baseURL = 'http://127.0.0.1:' + port
const browser = await chromium.launch({ channel: process.env.PREVIEW_CHANNEL || 'chrome' })
const failures = []
const toggle = (page) => page.locator('button.theme-toggle:visible')
const widths = [320, 390, 1366]
let scans = 0

async function expectTheme(page, theme, saved = theme) {
  await page.waitForFunction(
    ({ theme, saved }) => document.documentElement.dataset.theme === theme &&
      localStorage.getItem('tm:theme') === saved,
    { theme, saved }, { polling: 50, timeout: 6000 },
  )
  await page.locator('button.theme-toggle[aria-pressed="' + (theme === 'dark') + '"]:visible').waitFor()
}

async function checkInk(page) {
  const title = page.locator('.mast h1')
  await title.waitFor()
  const ink = await title.evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      text: el.innerText.trim(), clip: style.backgroundClip, paint: style.backgroundImage,
      position: style.backgroundPositionX, animation: style.animationName,
    }
  })
  assert.ok(ink.text.length > 0)
  assert.equal(ink.clip, 'text')
  assert.match(ink.paint, /gradient\(/)
  assert.match(ink.animation, /archive-ink/)
  await page.waitForFunction(
    (initial) => getComputedStyle(document.querySelector('.mast h1')).backgroundPositionX !== initial,
    ink.position, { timeout: 5000 },
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => {
    const title = document.querySelector('.mast h1')
    return getComputedStyle(title).animationName === 'none' && !title.getAnimations().length
  }, null, { timeout: 3000 })
  assert.equal((await title.innerText()).trim(), ink.text)
}

async function preferences(context, page) {
  await page.goto('/')
  await page.locator('.home-index .subject').first().waitFor()
  await expectTheme(page, 'dark', null)
  await checkInk(page)
  const background = () => page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--background').trim())
  const dark = await background()
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await expectTheme(page, 'light', null)
  assert.notEqual(await background(), dark, 'The system preference must change the palette')
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await expectTheme(page, 'dark', null)

  const second = await context.newPage()
  await second.goto('/login')
  await second.locator('.role-list').waitFor()
  await expectTheme(second, 'dark', null)
  await page.bringToFront()
  await toggle(page).press('Enter')
  await expectTheme(page, 'light')
  await expectTheme(second, 'light')
  await page.reload()
  await page.locator('.home-index .subject').first().waitFor()
  await expectTheme(page, 'light')
  await second.bringToFront()
  await toggle(second).click()
  await expectTheme(second, 'dark')
  await expectTheme(page, 'dark')
  await second.close()
  await page.bringToFront()
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.reload()
  await page.locator('.home-index .subject').first().waitFor()
  await expectTheme(page, 'dark')
  assert.equal(await background(), dark)
  console.log('System theme, manual override, reload, cross-tab sync and heading motion passed.')
}

async function audit(page, label) {
  await expectTheme(page, 'dark')
  await page.locator('html[lang="ar"][dir="rtl"]').waitFor()
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 900 ? 844 : 900 })
    await toggle(page).waitFor()
    const overflow = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      await document.fonts.ready
      await new Promise(requestAnimationFrame)
      return document.documentElement.scrollWidth - innerWidth
    })
    const where = label + ' @ ' + width
    if (overflow > 1) failures.push({ where, overflow })
    const box = await toggle(page).boundingBox()
    if (!box || box.x < -1 || box.x + box.width > width + 1)
      failures.push({ where, issue: 'Theme toggle outside viewport' })
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    for (const { id, nodes } of report.violations) {
      failures.push({ where, id, count: nodes.length, targets: nodes.slice(0, 4).map((n) => n.target),
        detail: nodes[0]?.failureSummary })
    }
    scans++
  }
  console.log('Checked', label, widths.join('/'))
}

const publicRoutes = [
  ['/', '.home-index .subject'],
  ['/archive', '.record'],
  ['/archive/record-1', '.citations'],
  ['/subjects', '.subject'],
  ['/about', '.about-body'],
  ['/login', '.role-list'],
]
const desks = [
  ['باحث أو موثق', 'توثيق مادة', '/items/new', 'إضافة مادة معرفية'],
  ['مراجع علمي', 'طابور المراجعة', '/review-queue', 'طابور المراجعة'],
  ['مختص صحي', 'إدارة المحاذير', '/warnings', 'محاذير السلامة'],
  ['مدير المحتوى', 'طابور النشر', '/publishing', 'النشر والأرشفة'],
  ['مدير النظام', 'إدارة الحسابات', '/users', 'حسابات المستخدمين'],
]
const extra = {
  '/items/new': [['/notifications', 'الإشعارات'], ['/profile', 'الملف الشخصي']],
  '/users': [['/reports', 'التقارير والإحصائيات'], ['/settings', 'إعدادات النظام']],
}

try {
  const context = await browser.newContext({
    baseURL, locale: 'ar', colorScheme: 'dark', reducedMotion: 'no-preference',
    viewport: { width: 1366, height: 900 },
  })
  context.setDefaultTimeout(30_000)
  context.on('page', (page) => page.on('pageerror', (error) => failures.push({ error: error.message })))
  context.on('response', (response) => {
    const { origin, pathname } = new URL(response.url())
    if (origin === baseURL && response.status() >= 400) failures.push({ pathname, status: response.status() })
  })
  const page = await context.newPage()
  await preferences(context, page)
  for (const [path, ready] of publicRoutes) {
    if (path !== '/') await page.goto(path)
    await page.locator(ready).first().waitFor()
    await audit(page, path)
  }

  for (const [role, action, path, heading] of desks) {
    await page.locator('.role-list').getByRole('button', { name: role }).click()
    await page.waitForURL('**/dashboard')
    const entry = page.getByRole('link', { name: action, exact: true })
    await entry.waitFor()
    if (path === '/items/new') {
      await toggle(page).click()
      await expectTheme(page, 'light')
      await toggle(page).click()
      await expectTheme(page, 'dark')
    }
    await audit(page, '/dashboard ' + role)
    await entry.click()
    await page.waitForURL((url) => url.pathname === path)
    await page.getByRole('heading', { name: heading, exact: true, level: 1 }).waitFor()
    await audit(page, path)
    for (const [route, title] of extra[path] ?? []) {
      await page.goto(route)
      await page.getByRole('heading', { name: title, exact: true, level: 1 }).waitFor()
      await audit(page, route)
    }
    await page.getByRole('button', { name: 'تسجيل الخروج' }).click()
    await page.waitForURL((url) => url.pathname === '/login')
    await expectTheme(page, 'dark')
  }
  assert.equal(failures.length, 0, 'Theme or accessibility checks failed')
  console.log('Dark mode passed', scans, 'WCAG and overflow checks across five demo roles and public pages.')
} finally {
  if (failures.length) console.error(JSON.stringify(failures, null, 2))
  await browser.close()
}
