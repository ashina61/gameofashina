// Smoke-test the live placement UI without issuing a construction command.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { START_BUTTON, qaOrigin, SAVE_KEY } = require('./lib/qa.cjs')
const fixture = require('./fixtures/late-game.json')

async function check(browser, width, height, id) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true })
  page.setDefaultTimeout(15000)
  await page.addInitScript(({ fixture, id, key }) => {
    for (const city of fixture.cities) city.game.updatedAt = Date.now()
    const game = fixture.cities[0].game
    game.buildings[id] = 0
    game.placement[id] = null
    localStorage.setItem(key, JSON.stringify(fixture))
    localStorage.setItem('payitaht-rehber', 'goruldu')
    localStorage.setItem('payitaht-qa', '1')
  }, { fixture, id, key: SAVE_KEY })
  await page.goto(qaOrigin('SITE_QA_URL'))
  await page.getByRole('button', { name: START_BUTTON }).tap()
  await page.waitForFunction(() => window.__payitahtQa && document.documentElement.dataset.cityReady)
  await page.evaluate(() => window.__payitahtQa.panel('build'))
  const row = page.locator('.construction-entry[data-building="' + id + '"]')
  await row.locator('summary').tap()
  await row.getByRole('button', { name: 'Şehirde arsa seç' }).tap()
  await page.waitForFunction(() => !!document.documentElement.dataset.previewSite)
  const site = () => page.evaluate(() => Number(document.documentElement.dataset.previewSite))
  const first = await site()
  if (id === 'saray') {
    assert.ok(first > 0 && first < 25)
    await page.locator('.next-site').tap()
    await page.waitForFunction(previous => Number(document.documentElement.dataset.previewSite) !== previous, first)
    assert.ok(await site() < 25)
    await page.locator('.next-site').tap()
    await page.waitForFunction(previous => Number(document.documentElement.dataset.previewSite) === previous, first)
  } else assert.ok(first >= 25 && first <= 27)
  const camera = await page.evaluate(() => JSON.parse(document.documentElement.dataset.parcelCamera))
  const top = await page.locator('.ika-top').boundingBox()
  const bottom = await page.locator('.ika-nav').boundingBox()
  // The western quay is near the bottom of the map, so the bounds can clamp the camera.
  const y = id === 'liman' ? 1605 : 700
  const x = id === 'liman' ? 950 : 1008
  const screenX = width/2 + (x-camera.x)*camera.zoom
  const screenY = (top.y+top.height+bottom.y)/2 + (y-camera.y)*camera.zoom
  await page.touchscreen.tap(screenX, screenY)
  const panel = page.locator('.building-inspector[data-site="' + first + '"]')
  await panel.waitFor()
  await panel.getByRole('button', { name: 'Binayı kapat' }).tap()
  await page.locator('.construction-placement .quest-chip-go').tap()
  await page.waitForFunction(() => document.documentElement.dataset.previewSite === '')
  const state = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game, SAVE_KEY)
  assert.equal(state.placement[id], null)
  assert.equal(state.buildings[id], 0)
  assert.ok(!state.queue.some(job => job.id === id))
  console.log(width + 'x' + height, id, first, 'OK')
  await page.close()
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--enable-unsafe-swiftshader'] })
  try {
    await check(browser, 844, 390, 'saray')
    await check(browser, 390, 844, 'liman')
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
