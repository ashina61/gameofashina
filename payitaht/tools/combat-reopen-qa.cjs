const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18)
const standard = process.env.STANDARD_RAID === '1'
const fixture = initialEmpire(now, standard ? 'standard-1x' : undefined)
const game = fixture.cities[0].game
for (const [id, level] of [['divan', 3], ['kisla', 1], ['konut', 10]]) {
  game.buildings[id] = level
  if (game.placement[id] === null) game.placement[id] = freePlotsFor(game, id)[0]
}
game.army.mizrakci = 25
game.citizens = 80
game.forest.workers = 0
game.workers.kereste = 0
game.claimed = OBJECTIVES.map(goal => goal.id)

const storage = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const raid = state => state.missions.find(mission => mission.kind === 'raid')
const capital = state => state.cities.find(city => city.id === fixture.activeCityId).game
const reports = (state, id) => state.reports.filter(report => report.id === `r-${id}`)

async function enter(context, at, errors, seed) {
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  if (seed) await seedSave(page, fixture)
  await page.addInitScript(time => { Date.now = () => time }, at)
  await page.goto(qaOrigin())
  await enterGame(page)
  await page.locator('[data-nav=island]').waitFor()
  return page
}

async function closeGame(page) {
  await Promise.all([
    page.waitForEvent('close', { timeout: 12000 }),
    page.close({ runBeforeUnload: true }),
  ])
}

async function openIsland(page) {
  const welcome = page.getByRole('dialog').filter({ has: page.getByText('HOŞ GELDİN, HÜKÜMDAR', { exact: true }) })
  if (await welcome.isVisible()) await welcome.getByRole('button', { name: 'Şehre dön', exact: true }).tap()
  await page.locator('[data-nav=island]').tap()
  await page.locator('.island-map').waitFor()
}

async function openVillage(page) {
  await openIsland(page)
  await page.getByRole('button', { name: /^Karaçalı, Barbar Köyü, seviye/ }).tap()
}

async function scenario(context, width) {
  const errors = []
  let page = await enter(context, now, errors, true)
  await openVillage(page)
  await page.getByText(standard ? /hazinesi 8 saatte dolar/ : /hazinesi 45 dakikada dolar/).waitFor()
  await page.getByRole('spinbutton', { name: 'Mızrakçı sayısı', exact: true }).fill('25')
  await page.getByRole('button', { name: 'Sefere çık', exact: true }).tap()
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.missions.some(m => m.kind === 'raid'), SAVE_KEY)
  const sailing = await storage(page), voyage = raid(sailing)
  assert.equal(voyage.npcId, 'sahil-koy')
  assert.equal(voyage.units.mizrakci, 25)
  await closeGame(page)

  page = await enter(context, voyage.arriveAt + 5_000, errors)
  const first = await storage(page)
  assert.equal(raid(first).id, voyage.id)
  assert.equal(raid(first).battle.state.round, 1)
  assert.equal(reports(first, voyage.id).length, 0)
  await openVillage(page)
  await page.getByText(/Burada savaş sürüyor \(tur 1\)/).waitFor()
  await page.screenshot({ path: `visual-review/troops/combat-round-${width}.png` })
  await closeGame(page)

  page = await enter(context, raid(first).battle.nextAt + 5_000, errors)
  const second = await storage(page)
  assert.equal(raid(second).id, voyage.id)
  assert.equal(raid(second).battle.state.round, 2)
  assert.equal(capital(second).army.mizrakci, 24, 'the first casualty is applied exactly once')
  assert.equal(reports(second, voyage.id).length, 0)
  await closeGame(page)

  page = await enter(context, raid(second).battle.nextAt + 65_000, errors)
  const returning = await storage(page), journey = raid(returning)
  assert.equal(journey.id, voyage.id)
  assert.equal(journey.resolved, true)
  assert.equal(journey.loot.wood, 414)
  assert.equal(capital(returning).army.mizrakci, 23)
  assert.equal(capital(returning).resources.wood, capital(sailing).resources.wood, 'loot does not credit before return')
  const [report] = reports(returning, voyage.id)
  assert.equal(reports(returning, voyage.id).length, 1)
  assert.equal(report.success, true)
  assert.match(report.title, /Karaçalı/)
  await closeGame(page)

  for (const delta of [5_000, 15_000]) {
    page = await enter(context, journey.returnAt + delta, errors)
    const settled = await storage(page)
    assert.equal(raid(settled), undefined, 'settled raid cannot reappear')
    assert.deepEqual(reports(settled, voyage.id), [report])
    assert.equal(capital(settled).army.mizrakci, 23)
    assert.equal(capital(settled).resources.wood, capital(sailing).resources.wood + journey.loot.wood)
    assert.equal(settled.activeCityId, fixture.activeCityId)
    if (delta === 15_000) {
      if (standard && width === 390 && process.env.RAID_SCREENSHOT) {
        await openVillage(page)
        await page.getByText(/hazinesi 8 saatte dolar/).waitFor()
        await page.evaluate(async () => {
          const running = document.getAnimations().filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime) && a.playState === 'running')
          await Promise.allSettled(running.map(a => a.finished))
        })
        await page.screenshot({ path: process.env.RAID_SCREENSHOT })
        await page.getByRole('button', { name: 'Kapat', exact: true }).last().tap()
      } else await openIsland(page)
      await page.locator('.island-toolbar').getByRole('button', { name: /^Raporlar/ }).tap()
      await page.locator('.report-card').getByText(report.title, { exact: true }).waitFor()
      await page.screenshot({ path: `visual-review/troops/combat-report-${width}.png` })
    }
    await closeGame(page)
  }
  assert.deepEqual(errors, [])
  return { width, preservedTwoRounds: true, casualties: 2, singleReport: true, deliveredWood: journey.loot.wood }
}

async function main() {
  await fs.mkdir('visual-review/troops', { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    const result = []
    for (const width of [360, 390, 430]) {
      const context = await browser.newContext({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
      await skipGuide(context)
      try { result.push(await scenario(context, width)) } finally { await context.close() }
    }
    await fs.writeFile('visual-review/troops/combat-report.json', JSON.stringify(result, null, 2))
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
