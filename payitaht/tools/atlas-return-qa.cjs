/* Mobile regression: World Map → island preview → restore route and camera.
 * Run against the static export with Playwright installed; see QA_URL.
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')

async function check(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await skipGuide(page)
  const atlas = page.getByRole('dialog', { name: 'Dünya haritası', exact: true })
  const selector = atlas.getByLabel('Ada seç', { exact: true })
  const map = atlas.locator('.world-map-scroll .map-viewport')
  const island = page.getByRole('region', { name: 'Hisar Adası ada görünümü', exact: true })
  const anywhere = page.getByRole('button', { name: 'Harita', exact: true })
  const camera = () => map.evaluate(e => ({ scale: Number(e.dataset.mapScale), left: e.scrollLeft, top: e.scrollTop }))
  try {
    await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await enterGame(page)
    if (width === 390) await page.getByRole('button', { name: 'Ada', exact: true }).click()
    await anywhere.click()
    await atlas.getByRole('button', { name: 'Haritayı yakınlaştır', exact: true }).click()
    await selector.selectOption('hisarada')
    await atlas.locator('.map-viewport[data-map-ready=true]').waitFor()
    const before = await camera()
    assert.ok(before.scale > 1 && before.left > 0 && before.top > 0)
    const edge = await map.evaluate(e => ({ left: e.scrollWidth - e.clientWidth, top: e.scrollHeight - e.clientHeight }))
    assert.ok(Math.abs(before.left - edge.left) <= 1 && Math.abs(before.top - edge.top) <= 1,
      'Hisar must be reachable at the scaled southeast edge before opening the preview')
    await atlas.getByRole('button', { name: 'Adayı gör', exact: true }).click()
    await island.waitFor()
    if (width === 360) await island.getByRole('button', { name: 'Dünya haritasına dön', exact: true }).click()
    else if (width === 390) await page.evaluate(() => history.back())
    else await anywhere.click()
    await selector.waitFor()
    assert.equal(await selector.inputValue(), 'hisarada')
    await atlas.locator('.wm-route-preview').waitFor()
    await atlas.getByRole('button', { name: /Hisar Adası \[/ }).waitFor()
    assert.equal(await atlas.getByRole('button', { name: /Hisar Adası \[/ }).getAttribute('aria-pressed'), 'true')
    await atlas.locator('.map-viewport[data-map-ready=true]').waitFor()
    assert.deepEqual(await camera(), before)
    await atlas.getByRole('button', { name: 'Geri', exact: true }).click()
    if (width === 390) await page.getByRole('region', { name: 'Sahil Adası ada görünümü', exact: true }).waitFor()
    else assert.equal(await page.locator('.island-view').count(), 0)
    await anywhere.click()
    await selector.waitFor()
    assert.equal(await selector.inputValue(), '', 'reopening from outside a preview should start fresh')
    assert.equal((await camera()).scale, 1)
    assert.deepEqual(errors, [])
    console.log(`${width}px: restored island, route, zoom, pan and correct underlying view`)
  } finally { await context.close() }
}
async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await check(browser, width) }
  finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
