/* Two Kışla training orders survive tab closure. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18, 10)
const fixture = initialEmpire(now)
const initial = fixture.cities[0].game
initial.buildings.divan = 4
initial.buildings.kisla = 1
initial.placement.kisla = freePlotsFor(initial, 'kisla')[0]
initial.workers.kereste = 0
initial.claimed = OBJECTIVES.map(goal => goal.id)
const quantities = [3, 5]
const total = quantities.reduce((a, b) => a + b, 0)
const advisor = page => page.getByRole('button', { name: /^Şehir danışmanı/ })
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game, SAVE_KEY)

async function openGame(context, at, errors, first = false) {
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  if (first) await seedSave(page, fixture)
  await page.addInitScript(time => { Date.now = () => time }, at)
  await page.goto(qaOrigin('TRAINING_REOPEN_QA_URL'))
  await enterGame(page)
  await advisor(page).waitFor()
  return page
}

async function closeGame(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 12000 }), page.close({ runBeforeUnload: true })])
}

async function barracks(page) {
  await advisor(page).tap()
  await page.getByRole('button', { name: 'İnşa emri ver', exact: true }).tap()
  await page.getByRole('button', { name: 'Kurulu', exact: true }).tap()
  const entry = page.locator('.construction-entry[data-building="kisla"]')
  await entry.locator('summary').tap()
  await entry.getByRole('button', { name: 'Binaya git', exact: true }).tap()
  const panel = page.getByRole('dialog', { name: 'Kışla', exact: true })
  await panel.getByRole('button', { name: 'Yapıyı yönet', exact: true }).tap()
  const detail = page.getByRole('dialog', { name: 'Kışla sayfası', exact: true })
  await detail.getByRole('button', { name: /^Mızrakçı Kayıtlı:/ }).waitFor()
  return detail
}

function verify(state, completed) {
  const count = quantities.slice(0, completed).reduce((a, b) => a + b, 0)
  assert.equal(state.resources.wood, initial.resources.wood - total * 30)
  assert.equal(state.army.mizrakci, count)
  assert.equal(state.stats.trained, count)
  assert.deepEqual(state.drills.map(order => [order.id, order.count]), quantities.slice(completed).map(n => ['mizrakci', n]))
  for (const [index, n] of quantities.entries()) {
    assert.equal(state.log.filter(e => e.text === n + ' Mızrakçı sancağın altına girdi.').length, index < completed ? 1 : 0)
  }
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
    const detail = await barracks(page)
    await detail.getByRole('button', { name: /^Mızrakçı Kayıtlı:/ }).tap()
    let committed = 0
    for (const [index, count] of quantities.entries()) {
      committed += count
      await detail.getByRole('spinbutton', { name: 'Üretim adedi', exact: true }).fill(String(count))
      await detail.getByRole('button', { name: count + ' Mızrakçı Eğit', exact: true }).tap()
      await detail.getByText('Üretim kuyruğu · ' + (index + 1) + ' emir', { exact: true }).waitFor()
      const state = await saved(page)
      assert.equal(state.resources.wood, initial.resources.wood - committed * 30)
      assert.equal(state.resources.gold, initial.resources.gold - committed * 40)
    }
    const enqueued = await saved(page)
    verify(enqueued, 0)
    const [first, second] = enqueued.drills
    assert.equal(second.start, first.end)
    await closeGame(page)

    page = await openGame(context, first.start + 1000, errors)
    const early = await saved(page)
    verify(early, 0)
    assert.deepEqual(early.drills, enqueued.drills)
    await closeGame(page)

    page = await openGame(context, first.end + 1000, errors)
    const midway = await saved(page)
    verify(midway, 1)
    assert.deepEqual(midway.drills, [second])
    const midPage = await barracks(page)
    await midPage.getByText('Üretim kuyruğu · 1 emir', { exact: true }).waitFor()
    await midPage.getByRole('button', { name: 'Mızrakçı Kayıtlı: 3', exact: true }).waitFor()
    await page.screenshot({ path: 'visual-review/training-reopen/midway-' + width + '.png' })
    await closeGame(page)

    for (const elapsed of [1000, 5000]) {
      page = await openGame(context, second.end + elapsed, errors)
      const settled = await saved(page)
      verify(settled, 2)
      for (const [index, order] of [first, second].entries()) {
        assert.equal(settled.log.find(e => e.text === quantities[index] + ' Mızrakçı sancağın altına girdi.').time, order.end)
      }
      if (elapsed === 5000) {
        const finalPage = await barracks(page)
        await finalPage.getByRole('button', { name: 'Mızrakçı Kayıtlı: 8', exact: true }).waitFor()
        assert.equal(await finalPage.locator('.training-queue-disclosure').count(), 0)
      }
      await closeGame(page)
    }
    assert.deepEqual(errors, [])
    return { width, quantities, finalArmy: total, woodCost: total * 30, goldCost: total * 40 }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/training-reopen', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/training-reopen/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
