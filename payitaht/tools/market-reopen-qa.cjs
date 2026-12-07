/* Partially sold wood is withdrawn across tab closures. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { advanceEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18, 10)
const later = now + 120000
const quantity = 200
const price = 2
const sold = 9
const fixture = initialEmpire(now)
const initial = fixture.cities[0].game
for (const [id, level] of [['divan', 10], ['ambar', 10], ['ticaret_merkezi', 2], ['liman', 2]]) {
  initial.buildings[id] = level
  if (initial.placement[id] === null) initial.placement[id] = freePlotsFor(initial, id)[0]
}
initial.resources.wood = 800
initial.workers.kereste = 0
initial.claimed = OBJECTIVES.map(goal => goal.id)
const advisor = page => page.getByRole('button', { name: /^Şehir danışmanı/ })
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
function verifyGold(actual, at) {
  const baseline = advanceEmpire(structuredClone(fixture), at).cities[0].game.resources.gold
  assert.ok(Math.abs(actual - baseline - sold * price) < 1e-6, 'Only the sold portion should pay out')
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
  await page.goto(qaOrigin('MARKET_REOPEN_QA_URL'))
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
  await page.getByRole('button', { name: 'Tekliflerin', exact: true }).tap()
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
    await market(page)
    await page.getByRole('spinbutton', { name: 'Miktar', exact: true }).fill(String(quantity))
    await page.getByRole('spinbutton', { name: 'Birim fiyat', exact: true }).fill(String(price))
    await page.getByRole('button', { name: 'Teklif ver', exact: true }).tap()
    await page.locator('.own-offer').getByText('200 / 200 Kereste', { exact: false }).waitFor()
    const posted = await saved(page)
    assert.equal(posted.cities[0].game.resources.wood, initial.resources.wood - quantity)
    assert.equal(posted.world.offers.length, 1)
    const id = posted.world.offers[0].id
    await closeGame(page)

    for (const at of [later, later + 1000]) {
      page = await openGame(context, at, errors)
      await market(page)
      const row = page.locator('.own-offer[data-offer="' + id + '"]')
      await row.getByText('191 / 200 Kereste', { exact: false }).waitFor()
      const partial = await saved(page)
      assert.equal(partial.world.offers[0].left, quantity - sold)
      assert.equal(partial.cities[0].game.resources.wood, initial.resources.wood - quantity)
      verifyGold(partial.cities[0].game.resources.gold, at)
      if (at === later + 1000) {
        await page.screenshot({ path: 'visual-review/market-reopen/partial-' + width + '.png' })
        await row.getByRole('button', { name: 'Geri çek', exact: true }).tap()
        await page.getByText('Bu şehirde açık satış teklifi yok.', { exact: true }).waitFor()
        const withdrawn = await saved(page)
        assert.deepEqual(withdrawn.world.offers, [])
        assert.equal(withdrawn.cities[0].game.resources.wood, initial.resources.wood - sold)
        verifyGold(withdrawn.cities[0].game.resources.gold, at)
      }
      await closeGame(page)
    }

    const finalAt = later + 10000
    page = await openGame(context, finalAt, errors)
    await market(page)
    await page.getByText('Bu şehirde açık satış teklifi yok.', { exact: true }).waitFor()
    const settled = await saved(page)
    assert.deepEqual(settled.world.offers, [])
    assert.equal(settled.cities[0].game.resources.wood, initial.resources.wood - sold)
    verifyGold(settled.cities[0].game.resources.gold, finalAt)
    await closeGame(page)
    assert.deepEqual(errors, [])
    return { width, sold, earned: sold * price, refunded: quantity - sold, afterReopen: true }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/market-reopen', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/market-reopen/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
