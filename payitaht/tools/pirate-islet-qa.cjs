/* Test the playable city, tapping the painted island and confirming construction. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { SAVE_KEY, qaOrigin, seedSave, skipGuide, enterGame } = require('./lib/qa.cjs')

async function main() {
  const now = Date.UTC(2026, 11, 3, 10)
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    for (const [width, legacy] of [[360, false], [390, true], [430, true]]) {
      const e = initialEmpire(now), g = e.cities[0].game
      g.buildings.divan = 10
      g.buildings.ambar = 8
      g.buildings.tersane = 2; g.placement.tersane = 26
      g.resources = { gold: 8000, wood: 8000, knowledge: 800 }
      g.claimed = OBJECTIVES.map(objective => objective.id)
      if (legacy) { g.placement.korsan_kalesi = width === 390 ? 27 : 28; g.buildings.korsan_kalesi = 3 }
      const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
      try {
        await skipGuide(context); await seedSave(context, e)
        await context.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
        const page = await context.newPage(), errors = []
        page.on('pageerror', error => errors.push(error.message))
        await page.clock.install({ time: now }); await page.goto(qaOrigin()); await enterGame(page)
        await page.waitForFunction(() => document.documentElement.dataset.parcelCamera && window.__payitahtQa)
        const entry = page.locator('.construction-entry[data-building="korsan_kalesi"]')
        if (!legacy) {
          await page.evaluate(() => window.__payitahtQa.plot(27))
          await page.locator('.construction-register').waitFor()
          assert.equal(await entry.count(), 0, 'Ordinary pier should not list the castle')
          await page.evaluate(() => window.__payitahtQa.close())
        }
        await page.evaluate(() => document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: { x: 2850, y: 1796, zoom: 1.5 } })))
        await page.clock.runFor(450)
        const screen = await page.evaluate(legacy => {
          const camera = JSON.parse(document.documentElement.dataset.parcelCamera)
          const top = document.querySelector('.ika-top').getBoundingClientRect().bottom
          const bottom = document.querySelector('.ika-nav').getBoundingClientRect().top
          const outline=JSON.parse(document.documentElement.dataset.parcelReview??'[]').find(p=>p.id==='korsan_kalesi')?.outline
          const topmost=outline?.reduce((a,b)=>a.y<b.y?a:b)
          const x=legacy&&topmost?topmost.x*.65+2850*.35:2850
          const y=legacy&&topmost?topmost.y*.65+1796*.35:1796
          return { x: innerWidth / 2 + (x - camera.x) * camera.zoom, y: (top + bottom) / 2 + (y - camera.y) * camera.zoom }
        }, legacy)
        if (process.env.PIRATE_QA_OUT) await page.screenshot({ path: process.env.PIRATE_QA_OUT + '/island-' + width + '.png' })
        await page.touchscreen.tap(screen.x, screen.y)
        if (legacy) {
          const runtimeSlot = await page.evaluate(() => JSON.parse(document.documentElement.dataset.parcelReview).find(piece => piece.id === 'korsan_kalesi')?.index)
          assert.equal(runtimeSlot, 28)
          await page.locator('.building-inspector[data-building="korsan_kalesi"]').waitFor()
        } else {
          await entry.locator('summary').click()
          await entry.getByRole('button', { name: 'Korsan Kalesi inşa et', exact: true }).click()
          await page.clock.runFor(100)
          const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game, SAVE_KEY)
          assert.equal(saved.placement.korsan_kalesi, 28)
          assert.equal(saved.queue[0].id, 'korsan_kalesi')
        }
        assert.deepEqual(errors, [])
        console.log(width, legacy ? 'castle is on the island and tappable' : 'pier excludes castle, island tap starts its build')
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
