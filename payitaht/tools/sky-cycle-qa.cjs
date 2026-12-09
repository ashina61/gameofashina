const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')

const nightAt = Date.UTC(2026, 11, 9, 19) // 22:00 İstanbul
const review = page => page.evaluate(() => JSON.parse(document.documentElement.dataset.skyReview))
async function waitSky(page, expected) {
  await page.waitForFunction(values => {
    const raw = document.documentElement.dataset.skyReview
    if (!raw) return false
    const state = JSON.parse(raw)
    return Object.entries(values).every(([key, value]) => state[key] === value)
  }, expected)
}
async function settings(page) {
  await page.getByRole('button', { name: /^Hükümdar profili:/ }).tap()
  await page.getByRole('button', { name: 'Ayarları aç', exact: true }).tap()
  const panel = page.getByRole('dialog', { name: 'Ayarlar', exact: true })
  await panel.waitFor()
  return panel
}

async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'Europe/Istanbul',
  })
  try {
    await skipGuide(context)
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await seedSave(page, initialEmpire(nightAt))
    await page.addInitScript(at => {
      const Clock = Date
      window.Date = class extends Clock {
        constructor(...args) { super(...(args.length ? args : [at])) }
        static now() { return at }
      }
      localStorage.setItem('payitaht-qa', '1')
      localStorage.setItem('payitaht-hafif', 'kapali')
      localStorage.removeItem('payitaht-gece')
    }, nightAt)
    await page.goto(qaOrigin('SKY_CYCLE_QA_URL'))
    await enterGame(page)
    await page.waitForFunction(() => !!document.documentElement.dataset.skyReview)
    await waitSky(page, { phase: 'night', alpha: 0.3, still: true, cloudAlpha: 0, lightAlpha: 0.75 })
    if (width === 390) await page.screenshot({ path: 'visual-review/sky-cycle/night-390.png' })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await waitSky(page, { still: false })
    const first = (await review(page)).lightAlpha
    await page.waitForFunction(alpha => Math.abs(JSON.parse(document.documentElement.dataset.skyReview).lightAlpha - alpha) > .01, first)
    const panel = await settings(page)
    await panel.getByRole('radio', { name: 'Açık', exact: true }).tap()
    await panel.getByRole('button', { name: 'Geri', exact: true }).tap()
    await waitSky(page, { still: true, lightAlpha: 0.75 })
    await page.getByRole('button', { name: /^Şehir danışmanı/ }).waitFor()
    const second = await settings(page)
    await second.getByRole('switch', { name: 'Gece ve gündüz', exact: true }).tap()
    await second.getByRole('button', { name: 'Geri', exact: true }).tap()
    await waitSky(page, { phase: 'day', alpha: 0, still: true, lightAlpha: 0, cloudAlpha: 0.9 })
    await page.getByTitle('Gece ve gündüz kapalı', { exact: true }).waitFor({ state: 'attached' })
    const x = (await review(page)).cloudX
    // Sample two browser paint frames to ensure reduced movement preserves world position.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.equal((await review(page)).cloudX, x)
    if (width === 390) await page.screenshot({ path: 'visual-review/sky-cycle/day-390.png' })
    assert.deepEqual(errors, [])
    console.log('Night, lamp motion, lite mode, daylight switch and icon passed at ' + width)
  } finally { await context.close() }
}
async function main() {
  await fs.mkdir('visual-review/sky-cycle', { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await scenario(browser, width) }
  finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
