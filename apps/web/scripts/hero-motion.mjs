import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const port = Number(process.env.PREVIEW_PORT || 3210)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'Invalid PREVIEW_PORT')
const browser = await chromium.launch({ channel: process.env.PREVIEW_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({
    baseURL: 'http://127.0.0.1:' + port, locale: 'ar', viewport: { width: 1366, height: 900 },
    reducedMotion: 'no-preference', colorScheme: 'light',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const gallery = page.locator('.hero-art')
  const dots = gallery.locator('.hero-dot')
  const slides = gallery.locator('.hero-slide')
  const toggle = gallery.locator('.hero-toggle')
  const index = () => gallery.getAttribute('data-index')
  const playing = value => page.locator('.hero-art[data-playing="' + value + '"]').waitFor()
  const size = () => gallery.evaluate(el => [el.offsetWidth, el.offsetHeight, el.parentElement.offsetHeight])
  const frame = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
  async function advance(ms = 6200) {
    await page.clock.fastForward(ms)
    await frame()
  }
  async function check(expected, layout) {
    await page.locator('.hero-art[data-index="' + expected + '"]').waitFor({ timeout: 3000 })
    assert.equal(await gallery.locator('.hero-dot[aria-current="true"]').count(), 1)
    assert.equal(await dots.nth(expected).getAttribute('aria-current'), 'true')
    assert.equal(await gallery.locator('.hero-slide[aria-hidden="false"]').count(), 1)
    assert.equal(await slides.nth(expected).getAttribute('aria-hidden'), 'false')
    const image = await slides.nth(expected).evaluate(async slide => {
      const img = slide.matches('img') ? slide : slide.querySelector('img')
      await img.decode()
      // CSS transitions run in real time even when the slideshow timer is advanced.
      const transitions = slide.getAnimations({ subtree: true })
        .filter(animation => animation.effect.getComputedTiming().endTime < 2000)
      await Promise.allSettled(transitions.map(animation => animation.finished))
      return { src: decodeURIComponent(img.currentSrc), alt: img.alt, width: img.naturalWidth }
    })
    assert.ok(image.alt.trim() && image.width > 0)
    await page.waitForFunction(() => {
      const slide = document.querySelector('.hero-slide[aria-hidden="false"]')
      const img = slide?.matches('img') ? slide : slide?.querySelector('img')
      return img?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    }, null, { timeout: 3000 })
    assert.deepEqual(await size(), layout, 'The illustration changed the layout')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    return image.src
  }

  await page.clock.install()
  await page.goto('/')
  await playing(true)
  await gallery.hover()
  await playing(false)
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await slides.count(), 3)
  assert.equal(await dots.count(), 3)
  const desktop = await size()
  const original = await check(0, desktop)
  assert.ok(original.includes('/rose-folio.webp'))
  await advance()
  assert.equal(await index(), '0', 'Hover pauses autoplay')
  await page.mouse.move(1, 1)
  await playing(true)
  await frame()
  await advance(3200)
  assert.equal(await index(), '0', 'The first slide should get a full interval after hover')
  await advance(3000)
  const sources = new Set([original, await check(1, desktop)])
  await advance()
  sources.add(await check(2, desktop))
  assert.equal(sources.size, 3, 'Each slide must show a different image')
  await advance()
  assert.equal(await check(0, desktop), original)

  await toggle.click()
  await page.mouse.move(1, 1)
  await page.getByRole('searchbox').focus()
  await playing(false)
  await advance()
  assert.equal(await index(), '0', 'Pause persists after leaving the gallery')
  await dots.nth(2).click()
  await check(2, desktop)
  await dots.nth(2).press('ArrowLeft')
  await check(0, desktop)
  await dots.first().press('ArrowRight')
  await check(2, desktop)
  await toggle.click()
  await page.mouse.move(1, 1)
  await page.getByRole('searchbox').focus()
  await playing(true)
  await advance()
  await check(0, desktop)

  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await playing(false)
  await page.setViewportSize({ width: 390, height: 844 })
  await gallery.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await frame()
  const mobile = await size()
  await advance()
  await check(0, mobile)
  await dots.nth(1).click()
  await advance()
  await check(1, mobile)

  // Native touch events exercise pointer capture and the browser's gesture handling.
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  async function swipe(direction) {
    const box = await gallery.boundingBox()
    const y = box.y + box.height * 0.4
    for (const step of [-2, -1, 0, 1, 2]) {
      const x = box.x + box.width * (0.5 + direction * step * 0.13)
      await session.send('Input.dispatchTouchEvent', {
        type: step === -2 ? 'touchStart' : 'touchMove', touchPoints: [{ x, y }],
      })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await frame()
  }
  await swipe(1)
  await page.waitForFunction(() => document.querySelector('.hero-art').dataset.index !== '1', null, { timeout: 3000 })
  const afterSwipe = await index()
  assert.ok(afterSwipe === '0' || afterSwipe === '2', 'A horizontal swipe changes the slide')
  await check(Number(afterSwipe), mobile)
  await swipe(-1)
  await check(1, mobile)
  assert.deepEqual(errors, [])
  console.log('Hero gallery passed: three images, autoplay, pause, RTL arrows, reduced motion, swipe and stable layout.')
} finally {
  await browser.close()
}
