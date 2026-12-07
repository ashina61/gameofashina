/* Cross-island fixture is injected once. The player launches and withdraws through the UI. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor } = require('../lib/game/engine.ts')
const { availableUnits } = require('../lib/game/expeditions.ts')

const now = Date.UTC(2026, 10, 27, 18)
const fixture = initialEmpire(now)
const start = fixture.cities[0].game
const roster = { yeniceri: 60, okcu: 20, kadirga: 3, nakliye: 2 }
for (const [id, level] of Object.entries({ divan: 3, kisla: 3, konut: 4, hamam: 1, liman: 2, tersane: 2 })) {
  start.buildings[id] = level
  start.placement[id] ??= freePlotsFor(start, id)[0]
}
Object.assign(start.army, roster)
start.workers.kereste = 0
start.forest.workers = 0
start.claimed = OBJECTIVES.map(goal => goal.id)

const originCity = fixture.activeCityId
const capital = state => state.cities.find(city => city.id === originCity).game
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const raid = state => state.missions.find(m => m.kind === 'raid')
const reports = (state, id) => state.reports.filter(r => r.id === 'r-' + id)
const selectedUnits = army => Object.fromEntries(Object.keys(roster).map(id => [id, army[id]]))
const emptyRoster = { yeniceri: 0, okcu: 0, kadirga: 0, nakliye: 0 }
assert.deepEqual(selectedUnits(capital(parseEmpire(JSON.stringify(fixture))).army), roster)

async function enter(context, at, errors, seed = false) {
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  if (seed) await seedSave(page, fixture)
  await page.addInitScript(time => { Date.now = () => time }, at)
  await page.goto(qaOrigin('NAVAL_RETREAT_QA_URL'))
  await enterGame(page)
  await page.locator('[data-nav=island]').waitFor()
  return page
}

async function leave(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 15000 }), page.close({ runBeforeUnload: true })])
}

async function island(page) {
  const welcome = page.getByRole('dialog').filter({ has: page.getByText('HOŞ GELDİN, HÜKÜMDAR', { exact: true }) })
  if (await welcome.isVisible()) await welcome.getByRole('button', { name: 'Şehre dön', exact: true }).tap()
  await page.locator('[data-nav=island]').tap()
  await page.getByRole('region', { name: 'Sahil Adası ada görünümü' }).waitFor()
}

async function advisor(page) {
  await island(page)
  await page.locator('.island-toolbar').getByRole('button', { name: /^Raporlar/ }).tap()
  const dialog = page.getByRole('dialog', { name: 'Serasker', exact: true })
  await dialog.waitFor()
  return dialog
}

async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  const errors = []
  try {
    await skipGuide(context)
    let page = await enter(context, now, errors, true)
    await island(page)
    await page.getByRole('button', { name: 'Harita', exact: true }).tap()
    const atlas = page.getByRole('dialog', { name: 'Dünya haritası' })
    await atlas.getByLabel('Ada seç').selectOption('zeytin')
    await atlas.getByRole('button', { name: 'Adayı gör', exact: true }).tap()
    const zeytin = page.getByRole('region', { name: 'Zeytin Adası ada görünümü' })
    await zeytin.getByRole('button', { name: /^Martı Yuvası, Korsan İni, seviye/ }).tap()
    const sail = page.getByRole('button', { name: 'Sefere çık', exact: true })
    assert.ok(await sail.isDisabled(), 'empty expedition cannot sail')
    for (const [unit, amount] of [['Yeniçeri', 60], ['Okçu', 20], ['Kadırga', 3]]) {
      await page.getByRole('spinbutton', { name: unit + ' sayısı', exact: true }).fill(String(amount))
    }
    await page.getByText(/2 nakliye gemisi gerekli.*boşta 2/).waitFor()
    await sail.tap()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).missions.some(m => m.kind === 'raid'), SAVE_KEY)
    const sailing = await saved(page), voyage = raid(sailing)
    assert.equal(voyage.npcId, 'zeytin-korsan')
    assert.equal(voyage.cityId, originCity)
    assert.deepEqual(voyage.units, roster)
    assert.deepEqual(selectedUnits(availableUnits(sailing, originCity)), emptyRoster)
    await leave(page)

    let nextAt = voyage.arriveAt
    let retreatAt = 0
    const survivors = { ...roster, kadirga: 2 }
    for (const round of [1, 2, 3]) {
      const openedAt = nextAt + 5000
      page = await enter(context, openedAt, errors)
      const fighting = await saved(page), current = raid(fighting)
      assert.equal(current.id, voyage.id)
      assert.equal(current.battle.stage, 'naval')
      assert.equal(current.battle.state.round, round)
      assert.equal(current.battle.state.rounds.length, round)
      assert.deepEqual(current.units, round === 3 ? survivors : roster)
      assert.deepEqual(selectedUnits(capital(fighting).army), round === 3 ? survivors : roster)
      assert.deepEqual(selectedUnits(availableUnits(fighting, originCity)), emptyRoster)
      assert.equal(reports(fighting, voyage.id).length, 0)
      nextAt = current.battle.nextAt
      if (round === 3) retreatAt = openedAt
      else await leave(page)
    }

    const serasker = await advisor(page)
    await serasker.getByRole('tab', { name: 'Seferler', exact: true }).tap()
    const row = serasker.locator('.mission-row').filter({ hasText: 'Martı Yuvası' })
    await row.getByText(/Savaşta · deniz · tur 3/).waitFor()
    await row.screenshot({ path: 'visual-review/troops/naval-retreat-' + width + '.png' })
    await row.getByRole('button', { name: 'Geri çekil', exact: true }).tap()
    await row.getByText(/^Dönüş /).waitFor()
    assert.equal(await row.getByRole('button', { name: 'Geri çekil', exact: true }).count(), 0)
    const withdrawn = await saved(page), returning = raid(withdrawn)
    assert.equal(returning.returnAt, retreatAt + voyage.returnAt - voyage.arriveAt)
    assert.equal(returning.id, voyage.id)
    assert.equal(returning.resolved, true)
    assert.equal(returning.battle, undefined)
    assert.deepEqual(returning.units, survivors)
    assert.deepEqual(returning.loot, { gold: 0, wood: 0 })
    const [report] = reports(withdrawn, voyage.id)
    assert.equal(reports(withdrawn, voyage.id).length, 1)
    assert.equal(report.success, false)
    assert.equal(report.battles[0].retreat, 3)
    assert.ok(report.lines.includes('Deniz savaşı:'))
    assert.ok(report.lines.some(line => /karaya çıkamadan/.test(line)))
    assert.equal(report.battles.length, 1)
    await leave(page)

    page = await enter(context, returning.returnAt - 5000, errors)
    const beforeDock = await saved(page)
    assert.deepEqual(raid(beforeDock), returning)
    assert.deepEqual(reports(beforeDock, voyage.id), [report])
    assert.deepEqual(selectedUnits(availableUnits(beforeDock, originCity)), emptyRoster)
    await leave(page)

    for (const offset of [5000, 15000]) {
      page = await enter(context, returning.returnAt + offset, errors)
      const docked = await saved(page)
      assert.equal(docked.activeCityId, originCity)
      assert.equal(raid(docked), undefined)
      assert.deepEqual(selectedUnits(capital(docked).army), survivors)
      assert.deepEqual(selectedUnits(availableUnits(docked, originCity)), survivors)
      assert.equal(capital(docked).resources.wood, capital(sailing).resources.wood)
      assert.deepEqual(reports(docked, voyage.id), [report])
      if (offset === 15000) {
        const reportDialog = await advisor(page)
        assert.equal(await reportDialog.locator('.report-card').getByText(report.title, { exact: true }).count(), 1)
      }
      await leave(page)
    }
    assert.deepEqual(errors, [])
    return { width, retreatRound: 3, escortShipsLost: 1, transportShipsReturned: 2, singleReport: true }
  } finally { await context.close() }
}


async function main() {
  await fs.mkdir('visual-review/troops', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/troops/naval-retreat-report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
