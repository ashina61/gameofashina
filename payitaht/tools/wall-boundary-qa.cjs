/* Live painted-city coverage for the two rock anchors and the open road/stream. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { CITY_WALL_PLAN, WALL_GROWTH } = require('../lib/game/city-map/parcel-wall-ring.ts')
const { qaOrigin, seedSave, skipGuide, enterGame, tapCityWorldPoint } = require('./lib/qa.cjs')

const out = process.env.WALL_BOUNDARY_OUT || 'visual-review/wall-boundary'
const { gates, waterfront } = CITY_WALL_PLAN
const cases = [[360, 1], [390, 5], [430, 10], [360, 15], [430, 20]]
const targets = [
  ['west-shore', { x: 380, y: 1402 }, 1.28],
  ['east-shore', { x: 2912, y: 1490 }, 1.28],
  ['north-road', gates[0].center, 1.28],
  ['stream', gates[1].center, 1.28],
]

async function focusCamera(page, point, zoom) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const rev = await page.evaluate(detail => {
    const before = Number(document.documentElement.dataset.cityReady)
    document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail }))
    return before
  }, { ...point, zoom })
  await page.waitForFunction(({ rev, zoom }) => {
    const d = document.documentElement.dataset
    return Number(d.cityReady) > rev && Math.abs(JSON.parse(d.parcelCamera ?? '{}').zoom - zoom) < .001
  }, { rev, zoom })
}

async function check(browser, width, level) {
  const seed = initialEmpire(Date.now()), g = seed.cities[0].game
  g.buildings.divan = 25
  g.buildings.surlar = level
  g.buildings.liman = 5; g.placement.liman = 25
  g.buildings.tersane = 5; g.placement.tersane = 26
  g.buildings.korsan_kalesi = 5; g.placement.korsan_kalesi = 28
  g.claimed = OBJECTIVES.map(o => o.id)
  const ctx = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  try {
    await skipGuide(ctx)
    await seedSave(ctx, seed)
    await ctx.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    const page = await ctx.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(qaOrigin('WALL_BOUNDARY_URL'), { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.waitForFunction(l => {
      const d = document.documentElement.dataset
      return !!d.parcelCamera && JSON.parse(d.wallReview ?? '{}').stage === l
    }, level)
    const review = await page.evaluate(() => JSON.parse(document.documentElement.dataset.wallReview))
    assert.equal(review.towers, WALL_GROWTH.find(stage => stage.level === level).towerCount)
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    await page.getByRole('button', { name: 'Bina etiketlerini gizle', exact: true }).tap()
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()

    for (const [id, point, zoom] of targets) {
      await focusCamera(page, point, zoom)
      await page.screenshot({ path: `${out}/${width}-L${level}-${id}.png` })
      if (!id.endsWith('shore')) continue
      // Touch visible masonry above the unchanged foundation, not its shadow.
      const footing = id === 'west-shore' ? waterfront.end : waterfront.start
      await tapCityWorldPoint(page, { x: footing.x, y: footing.y - 24 })
      const panel = page.locator('.building-inspector[data-building="surlar"]')
      await panel.waitFor({ timeout: 10_000 })
      await page.getByRole('button', { name: 'Binayı kapat', exact: true }).tap()
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px L${level}: two coastal towers selectable, north gate and stream recorded`)
  } finally { await ctx.close() }
}

async function main() {
  await fs.mkdir(out, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const [w, l] of cases) await check(browser, w, l) }
  finally { await browser.close() }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
