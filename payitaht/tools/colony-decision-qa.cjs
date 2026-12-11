/* Capital and colony confirmations survive tab closure. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { foundColony, initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18, 10)
const initial = initialEmpire(now)
const original = initial.cities[0]
function place(city, id, level) {
  city.game.buildings[id] = level
  city.game.placement[id] = freePlotsFor(city.game, id)[0]
  assert.notEqual(city.game.placement[id], undefined)
}
original.game.buildings.divan = 4
place(original, 'saray', 2)
place(original, 'liman', 2)
original.game.army.nakliye = 15
original.game.resources.gold = 10000
original.game.resources.wood = 10000
original.game.research.push('pusula', 'genisleme')
const first = foundColony(initial, 'zeytin', now)
assert.equal(first.error, undefined)
const second = foundColony(first.empire, 'sakiz', now)
assert.equal(second.error, undefined)
const fixture = second.empire
fixture.activeCityId = original.id
const home = fixture.cities.find(city => city.islandId === 'zeytin')
const outpost = fixture.cities.find(city => city.islandId === 'sakiz')
home.game.buildings.divan = 3
place(home, 'valilik', 1)
home.game.army.nakliye = 4
outpost.game.army.nakliye = 3
for (const { game } of fixture.cities) game.claimed = OBJECTIVES.map(goal => goal.id)
const advisor = page => page.getByRole('button', { name: /^Şehir danışmanı/ })
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const city = (state, id) => state.cities.find(c => c.id === id)
const identity = state => state.cities.map(c => [c.id, c.name, c.islandId])
const originalPalace = city(fixture, original.id).game.placement.saray
const newPalace = home.game.placement.valilik

async function openGame(context, at, errors, first = false) {
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  if (first) await seedSave(page, fixture)
  await page.addInitScript(time => { Date.now = () => time }, at)
  await page.goto(qaOrigin('COLONY_DECISION_QA_URL'))
  await enterGame(page)
  await advisor(page).waitFor()
  return page
}

async function closeGame(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 12000 }), page.close({ runBeforeUnload: true })])
}

async function selectCity(page, target) {
  await page.getByRole('button', { name: /^Şehir: .*Şehir seç$/ }).tap()
  await page.getByRole('menuitemradio', { name: new RegExp('^' + target.name) }).tap()
  await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key)).activeCityId === id, [SAVE_KEY, target.id])
}

async function administration(page) {
  await advisor(page).tap()
  await page.getByRole('tab', { name: 'Şehirler', exact: true }).tap()
  await page.getByRole('button', { name: 'Şehirler ve harita', exact: true }).tap()
  await page.getByRole('tab', { name: 'İdare', exact: true }).tap()
}

async function cancel(page, trigger, pattern) {
  await page.getByRole('button', { name: trigger, exact: true }).tap()
  const dialog = page.getByRole('alertdialog', { name: pattern })
  await dialog.getByRole('button', { name: 'Vazgeç', exact: true }).tap()
  await dialog.waitFor({ state: 'hidden' })
}

function verifyPalace(state) {
  assert.equal(state.capitalId, home.id)
  assert.equal(state.capitalMovedAt, now + 1000)
  const old = city(state, original.id).game
  assert.equal(old.buildings.saray, 0)
  assert.equal(old.placement.saray, null)
  const current = city(state, home.id).game
  assert.equal(current.buildings.valilik, 0)
  assert.equal(current.placement.valilik, null)
  assert.equal(current.buildings.saray, 1)
  assert.equal(current.placement.saray, newPalace)
  assert.equal(current.log.filter(e => e.text === 'Saray kuruldu: ' + home.name + ' artık başkent.').length, 1)
}

async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  const errors = []
  try {
    await skipGuide(context)
    let page = await openGame(context, now, errors, true)
    await selectCity(page, home)
    await administration(page)
    await cancel(page, 'Başkenti buraya taşı', /başkenti taşıma onayı/)
    await closeGame(page)

    page = await openGame(context, now + 1000, errors)
    const unchanged = await saved(page)
    assert.deepEqual(identity(unchanged), identity(fixture))
    assert.equal(unchanged.capitalId ?? original.id, original.id)
    assert.equal(unchanged.activeCityId, home.id)
    assert.equal(city(unchanged, original.id).game.placement.saray, originalPalace)
    assert.equal(city(unchanged, home.id).game.placement.valilik, newPalace)
    await administration(page)
    await page.getByRole('button', { name: 'Başkenti buraya taşı', exact: true }).tap()
    const move = page.getByRole('alertdialog', { name: /başkenti taşıma onayı/ })
    assert.ok((await move.innerText()).includes(home.name))
    await move.getByRole('button', { name: 'Başkenti taşı', exact: true }).tap()
    await page.getByText('BAŞKENT İDARESİ', { exact: true }).waitFor()
    await closeGame(page)

    page = await openGame(context, now + 2000, errors)
    const moved = await saved(page)
    verifyPalace(moved)
    assert.deepEqual(identity(moved), identity(fixture))
    assert.equal(moved.activeCityId, home.id)
    await selectCity(page, outpost)
    await administration(page)
    await cancel(page, 'Şehri terk et', /şehri terk etme onayı/)
    await closeGame(page)

    page = await openGame(context, now + 3000, errors)
    const kept = await saved(page)
    assert.deepEqual(identity(kept), identity(fixture))
    assert.equal(kept.activeCityId, outpost.id)
    assert.equal(city(kept, outpost.id).game.army.nakliye, 3)
    assert.equal(city(kept, home.id).game.army.nakliye, 4)
    await administration(page)
    await page.getByRole('button', { name: 'Şehri terk et', exact: true }).tap()
    const abandon = page.getByRole('alertdialog', { name: /şehri terk etme onayı/ })
    assert.ok((await abandon.innerText()).includes(outpost.name))
    await page.screenshot({ path: 'visual-review/colony-decision/confirm-' + width + '.png' })
    await abandon.getByRole('button', { name: 'Terk et', exact: true }).tap()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities.length === 2, SAVE_KEY)
    await closeGame(page)

    for (const elapsed of [4000, 5000]) {
      page = await openGame(context, now + elapsed, errors)
      const settled = await saved(page)
      verifyPalace(settled)
      assert.equal(settled.activeCityId, home.id)
      assert.deepEqual(identity(settled), identity(fixture).filter(c => c[0] !== outpost.id))
      assert.equal(city(settled, home.id).game.army.nakliye, 7)
      assert.equal(city(settled, original.id).game.army.nakliye, original.game.army.nakliye)
      assert.equal(city(settled, home.id).game.log.filter(e => e.text.startsWith(outpost.name + ' terk edildi.')).length, 1)
      if (elapsed === 5000) {
        await administration(page)
        await page.getByText('BAŞKENT İDARESİ', { exact: true }).waitFor()
        assert.equal(await page.getByRole('button', { name: 'Şehri terk et', exact: true }).count(), 0)
      }
      await closeGame(page)
    }
    assert.deepEqual(errors, [])
    return { width, cancelledBoth: true, capital: home.id, abandoned: outpost.id, shipsTransferredOnce: 3 }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/colony-decision', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/colony-decision/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
