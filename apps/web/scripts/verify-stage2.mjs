// Use an isolated browser context against the local demo only. No API or user data is required.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'

const port = Number(process.env.PREVIEW_PORT || 3000)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid PREVIEW_PORT')
const baseURL = 'http://127.0.0.1:' + port
const browser = await chromium.launch({ channel: process.env.PREVIEW_CHANNEL || 'chrome' })
const errors = []
const routes = [
  ['/', '.hero-art img', '.record'],
  ['/subjects', '.specimen-banner', '.subject'],
  ['/about', '.reading-room', '.about-body'],
  ['/archive', '.plate img', '.record'],
  ['/archive/record-1', '.plate img', '.citations'],
  ['/login', '.signin-art', '.role-list'],
]
const widths = [320, 375, 390, 540, 600, 720, 768, 820, 821, 959, 960, 1120, 1440]
try {
  const context = await browser.newContext({ baseURL, locale: 'ar', reducedMotion: 'reduce' })
  context.setDefaultTimeout(45_000)
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  for (const [route, art, ready] of routes) {
    await page.setViewportSize({ width: widths[0], height: 844 })
    await page.goto(route)
    await page.locator(ready).first().waitFor()
    await page.locator('html[lang="ar"][dir="rtl"]').waitFor()
    if (route !== '/login') await page.getByLabel('ميثاق السلامة').waitFor()
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 960 ? 844 : 900 })
      const overflow = await page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        await document.fonts.ready
        await new Promise(requestAnimationFrame)
        return document.documentElement.scrollWidth - innerWidth
      })
      if (overflow > 1) {
        const clipped = await page.locator('body *').evaluateAll((nodes) =>
          nodes.filter((n) => n.getBoundingClientRect().x < -1 && !n.closest('.plate'))
            .map((n) => [n.tagName, n.className, n.clientWidth]),
        )
        assert.fail(route + ' overflows by ' + overflow + 'px at ' + width + ': ' + JSON.stringify(clipped))
      }
      if (width !== 390 && width !== 1440) continue
      const image = page.locator(art).first()
      if (await image.isVisible()) {
        await image.scrollIntoViewIfNeeded()
        await image.evaluate((img) => img.decode())
      } else {
        assert.ok(width === 390 && ['/login', '/archive/record-1'].includes(route), 'Missing art ' + route)
      }
      const report = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      assert.deepEqual(
        report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
        route + ' ' + width,
      )
      if (process.env.PREVIEW_SHOTS === '1') {
        const name = route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.screenshot({ path: 'test-results/' + name + '-' + width + '.png', fullPage: true })
      }
    }
    console.log(route, 'passed layout, image and accessibility checks')
  }
  await page.goto('/')
  await page.locator('.subject').first().waitFor()
  await page.keyboard.press('/')
  const box = page.getByRole('searchbox')
  assert.ok(await box.evaluate((el) => el === document.activeElement))
  await box.fill('الرُّمَّان')
  await box.press('Enter')
  await page.getByRole('link', { name: /الرمان في الموروث/ }).click()
  await page.locator('.citations').waitFor()
  await page.locator('.doc-seal').waitFor()
  await page.goto('/archive/record-12')
  await page.getByRole('heading', { name: 'المادة غير متاحة' }).waitFor()
  await page.goto('/dashboard')
  await page.waitForURL('**/login?next=*')
  console.log('Arabic search, documentary seal, unpublished item and login guard passed.')
  for (const [role, action] of [
    ['باحث أو موثق', 'توثيق مادة'],
    ['مراجع علمي', 'طابور المراجعة'],
    ['مختص صحي', 'إدارة المحاذير'],
    ['مدير المحتوى', 'طابور النشر'],
    ['مدير النظام', 'إدارة الحسابات'],
  ]) {
    await page.getByRole('button', { name: role }).click()
    await page.waitForURL('**/dashboard')
    await page.getByRole('link', { name: action, exact: true }).waitFor()
    await page.getByRole('button', { name: 'تسجيل الخروج' }).click()
    await page.waitForURL('**/login*')
    console.log(role, 'passed')
  }
  assert.deepEqual(errors, [])
} catch (error) {
  if (errors.length) console.error(errors)
  throw error
} finally {
  await browser.close()
}
