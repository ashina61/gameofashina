/* Rendered UI regression: city art must survive navigation between screens. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { cityBuildingImage } = require('../lib/game/city-map/parcel-city.ts')
const { skipGuide, seedSave, enterGame, qaOrigin } = require('./lib/qa.cjs')
async function main() {
 const out = 'visual-review/art-consistency'
 await fs.mkdir(out, { recursive: true })
 const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
 const errors = []
 try {
  for (const width of [360, 390, 430]) {
   const e = initialEmpire(Date.now()), g = e.cities[0].game
   g.claimed = OBJECTIVES.map(o => o.id)
   for (const id of Object.keys(g.buildings)) { g.buildings[id] = 0; g.placement[id] = null }
   for (const [index, id] of ['divan', 'konut', 'carsi', 'ambar', 'kereste', 'medrese', 'kisla'].entries()) { g.buildings[id] = 10; g.placement[id] = index }
   const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
   await skipGuide(context); await seedSave(context, e)
   await context.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
   const p = await context.newPage()
   p.on('pageerror', error => errors.push(error.message))
   const art = async (locator, id, level, visible = true) => {
    await locator.waitFor({ state: visible ? 'visible' : 'attached' })
    const src = await locator.getAttribute('src')
    assert.ok(new URL(src, qaOrigin()).pathname.endsWith(cityBuildingImage(id, level)), `${id} ${level}: old UI artwork ${src}`)
    await locator.evaluate(img => img.decode())
    assert.ok(await locator.evaluate(img => img.naturalWidth > 0))
   }
   await p.goto(qaOrigin())
   await art(p.locator('.title-skyline .is-mid'), 'divan', 8, false)
   await p.screenshot({ path: `${out}/title-${width}.png` })
   await enterGame(p)
   await p.waitForFunction(() => window.__payitahtQa)
   await p.evaluate(() => window.__payitahtQa.panel('economy'))
   await p.locator('.treasury-ledger-details > summary').click()
   await art(p.locator('.treasury-income-sources img').nth(0), 'konut', 10)
   await art(p.locator('.treasury-income-sources img').nth(1), 'carsi', 10)
   await p.screenshot({ path: `${out}/treasury-${width}.png` })
   await p.evaluate(() => window.__payitahtQa.panel('people'))
   const jobs = p.locator('.civic-jobs button')
   for (const [i, id] of ['kereste', 'medrese', 'carsi'].entries()) await art(jobs.nth(i).locator('img'), id, 10)
   await p.screenshot({ path: `${out}/people-${width}.png` })
   await p.evaluate(() => window.__payitahtQa.panel('cities'))
   await art(p.locator('.civic-settlement img').first(), 'divan', 10)
   await p.evaluate(() => window.__payitahtQa.island())
   await art(p.locator('.island-city img'), 'divan', 10)
   await p.screenshot({ path: `${out}/island-${width}.png` })
   assert.deepEqual(errors, [])
   await context.close()
   console.log(`${width}px: title, treasury, workforce, city list and island share current city art`)
  }
 } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
