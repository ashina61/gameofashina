// Render the real city across all coastal buildings, milestones and facings.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { cityBuildingImage, coastContactTarget, parcelPlot } = require('../lib/game/city-map/parcel-city.ts')
const { seedSave, skipGuide, enterGame, qaOrigin, tapCityWorldPoint } = require('./lib/qa.cjs')

const out = process.env.COAST_CONTACT_QA_OUT || 'visual-review/coast-contact'
const facings = ['left', 'straight', 'right']
const buildings = ['liman', 'tersane']
const widths = [360, 390, 430]

async function check(browser, [i, level], [j, facing]) {
  const now = Date.now(), width = widths[(i + j) % 3]
  const e = initialEmpire(now), g = e.cities[0].game
  g.buildings.divan = 30
  g.claimed = OBJECTIVES.map(o => o.id)
  const spots = buildings.map((id, k) => {
    const index = 25 + ((i + j + k) % 3)
    g.buildings[id] = level
    g.placement[id] = index
    g.coastFacing[id] = facing
    return [id, index]
  })
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
  try {
    await skipGuide(ctx)
    await seedSave(ctx, e)
    await ctx.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    const page = await ctx.newPage(), requests = new Set(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => {
      const path = new URL(r.url()).pathname
      if (r.ok()) requests.add(path)
      else if (r.status() >= 400 && path.includes('/images/game/')) errors.push(path)
    })
    await page.goto(qaOrigin('COAST_CONTACT_QA_URL'), { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.waitForFunction(spots => spots.every(([id, index]) => JSON.parse(document.documentElement.dataset.parcelReview ?? '[]').some(p => p.id === id && p.index === index)), spots)
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    await page.getByRole('button', { name: 'Bina etiketlerini gizle', exact: true }).tap()
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    for (const [id, index] of spots) {
      const p = coastContactTarget(parcelPlot(index))
      await page.evaluate(detail => document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail })), { ...p, zoom: 1.20 })
      await page.waitForTimeout(180)
      const data = await page.evaluate(id => JSON.parse(document.documentElement.dataset.parcelReview).find(p => p.id === id), id)
      const xs = data.outline.map(p => p.x), ys = data.outline.map(p => p.y)
      assert.equal(data.index, index)
      assert.ok(Math.min(...ys) < p.y - 25 && Math.max(...ys) > p.y + 25, `${id}: not spanning shore`)
      assert.ok(Math.max(...xs) - Math.min(...xs) >= 155, `${id}: undersized coastal silhouette`)
      const art = cityBuildingImage(id, level, facing, 'sm')
      assert.ok([...requests].some(url => url.endsWith(art)), `${id} L${level} ${facing}: city did not load ${art}`)
      await page.screenshot({ path: `${out}/${id}-L${level}-${facing}-p${index}-${width}.png` })
      await tapCityWorldPoint(page, p)
      await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
      await page.getByRole('button', { name: 'Binayı kapat', exact: true }).tap()
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px L${level} ${facing}: ${spots.map(([id, index]) => `${id}@${index}`).join(' + ')}`)
  } finally { await ctx.close() }
}

async function main() {
  await fs.mkdir(out, { recursive: true })
  const b = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    for (const stage of [1, 5, 10, 15, 20].entries()) {
      for (const facing of facings.entries()) await check(b, stage, facing)
    }
  } finally { await b.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
