/* Rival goods reach their purchasing city exactly once across tab closures. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, foundColony, advanceEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18, 10)
const startingEmpire = initialEmpire(now)
const capitalId = startingEmpire.activeCityId
const capital = startingEmpire.cities[0].game
function build(game, id, level) {
  game.buildings[id] = level
  if (game.placement[id] === null) game.placement[id] = freePlotsFor(game, id)[0]
}
capital.buildings.divan = 4
capital.buildings.ambar = 4
build(capital, 'saray', 2)
build(capital, 'liman', 2)
capital.army.nakliye = 5
capital.resources.gold = 8000
capital.resources.wood = 8000
const found = foundColony(startingEmpire, 'zeytin', now)
assert.equal(found.error, undefined)
const fixture = found.empire
const colony = fixture.cities.find(c => c.id !== capitalId)
build(colony.game, 'ticaret_merkezi', 2)
build(colony.game, 'ambar', 2)
colony.game.resources.gold = 3000
for (const { game } of fixture.cities) {
  game.resources.wood = 800
  game.workers.kereste = 0
  game.claimed = OBJECTIVES.map(goal => goal.id)
}

const offerId = 'r-lale-498834-0'
const cargoId = 'd-' + offerId
const amount = 260
const payment = 572
const advisor = page => page.getByRole('button', { name: /^Şehir danışmanı/ })
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const city = (state, id) => state.cities.find(c => c.id === id).game
const row = page => page.locator('.trade-offer[data-offer="' + offerId + '"]')
function verify(state, at, delivered) {
  const baseline = advanceEmpire(structuredClone(fixture), at)
  assert.equal(city(state, capitalId).resources.wood, 800)
  assert.equal(city(state, colony.id).resources.wood, 800 + (delivered ? amount : 0))
  assert.ok(Math.abs(city(state, capitalId).resources.gold - city(baseline, capitalId).resources.gold) < 1e-6)
  assert.ok(Math.abs(city(state, colony.id).resources.gold - city(baseline, colony.id).resources.gold + payment) < 1e-6)
  assert.equal(state.world.traded.filter(id => id === offerId).length, 1)
  assert.equal(state.world.deliveries.filter(d => d.id === cargoId).length, delivered ? 0 : 1)
  assert.equal(city(state, colony.id).log.filter(entry => entry.text.includes('260 wood alındı')).length, 1)
}

async function openGame(context, at, errors, first = false) {
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  if (first) await seedSave(page, fixture)
  await page.addInitScript(time => { Date.now = () => time }, at)
  await page.goto(qaOrigin('RIVAL_DELIVERY_QA_URL'))
  await enterGame(page)
  await advisor(page).waitFor()
  return page
}

async function closeGame(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 12000 }), page.close({ runBeforeUnload: true })])
}

async function market(page) {
  await advisor(page).tap()
  await page.getByRole('button', { name: /^İnşa emri ver$/ }).tap()
  await page.getByRole('button', { name: 'Kurulu', exact: true }).tap()
  const entry = page.locator('.construction-entry[data-building="ticaret_merkezi"]')
  await entry.locator('summary').tap()
  await entry.getByRole('button', { name: 'Binaya git', exact: true }).tap()
  const panel = page.getByRole('dialog', { name: 'Ticaret Merkezi', exact: true })
  await panel.getByRole('button', { name: 'Yapıyı yönet', exact: true }).tap()
  await page.getByRole('combobox', { name: 'Mal', exact: true }).selectOption('wood')
}

async function selectCity(page, target) {
  await page.getByRole('button', { name: /^Şehir: .*Şehir seç$/ }).tap()
  await page.getByRole('menuitemradio', { name: new RegExp('^' + target.name) }).tap()
  await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key)).activeCityId === id, [SAVE_KEY, target.id])
}

async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  const errors = []
  const deliveryHeading = page => page.getByRole('heading', { name: 'Yoldaki teslimatlar', exact: true })
  try {
    await skipGuide(context)
    let page = await openGame(context, now, errors, true)
    await market(page)
    await row(page).getByText('260 Kereste', { exact: true }).waitFor()
    await row(page).getByRole('button', { name: 'Al · 572 akçe', exact: true }).tap()
    await row(page).waitFor({ state: 'hidden' })
    const purchase = await saved(page)
    verify(purchase, now, false)
    const cargo = purchase.world.deliveries.find(d => d.id === cargoId)
    assert.equal(cargo.cityId, colony.id)
    assert.equal(cargo.amount, amount)
    assert.equal(cargo.good, 'wood')
    assert.ok(cargo.eta > now + 1000 && cargo.eta < now + 49 * 60000)
    await closeGame(page)

    page = await openGame(context, now + 1000, errors)
    assert.deepEqual((await saved(page)).world.deliveries.find(d => d.id === cargoId), cargo)
    await market(page)
    assert.equal(await row(page).count(), 0)
    await page.getByRole('button', { name: 'Tekliflerin', exact: true }).tap()
    await deliveryHeading(page).waitFor()
    await page.getByText(new RegExp('^260 Kereste · ' + cargo.from)).waitFor()
    await page.screenshot({ path: 'visual-review/rival-delivery/in-transit-' + width + '.png' })
    await page.getByRole('dialog', { name: 'Ticaret Merkezi sayfası', exact: true }).getByRole('button', { name: 'Kapat', exact: true }).tap()
    await selectCity(page, fixture.cities[0])
    await closeGame(page)

    for (const elapsed of [1000, 5000]) {
      const at = cargo.eta + elapsed
      page = await openGame(context, at, errors)
      const settled = await saved(page)
      assert.equal(settled.activeCityId, capitalId)
      verify(settled, at, true)
      if (elapsed === 5000) {
        await selectCity(page, colony)
        await market(page)
        assert.equal(await row(page).count(), 0)
        await page.getByRole('button', { name: 'Tekliflerin', exact: true }).tap()
        assert.equal(await deliveryHeading(page).count(), 0)
      }
      await closeGame(page)
    }
    assert.deepEqual(errors, [])
    return { width, purchased: amount, paid: payment, deliveredTo: colony.id, deliveredOnce: true }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/rival-delivery', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/rival-delivery/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
