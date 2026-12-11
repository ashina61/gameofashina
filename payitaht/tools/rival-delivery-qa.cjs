/* Rival goods and sale proceeds reach the correct city once across tab closures. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, foundColony, advanceEmpire } = require('../lib/game/empire.ts')
const { marketOffers, marketDeliveryTiming, rivalById } = require('../lib/game/rivals.ts')
const { idleMerchants } = require('../lib/game/expeditions.ts')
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
capital.research.push('pusula', 'genisleme')
const found = foundColony(startingEmpire, 'zeytin', now)
assert.equal(found.error, undefined)
const fixture = found.empire
const standard = process.env.STANDARD_MARKET === '1'
// Isolate the market: the separate colony suite covers a genuine 1× expedition.
if (standard) for (const { game } of fixture.cities) game.progressionPace = 'standard-1x'
const colony = fixture.cities.find(c => c.id !== capitalId)
build(colony.game, 'ticaret_merkezi', 2)
build(colony.game, 'ambar', 2)
build(colony.game, 'liman', 1)
colony.game.resources.gold = 3000
for (const { game } of fixture.cities) {
  game.resources.wood = 800
  game.workers.kereste = 0
  game.claimed = OBJECTIVES.map(goal => goal.id)
}

const deals = [
  { kind: 'buy', offerId: 'r-lale-498834-0', amount: 260, payment: 572, from: 'Lalezar' },
  { kind: 'sell', offerId: 'r-kemer-498834-0', amount: 170, payment: 238, from: 'Kemerkale' },
]
const advisor = page => page.getByRole('button', { name: /^Şehir danışmanı/ })
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const city = (state, id) => state.cities.find(c => c.id === id).game
const row = (page, offerId) => page.locator('.trade-offer[data-offer="' + offerId + '"]')
function verify(state, at, delivered, { kind, offerId, amount, payment, from }) {
  const baseline = advanceEmpire(structuredClone(fixture), at)
  const selling = kind === 'sell'
  const woodDelta = selling ? -amount : (delivered ? amount : 0)
  const goldDelta = selling ? (delivered ? payment : 0) : -payment
  assert.equal(city(state, capitalId).resources.wood, 800)
  assert.equal(city(state, colony.id).resources.wood, 800 + woodDelta)
  assert.ok(Math.abs(city(state, capitalId).resources.gold - city(baseline, capitalId).resources.gold) < 1e-6, 'capital did not pay or receive akçe')
  assert.ok(Math.abs(city(state, colony.id).resources.gold - city(baseline, colony.id).resources.gold - goldDelta) < 1e-6, 'colony akçe changes only at the expected stage')
  assert.equal(state.world.traded.filter(id => id === offerId).length, 1)
  assert.equal(state.world.deliveries.filter(d => d.id === 'd-' + offerId).length, delivered ? 0 : 1)
  const log = selling ? `${amount} wood ${from} pazarına satıldı` : `${amount} wood alındı`
  assert.equal(city(state, colony.id).log.filter(entry => entry.text.includes(log)).length, 1)
  assert.equal(city(state, capitalId).log.filter(entry => entry.text.includes(log)).length, 0)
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

async function market(page, kind) {
  await advisor(page).tap()
  await page.getByRole('button', { name: /^İnşa emri ver$/ }).tap()
  await page.getByRole('button', { name: 'Kurulu', exact: true }).tap()
  const entry = page.locator('.construction-entry[data-building="ticaret_merkezi"]')
  await entry.locator('summary').tap()
  await entry.getByRole('button', { name: 'Binaya git', exact: true }).tap()
  const panel = page.getByRole('dialog', { name: 'Ticaret Merkezi', exact: true })
  await panel.getByRole('button', { name: 'Yapıyı yönet', exact: true }).tap()
  if (kind === 'sell') await page.getByRole('radio', { name: 'Sat', exact: true }).tap()
  await page.getByRole('combobox', { name: 'Mal', exact: true }).selectOption('wood')
}

async function selectCity(page, target) {
  await page.getByRole('button', { name: /^Şehir: .*Şehir seç$/ }).tap()
  await page.getByRole('menuitemradio', { name: new RegExp('^' + target.name) }).tap()
  await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key)).activeCityId === id, [SAVE_KEY, target.id])
}

async function scenario(browser, width, deal) {
  const { kind, offerId, amount, payment, from } = deal
  const selling = kind === 'sell'
  const cargoId = 'd-' + offerId
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  const errors = []
  const deliveryHeading = page => page.getByRole('heading', { name: 'Yoldaki teslimatlar', exact: true })
  try {
    await skipGuide(context)
    let page = await openGame(context, now, errors, true)
    await market(page, kind)
    await row(page, offerId).getByText(`${amount} Kereste`, { exact: true }).waitFor()
    if (standard) {
      const o = marketOffers(fixture, now).find(x => x.id === offerId)
      const expected = marketDeliveryTiming(colony.game, rivalById(o.rivalId).islandId, colony.islandId, amount, selling)
      await row(page, offerId).getByText(new RegExp('~' + Math.round(expected.totalMs / 60000) + ' dk')).waitFor()
    }
    await row(page, offerId).getByRole('button', { name: `${selling ? 'Sat' : 'Al'} · ${payment} akçe`, exact: true }).tap()
    await row(page, offerId).waitFor({ state: 'hidden' })
    const purchase = await saved(page)
    verify(purchase, now, false, deal)
    const cargo = purchase.world.deliveries.find(d => d.id === cargoId)
    assert.equal(cargo.cityId, colony.id)
    assert.equal(cargo.amount, selling ? payment : amount)
    assert.equal(cargo.good, selling ? 'gold' : 'wood')
    assert.equal(cargo.from, from)
    if (standard) {
      assert.ok(cargo.eta > now + 6 * 60000 && cargo.loadedAt > now)
      assert.equal(cargo.departAt, now)
      assert.equal(idleMerchants(purchase), idleMerchants(fixture) - (selling ? cargo.ships : 0))
      if (selling) assert.ok(cargo.loadedAt < cargo.turnAt && cargo.turnAt < cargo.eta)
    } else {
      assert.ok(cargo.eta > now + 1000 && cargo.eta < now + 49 * 60000)
      assert.equal(cargo.loadedAt, undefined)
    }
    await closeGame(page)

    page = await openGame(context, now + 1000, errors)
    const inTransit = await saved(page)
    verify(inTransit, now + 1000, false, deal)
    assert.deepEqual(inTransit.world.deliveries.find(d => d.id === cargoId), cargo)
    await market(page, kind)
    assert.equal(await row(page, offerId).count(), 0)
    await page.getByRole('button', { name: 'Tekliflerin', exact: true }).tap()
    await deliveryHeading(page).waitFor()
    await page.getByText(new RegExp(`^${cargo.amount} ${selling ? 'Akçe' : 'Kereste'} · ${from}`)).waitFor()
    if (standard) await page.getByText(selling ? /Satış yükü hazırlanıyor ·/ : /Yükleniyor ·/).waitFor()
    await page.screenshot({ path: `visual-review/rival-delivery/${kind}-in-transit-${width}.png` })
    await page.getByRole('dialog', { name: 'Ticaret Merkezi sayfası', exact: true }).getByRole('button', { name: 'Kapat', exact: true }).tap()
    await selectCity(page, fixture.cities[0])
    await closeGame(page)

    for (const elapsed of [1000, 5000]) {
      const at = cargo.eta + elapsed
      page = await openGame(context, at, errors)
      const settled = await saved(page)
      assert.equal(settled.activeCityId, capitalId)
      verify(settled, at, true, deal)
      if (standard) assert.equal(idleMerchants(settled), idleMerchants(fixture))
      if (elapsed === 5000) {
        await selectCity(page, colony)
        await market(page, kind)
        assert.equal(await row(page, offerId).count(), 0)
        await page.getByRole('button', { name: 'Tekliflerin', exact: true }).tap()
        assert.equal(await deliveryHeading(page).count(), 0)
      }
      await closeGame(page)
    }
    assert.deepEqual(errors, [])
    return { width, kind, amount, payment, deliveredTo: colony.id, deliveredOnce: true, etaMs: cargo.eta - now, loadingMs: (cargo.loadedAt ?? now) - now, standard }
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
    for (const deal of deals) for (const width of [360, 390, 430]) result.push(await scenario(browser, width, deal))
    await fs.writeFile('visual-review/rival-delivery/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
