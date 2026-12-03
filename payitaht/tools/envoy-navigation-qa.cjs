/* Mobile regression: the player's real Envoy button opens diplomacy, not a raid.
 * Run against a static export with Playwright installed; optional QA_CHROME_PATH.
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { SAVE_KEY, seedSave, skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')
const source = require('./fixtures/late-game.json')

async function check(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const now = Date.now()
  const empire = structuredClone(source)
  empire.activeCityId = empire.cities[0].id
  empire.missions = []; empire.sieges = []; empire.threats = []; empire.shipments = []
  empire.world.messages = []; empire.world.proposals = []; empire.world.wars = []; empire.world.alliance = null
  delete empire.world.pact
  for (const c of empire.cities) c.game.updatedAt = now
  await seedSave(page, empire)
  await skipGuide(page)
  try {
    await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await enterGame(page)
    await page.getByRole('button', { name: /Diplomasi danışmanı/ }).click()
    const rulers = page.getByRole('tab', { name: 'Hükümdarlar', exact: true })
    const ranking = page.getByRole('tab', { name: 'Sıralama', exact: true })
    const relations = page.getByRole('tab', { name: 'İlişkiler', exact: true })
    const back = page.getByRole('button', { name: 'Geri', exact: true }).first()
    await rulers.click()
    await page.locator('.envoy-page .rival-row').first().click()
    await relations.waitFor()
    assert.equal(await relations.getAttribute('aria-selected'), 'true')
    assert.equal(await page.getByRole('heading', { name: 'İşgal et', exact: true }).isVisible(), false)
    await page.getByRole('button', { name: 'Selam', exact: true }).click()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).world.messages.some(m => m.subject === 'Selamınıza selam'), SAVE_KEY)
    await page.getByText('Askerî seçenekler', { exact: true }).click()
    await page.getByRole('heading', { name: 'İşgal et', exact: true }).waitFor()
    await back.click()
    assert.equal(await rulers.getAttribute('aria-selected'), 'true')
    await ranking.click()
    await page.locator('.envoy-page .rank-podium button:not(:disabled)').first().click()
    await relations.waitFor()
    assert.equal(await relations.getAttribute('aria-selected'), 'true')
    await page.evaluate(() => history.back())
    assert.equal(await ranking.getAttribute('aria-selected'), 'true')
    await back.click()
    await page.getByRole('button', { name: 'Ada', exact: true }).click()
    await page.locator('.island-npc').first().click()
    assert.equal(await page.getByRole('tab', { name: 'Sefer', exact: true }).getAttribute('aria-selected'), 'true')
    assert.deepEqual(errors, [])
    console.log(`${width}px: Envoy → Relations → return by UI or browser; island still opens Expedition`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await check(browser, width) }
  finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
