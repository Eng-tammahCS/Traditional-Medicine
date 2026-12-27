import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const port = Number(process.env.PREVIEW_PORT || 3210)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid PREVIEW_PORT')
const baseURL = 'http://127.0.0.1:' + port
const browser = await chromium.launch({ channel: process.env.PREVIEW_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({
    baseURL, locale: 'ar', viewport: { width: 1366, height: 900 }, reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  const cards = page.locator('.home-index .subject')
  const toggle = page.locator('.subject-motion-toggle')
  const active = page.locator('.home-index .subject[data-spotlight="true"]')
  const position = () => cards.evaluateAll((nodes) => {
    const marks = nodes.map((n) => n.dataset.spotlight === 'true')
    return marks.filter(Boolean).length > 1 ? -2 : marks.indexOf(true)
  })
  const frame = () => page.evaluate(() => new Promise((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  async function advance(ms = 4100) {
    await page.clock.fastForward(ms)
    await frame()
  }
  async function centered() {
    await cards.nth(3).waitFor()
    await page.locator('.home-index').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.evaluate(() => document.fonts.ready)
    await frame()
    assert.equal(await cards.count(), 4)
    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl')
    assert.ok((await cards.first().boundingBox()).x > (await cards.nth(1).boundingBox()).x, 'RTL card order')
  }
  async function checkSize(width) {
    await active.waitFor()
    await page.waitForFunction(() => {
      const card = document.querySelector('.home-index .subject[data-spotlight="true"]')
      return card && card.getBoundingClientRect().width / card.offsetWidth > 1.01
    }, null, { timeout: 2500 })
    const scale = await active.evaluate((el) => el.getBoundingClientRect().width / el.offsetWidth)
    assert.ok(scale < 1.08, 'Excessive card scale at ' + width)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Overflow at ' + width)
  }
  async function visibility(hidden) {
    // Headless Chromium leaves background tabs visible. Simulate only the visibility signal.
    await page.evaluate((hidden) => {
      for (const key of ['hidden', 'visibilityState']) delete document[key]
      if (hidden) Object.defineProperties(document, {
        hidden: { configurable: true, value: true },
        visibilityState: { configurable: true, value: 'hidden' },
      })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await frame()
  }

  await page.clock.install()
  await page.goto('/')
  await centered()
  await checkSize(1366)
  let current = await position()
  for (let i = 0; i < 4; i++) {
    await advance(2900)
    assert.equal(await position(), current, 'Spotlight changed too early')
    await advance(1200)
    current = (current + 1) % 4
    assert.equal(await position(), current, 'Expected one step in reading order')
  }
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  const paused = await position()
  await advance()
  assert.equal(await position(), paused, 'Manual pause')
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
  await page.mouse.move(1, 1)
  await advance()
  assert.notEqual(await position(), paused, 'Manual resume')

  await cards.nth(2).hover()
  await advance()
  assert.equal(await position(), 2, 'Pointer priority')
  await cards.first().focus()
  await page.keyboard.press('Tab')
  await advance()
  assert.ok(await cards.nth(1).evaluate((el) => el.matches(':focus-visible')))
  assert.equal(await position(), 1, 'Keyboard focus wins over hover')
  await page.mouse.move(1, 1)
  await toggle.focus()
  await visibility(true)
  await advance()
  assert.equal(await position(), -1, 'Hidden tab')
  await visibility(false)
  await active.waitFor()
  await page.setViewportSize({ width: 1366, height: 300 })
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await active.waitFor({ state: 'detached' })
  await advance()
  assert.equal(await position(), -1, 'Outside viewport')

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await centered()
    await checkSize(width)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // The browser delivers the preference change outside the simulated timer.
  await active.waitFor({ state: 'detached', timeout: 3000 })
  await advance()
  assert.equal(await position(), -1, 'Reduced motion disables automatic highlights')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const link = cards.first()
  const target = new URL(await link.getAttribute('href'), baseURL)
  await link.hover()
  await checkSize(390)
  await page.mouse.down()
  assert.ok(await link.evaluate((el) => el.matches(':active')))
  await page.mouse.up()
  await page.waitForURL(target.href)
  assert.deepEqual(errors, [])
  console.log('Card motion passed: RTL cycle, pause, hover, focus, visibility, widths, reduced motion and navigation.')
} finally {
  await browser.close()
}
