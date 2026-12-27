// Exercise the rendered controls, including the portalled listboxes, in an isolated demo account.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'

const port = Number(process.env.PREVIEW_PORT || 3210)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535)
const browser = await chromium.launch({ channel: process.env.PREVIEW_CHANNEL || 'chrome' })
const context = await browser.newContext({
  baseURL: 'http://127.0.0.1:' + port, locale: 'ar', hasTouch: true, colorScheme: 'light',
  viewport: { width: 390, height: 800 },
})
const page = await context.newPage()
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.setDefaultTimeout(45_000)

async function fit(width, height = 800) {
  await page.setViewportSize({ width, height })
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(requestAnimationFrame)
    await Promise.allSettled(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished))
  })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, page.url())
}

async function audit() {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  for (const v of result.violations) {
    errors.push(v.id + ' ' + v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', '))
  }
}

async function sticky(selector) {
  await page.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight + 100)
  await page.evaluate(() => window.scrollTo(0, 370))
  await page.locator(selector + '[data-compact=true]').waitFor()
  const bounds = await page.locator(selector).boundingBox()
  assert.ok(Math.abs(bounds.y) <= 1 && bounds.height < 170)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.locator(selector + '[data-compact=false]').waitFor()
}

async function drawer(selector, width) {
  const trigger = page.locator(selector)
  await trigger.tap()
  const panel = page.getByRole('dialog')
  await panel.waitFor()
  await panel.evaluate(async el => Promise.allSettled(el.getAnimations().map(a => a.finished)))
  const box = await panel.boundingBox()
  assert.ok(Math.abs(box.x + box.width - width) <= 1 && box.x > 16)
  assert.equal(box.y, 0)
  assert.equal(box.height, page.viewportSize().height)
  await audit()
  await page.keyboard.press('Escape')
  await panel.waitFor({ state: 'detached' })
  await page.waitForFunction(s => document.activeElement === document.querySelector(s), selector)
  await trigger.tap()
  await panel.waitFor()
  await page.touchscreen.tap(10, 180)
  await panel.waitFor({ state: 'detached' })
}

try {
  await page.goto('/')
  await page.locator('.home-index .subject').first().waitFor()
  await sticky('.public-top')
  await drawer('.site-menu', 390)
  await page.locator('.site-menu').tap()
  await page.locator('.public-mobile a[href="/archive"]').tap()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.waitForURL('**/archive')
  await fit(1366)
  const category = page.getByRole('combobox', { name: 'التصنيف الرئيسي', exact: true })
  await category.press('Enter')
  const list = page.getByRole('listbox')
  await list.waitFor()
  const next = await list.getByRole('option').nth(1).getAttribute('data-value')
  assert.ok(next)
  await audit()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await list.waitFor({ state: 'detached' })
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox')
  assert.equal(await category.getAttribute('data-value'), next)
  await category.click()
  await list.locator('[data-value=""]').click()
  assert.equal(await category.getAttribute('data-value'), '')
  assert.equal(await page.locator('select:visible').count(), 0)
  console.log('✓ Public header, touch, right drawer, focus restoration and keyboard selection')

  await page.goto('/login')
  await page.getByRole('button', { name: 'مدير النظام' }).click()
  await page.waitForURL('**/dashboard')
  await page.getByRole('button', { name: 'طي القائمة الجانبية' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'توسيع القائمة الجانبية' }).waitFor()
  await fit(1366, 660)
  assert.ok((await page.locator('.work-side').boundingBox()).width <= 90)
  const categories = page.locator('.work-side').getByRole('link', { name: 'التصنيفات', exact: true })
  await categories.focus()
  assert.match(await categories.evaluate(el => getComputedStyle(el, '::after').content), /التصنيفات/)
  await audit()
  await categories.press('Enter')
  await page.waitForURL('**/categories')
  await page.getByRole('combobox', { name: 'مستوى التصنيف' }).waitFor()
  await fit(1366, 460)
  await sticky('.work-top')
  await page.getByRole('combobox', { name: 'مستوى التصنيف' }).click()
  const group = list.getByRole('group').first()
  await group.getByRole('option').first().click()
  await page.getByRole('button', { name: 'توسيع القائمة الجانبية' }).click()
  await fit(1081)
  assert.ok((await page.locator('.work-side').boundingBox()).width >= 230)
  await page.locator('.work-account .theme-toggle').click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [1080, 821, 720, 390, 320]) await fit(width)
  await drawer('.work-menu', 320)
  await page.locator('.work-menu').tap()
  await page.getByRole('dialog').getByRole('link', { name: 'الملف الشخصي' }).tap()
  await page.locator('input[name="fullName"]').waitFor()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.locator('.work-menu').tap()
  await page.getByRole('dialog').waitFor()
  await fit(1440)
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.locator('input[name="fullName"]').focus()
  await page.locator('.work-side a[href="/users"]').click()
  await page.getByRole('button', { name: 'إنشاء حساب', exact: true }).first().click()
  const form = page.getByRole('dialog')
  const role = form.getByRole('combobox')
  await role.click()
  await list.waitFor()
  await audit()
  await page.keyboard.press('Escape')
  await list.waitFor({ state: 'detached' })
  await role.waitFor()
  await page.waitForFunction(() => document.activeElement?.id === 'account-role')
  await role.press('Enter')
  await list.locator('[data-value="SCIENTIFIC_REVIEWER"]').click()
  assert.equal(await role.getAttribute('data-value'), 'SCIENTIFIC_REVIEWER')
  await form.getByRole('button', { name: 'إغلاق', exact: true }).click()
  await form.waitFor({ state: 'detached' })
  assert.equal(await page.locator('.work[inert]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('✓ Sidebar persistence, compact header, grouped options, responsive navigation and accessible overlays')
} finally {
  await browser.close()
}
