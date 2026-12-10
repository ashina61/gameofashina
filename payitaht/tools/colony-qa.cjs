/* Regression: title → Ada → Dünya Haritası → first colony → return to capital.
 * NODE_OPTIONS="--import tsx" node tools/colony-qa.cjs (static game at QA_URL).
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { freePlots } = require('../lib/game/engine.ts')
const { COLONY_COST, initialEmpire } = require('../lib/game/empire.ts')
const { SAVE_KEY, seedSave, skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')

async function check(browser, width, deficits, locked = false) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const save = initialEmpire(Date.now())
  const capital = save.cities[0].game
  if (!locked) capital.research.push('pusula', 'genisleme')
  capital.buildings.saray = 1
  capital.placement.saray = freePlots(capital, 'sehir')[0]
  capital.buildings.liman = 1
  capital.placement.liman = freePlots(capital, 'liman')[0]
  capital.army.nakliye = 3
  capital.resources.gold = COLONY_COST.gold + (deficits ? -600 : 300)
  capital.resources.wood = COLONY_COST.wood + (deficits ? -700 : 300)
  await seedSave(page, save)
  await skipGuide(page)
  const readSave = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
  try {
    await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await enterGame(page)
    await page.getByRole('button', { name: 'Ada', exact: true }).click()
    await page.getByRole('region', { name: /Sahil Adası ada görünümü/ }).waitFor()
    await page.getByRole('button', { name: 'Harita', exact: true }).click()
    await page.getByRole('dialog', { name: 'Dünya haritası' }).getByLabel('Ada seç').selectOption('zeytin')
    const sheet = page.getByLabel('Zeytin Adası adası', { exact: true })
    const found = sheet.getByRole('button', { name: 'Koloni kur' })
    await found.waitFor()
    await found.waitFor({ state: 'visible' })
    const button = await found.elementHandle()
    await page.waitForFunction(el => {
      const box = el.getBoundingClientRect()
      const body = el.closest('.bp-scroll').getBoundingClientRect()
      return box.x >= 0 && box.right <= innerWidth && box.bottom <= Math.min(body.bottom, innerHeight)
    }, button, { timeout: 5000 })
    if (locked) {
      assert.ok(await found.isDisabled())
      await sheet.getByText('Başkentte Genişleme araştırması tamamlanmalı.', { exact: true }).waitFor()
      assert.equal((await readSave()).cities.length, 1)
      if (process.env.COLONY_LOCK_SCREENSHOT) await page.screenshot({path: process.env.COLONY_LOCK_SCREENSHOT})
    } else if (deficits) {
      assert.ok(await found.isDisabled())
      await sheet.getByText(/Başkentte \d+ akçe eksik/).waitFor()
      await sheet.getByText(/Başkentte \d+ kereste eksik/).waitFor()
      assert.equal((await readSave()).cities.length, 1)
    } else {
      assert.equal(await found.isEnabled(), true)
      await found.click()
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities.length === 2, SAVE_KEY)
      assert.equal(await page.locator('.island-view').count(), 0, 'new colony must open its city, not the previous island')
      assert.equal((await readSave()).cities[1].islandId, 'zeytin')
      await page.getByRole('button', { name: 'Ada', exact: true }).click()
      await page.getByRole('region', { name: /Zeytin Adası ada görünümü/ }).waitFor()
      await page.getByRole('button', { name: 'Harita', exact: true }).click()
      await page.getByRole('dialog', { name: 'Dünya haritası' }).getByLabel('Ada seç').selectOption('sahil')
      await page.getByRole('button', { name: 'Adayı gör' }).click()
      await page.getByRole('button', { name: 'Sahilhisar şehri' }).click()
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).activeCityId === 'city-1', SAVE_KEY)
      assert.equal(await page.locator('.island-view').count(), 0)
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px: ${locked ? 'fully funded colony blocked without completed Expansion' : deficits ? 'both shortages visible, founding blocked' : 'first colony opened, capital reachable directly from island'}`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    await check(browser, 360, true)
    await check(browser, 390, false)
    await check(browser, 430, false)
    await check(browser, 390, false, true)
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
