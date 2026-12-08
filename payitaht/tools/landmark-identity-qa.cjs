/* Real mobile controls, building labels off, and an identical city/camera for visual comparison. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { cityBuildingImage, parcelPlot } = require('../lib/game/city-map/parcel-city.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, tapCityWorldPoint } = require('./lib/qa.cjs')

const landmarks = [['cami', 2], ['medrese', 6], ['muze', 9], ['kisla', 3]]
const neighbours = [['hamam', 12], ['carsi', 8], ['ambar', 4], ['konut', 1]]
const cases = [[360, 1], [390, 5], [430, 10], [360, 15], [430, 20]]
const out = process.env.LANDMARK_IDENTITY_OUT || 'visual-review/landmark-identity'
const move = (page, detail) => page.evaluate(d => document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: d })), detail)
const widthOf = p => Math.max(...p.outline.map(o => o.x)) - Math.min(...p.outline.map(o => o.x))

async function review(browser, [width, level]) {
  const e = initialEmpire(Date.now()), city = e.cities[0].game
  for (const id of Object.keys(city.buildings)) if (id !== 'divan') {
    city.buildings[id] = 0
    city.placement[id] = null
  }
  city.buildings.divan = 25
  city.claimed = OBJECTIVES.map(o => o.id)
  for (const [id, index] of [...landmarks, ...neighbours]) {
    city.buildings[id] = landmarks.some(([key]) => key === id) ? level : 10
    city.placement[id] = index
  }
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' })
  try {
    await skipGuide(ctx)
    await seedSave(ctx, e)
    await ctx.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    const page = await ctx.newPage(), errors = [], seen = new Set()
    page.on('pageerror', err => errors.push(err.message))
    page.on('response', r => {
      const path = new URL(r.url()).pathname
      if (r.ok()) seen.add(path)
      else if (r.status() >= 400 && path.includes('/images/game/')) errors.push(path)
    })
    await page.goto(qaOrigin('LANDMARK_IDENTITY_URL'), { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.waitForFunction(plots => plots.every(([id, index]) =>
      JSON.parse(document.documentElement.dataset.parcelReview ?? '[]').some(p => p.id === id && p.index === index)), [...landmarks, ...neighbours])
    const tools = page.getByRole('button', { name: 'Harita araçları', exact: true })
    await tools.tap()
    const labelToggle = page.locator('.map-top-tools button[aria-pressed="true"]')
    await labelToggle.tap()
    assert.equal(await page.locator('.map-top-tools button[aria-pressed="false"]').count(), 1)
    await tools.tap()
    await move(page, { x: 1160, y: 800, zoom: 0.50 })
    await page.waitForTimeout(230)
    await page.screenshot({ path: `${out}/city-${width}-L${level}.png` })
    const pieces = JSON.parse(await page.locator('html').getAttribute('data-parcel-review'))
    const sizes = {}
    for (const [id, index] of landmarks) {
      const art = ['sm', 'full'].map(size => cityBuildingImage(id, level, undefined, size))
      assert.ok(art.some(src => [...seen].some(f => f.endsWith(src))), `${id} L${level} active texture`)
      const p = parcelPlot(index).center
      const piece = pieces.find(item => item.id === id)
      sizes[id] = Math.round(widthOf(piece))
      await move(page, { ...p, zoom: 0.92 })
      await page.waitForTimeout(150)
      await page.screenshot({ path: `${out}/${id}-${width}-L${level}.png` })
      await tapCityWorldPoint(page, p)
      await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
      await page.getByRole('button', { name: 'Binayı kapat', exact: true }).tap()
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px L${level}: names off; four sprites loaded and separately tappable. ${JSON.stringify(sizes)}`)
  } finally {
    await ctx.close()
  }
}

async function main() {
  await fs.mkdir(out, { recursive: true })
  const b = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const c of cases) await review(b, c) }
  finally { await b.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
