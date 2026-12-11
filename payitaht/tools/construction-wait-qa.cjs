const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { execute, freePlotsFor } = require('../lib/game/engine.ts')
const { SAVE_KEY, enterGame, qaOrigin, seedSave, skipGuide } = require('./lib/qa.cjs')

const START = Date.parse('2026-12-10T20:00:00Z')

async function check(browser, width, readyResearch) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.clock.install({ time: START })
    const empire = initialEmpire(START)
    let game = empire.cities[0].game
    game.buildings.divan = 8
    game.resources.gold = 4_200
    game.resources.wood = 4_200
    if (readyResearch) {
      game.buildings.medrese = 1
      game.placement.medrese = freePlotsFor(game, 'medrese')[0]
    }
    for (const id of ['konut', 'kereste', 'ambar']) {
      const order = execute(game, { type: 'build', id }, START)
      assert.equal(order.error, undefined)
      game = order.game
    }
    empire.cities[0].game = game
    await seedSave(page, empire)
    await skipGuide(context)
    await context.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await enterGame(page)
    await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
    await page.evaluate(() => window.__payitahtQa.building('divan'))
    if (await page.locator('.building-inspector-details').isVisible()) await page.locator('.building-inspector-details').click()
    const divan = page.locator('.bp-of-divan')
    const wait = divan.getByRole('complementary', { name: 'İnşaat bekleme bilgisi', exact: true })
    const readGame = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game, SAVE_KEY)
    await wait.waitFor()
    assert.match(await wait.innerText(), /İnşaat sırası dolu.*İlk yuva Konaklar bitince açılır/s)
    assert.match(await wait.locator('time').getAttribute('datetime'), /^PT[1-9]\d*S$/)
    assert.equal(await divan.locator('.bp-action-footer .bp-upgrade-button').isDisabled(), true)
    assert.equal(await divan.locator('.bp-marble-supply:visible').count(), 0)
    const action = wait.getByRole('button', { name: readyResearch ? 'Bu sırada araştırmalara bak' : 'İş sırasını gör', exact: true })
    await wait.scrollIntoViewIfNeeded()
    const box = await action.boundingBox()
    assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width)
    if (width === 390) {
      await fs.mkdir('visual-review/construction-wait', { recursive: true })
      await page.screenshot({ path: 'visual-review/construction-wait/queue-wait-390.png' })
    }
    await action.tap()
    if (readyResearch) {
      await page.getByRole('dialog', { name: /Âlim.*Araştırma/ }).waitFor()
      assert.equal((await readGame()).study, null, 'preview does not start research')
    } else {
      await page.getByRole('dialog', { name: 'Şehrini büyüt', exact: true }).waitFor()
      assert.equal(await page.locator('.construction-status').getAttribute('open'), '')
      assert.equal(await page.locator('.construction-queue .job-progress').count(), 1)
      assert.equal(await page.locator('.construction-queue').getByText(/Henüz başlamadı/).count(), 2)
    }
    assert.deepEqual((await readGame()).queue.map(j => [j.id, j.start, j.end]), game.queue.map(j => [j.id, j.start, j.end]))
    await page.getByRole('dialog').getByRole('button', { name: 'Geri', exact: true }).tap()
    await wait.waitFor()
    const fixedNow = await page.evaluate(() => Date.now())
    await page.clock.fastForward(game.queue[0].end - fixedNow + 1500)
    await wait.waitFor({ state: 'hidden' })
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities[0].game.queue.length === 2, SAVE_KEY)
    assert.equal((await readGame()).buildings.konut, game.buildings.konut + 1)
    assert.deepEqual(errors, [])
    console.log(`${width}px: full queue, ${readyResearch ? 'research' : 'real queue'} shortcut, back and first job completion passed`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    for (const width of [360, 390, 430]) await check(browser, width, width === 390)
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
