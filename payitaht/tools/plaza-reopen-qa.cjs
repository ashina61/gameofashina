// Real map, two cuts of the same save. Do not seed on the second page.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { PARCEL_PLOTS } = require('../lib/game/city-map/parcel-city.ts')
const { SAVE_KEY, skipGuide, seedSave, qaOrigin, enterGame, tapCityWorldPoint } = require('./lib/qa.cjs')
const provenance = require('../docs/native-terrain-provenance.json')
const out = process.env.PLAZA_QA_OUT ?? 'visual-review/plaza-reopen'
const terrain = '/images/game/terrain/painted-town-v2/'
const approved = Object.fromEntries(provenance.assets.map(asset => [asset.file.split('/').at(-1), asset.sha256]))
if (process.env.PLAZA_QA_EXPECT_TILE) approved['1-1.webp'] = process.env.PLAZA_QA_EXPECT_TILE
assert.equal(Object.keys(approved).length, 9)

async function setLandscapeCamera(page, detail) {
  const rev = await page.evaluate(params => {
    const r = Number(document.documentElement.dataset.cityReady)
    document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: params }))
    return r
  }, detail)
  await page.waitForFunction(({ rev, z }) => Number(document.documentElement.dataset.cityReady) > rev &&
    Math.abs(JSON.parse(document.documentElement.dataset.parcelCamera).zoom - z) < .001, { rev, z: detail.zoom })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

function saveIdentity(page) {
  return page.evaluate(key => {
    const e = JSON.parse(localStorage.getItem(key))
    return {
      current: e.activeCityId,
      cities: e.cities.map(({ id, name, game }) => ({ id, name, divan: game.buildings.divan, medrese: game.buildings.medrese, plot: game.placement.medrese })),
    }
  }, SAVE_KEY)
}

async function openSavedCity(context, errors, fixture) {
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  const hashes = new Map(), imageRequests = new Set()
  page.on('response', response => {
    const path = new URL(response.url()).pathname
    if (path.includes('/images/game/')) imageRequests.add(path)
    if (response.ok() && path.includes(terrain)) {
      hashes.set(path.split('/').at(-1), response.body().then(bytes => createHash('sha256').update(bytes).digest('hex')))
    }
  })
  if (fixture) await seedSave(page, fixture)
  await page.goto(qaOrigin('PLAZA_QA_URL'), { waitUntil: 'domcontentloaded' })
  await enterGame(page)
  await page.waitForFunction(() => !!document.documentElement.dataset.parcelCamera)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const loaded = Object.fromEntries(await Promise.all([...hashes].map(async ([file, digest]) => [file, await digest])))
  assert.deepEqual(loaded, approved, 'all nine expected terrain bytes loaded by the actual city')
  assert.ok(![...imageRequests].some(path => /\/(stone-bench|terracotta-pots|lavender)-sm\.webp$/.test(path)), 'old prop overlay not loaded')
  return page
}

async function scenario(browser, width, height, wide = false) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const errors = []
  try {
    await skipGuide(context)
    await context.addInitScript(() => {
      localStorage.setItem('payitaht-qa', '1')
      if (location.protocol.startsWith('http')) Date.now = () => 1796778000000
    })
    const e = initialEmpire(1796778000000)
    e.cities[0].name = 'Sarnıçhisar'
    const g = e.cities[0].game
    g.buildings.divan = 10; g.claimed = OBJECTIVES.map(o => o.id); g.buildings.medrese = 5; g.placement.medrese = 3
    const first = await openSavedCity(context, errors, e)
    const before = await saveIdentity(first)
    assert.deepEqual(before.cities.map(c => [c.name, c.divan, c.medrese, c.plot]), [['Sarnıçhisar', 10, 5, 3]])
    const view = wide ? { x: 1820, y: 960, zoom: .44 } : { x: 2188, y: 828, zoom: 1.2 }
    const frame = async (page, phase) => {
      await setLandscapeCamera(page, view)
      await page.screenshot({ path: out + '/' + (wide ? 'city-' : 'bridge-') + width + '-' + phase + '.png' })
    }
    await frame(first, 'open')
    await first.close()
    const again = await openSavedCity(context, errors) // No seed in the new tab.
    assert.deepEqual(await saveIdentity(again), before)
    await frame(again, 'reopened')
    if (!wide) {
      const plot = PARCEL_PLOTS[3]
      await setLandscapeCamera(again, { ...plot.center, zoom: 1.2 })
      await tapCityWorldPoint(again, plot.center)
      await again.locator('.building-inspector[data-building="medrese"]').waitFor()
      const roads = await again.evaluate(() => JSON.parse(document.documentElement.dataset.entranceReview ?? '[]'))
      assert.ok(roads.some(road => road.id === 'medrese' && road.plot === 3))
    }
    assert.deepEqual(errors, [])
    console.log(width + '×' + height + ': all nine terrain hashes and reopened save match; ' + (wide ? 'wide city frame' : 'north bridge frame and Medrese tap'))
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir(out, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    for (const width of [360, 390, 430]) await scenario(browser, width, 844)
    await scenario(browser, 900, 550, true)
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
