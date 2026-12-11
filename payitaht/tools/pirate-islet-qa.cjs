/* Exercise the real city and the persisted save, not just the placement rules. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { cityBuildingImage, parcelPlot } = require('../lib/game/city-map/parcel-city.ts')
const { BUILDING_VISUAL_MILESTONES } = require('../lib/game/city-map/building-visual-milestones.ts')
const { SAVE_KEY, qaOrigin, skipGuide, enterGame, tapCityWorldPoint } = require('./lib/qa.cjs')

const now = Date.UTC(2026, 11, 3, 10)
const center = parcelPlot(28).center
const widths = [360, 390, 430]
const out = process.env.PIRATE_QA_OUT
const inspector = page => page.locator('.building-inspector[data-building="korsan_kalesi"]')

function fixture() {
  const e = initialEmpire(now), g = e.cities[0].game
  g.buildings.divan = 10
  g.buildings.ambar = 8
  g.buildings.tersane = 2; g.placement.tersane = 26
  g.resources = { gold: 8000, wood: 8000, knowledge: 800 }
  g.claimed = OBJECTIVES.map(objective => objective.id)
  return [e, g]
}

async function openCity(page, reload = false) {
  if (reload) await page.reload({ waitUntil: 'domcontentloaded' })
  else await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded' })
  await enterGame(page)
  await page.waitForFunction(() => Boolean(document.documentElement.dataset.parcelCamera))
}

// The camera fixture acknowledges its rendered state on POST_RENDER.
async function focusCamera(page, point) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const detail = { ...point, zoom: 1.25 }
  const revision = await page.evaluate(detail => {
    const before = Number(document.documentElement.dataset.cityReady)
    document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail }))
    return before
  }, detail)
  await page.waitForFunction(({ revision, zoom }) => {
    const data = document.documentElement.dataset
    return Number(data.cityReady) > revision && Math.abs(JSON.parse(data.parcelCamera ?? '{}').zoom - zoom) < 0.001
  }, { revision, zoom: detail.zoom })
}

async function waitForCastle(page, level) {
  // Do not mistake the older construction-site frame for the finished building.
  await page.waitForFunction(expected => JSON.parse(document.documentElement.dataset.parcelReview ?? '[]')
    .some(p => p.id === 'korsan_kalesi' && p.index === 28 && p.level === expected), level)
}

async function tapCastle(page, scenario) {
  try {
    await tapCityWorldPoint(page, center)
    await inspector(page).waitFor({ timeout: 10_000 })
  } catch (error) {
    if (out) await page.screenshot({ path: `${out}/failure-${scenario}.png` })
    console.error('Castle touch failed:', scenario, await page.evaluate(() => ({
      camera: document.documentElement.dataset.parcelCamera,
      visibleDialogs: [...document.querySelectorAll('[role=dialog]')].map(el => el.getAttribute('aria-label')),
    })))
    throw error
  }
}

async function save(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game, SAVE_KEY)
}

async function withCity(browser, width, e, checks) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true,
    hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  try {
    await skipGuide(context)
    // Seed only on the first visit. Reload must use what the live game wrote.
    await context.addInitScript(([key, raw]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw)
      localStorage.setItem('payitaht-qa', '1')
    }, [SAVE_KEY, JSON.stringify(e)])
    const page = await context.newPage(), errors = [], loads = new Set()
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      const path = new URL(response.url()).pathname
      if (response.ok()) loads.add(path)
      else if (response.status() >= 400 && path.includes('/images/game/')) errors.push(path)
    })
    await page.clock.setFixedTime(now)
    await openCity(page)
    await checks(page, loads)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function checkStage(browser, width, level, startingSlot) {
  const [e, g] = fixture()
  g.buildings.korsan_kalesi = level
  g.placement.korsan_kalesi = startingSlot
  const art = cityBuildingImage('korsan_kalesi', level, undefined, 'sm')
  await withCity(browser, width, e, async (page, loads) => {
    await waitForCastle(page, level)
    assert.ok([...loads].some(p => p.endsWith(art)), `City did not load ${art}`)
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    await page.getByRole('button', { name: 'Bina etiketlerini gizle', exact: true }).tap()
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    await focusCamera(page, center)
    if (out) await page.screenshot({ path: `${out}/island-${width}-L${level}.png` })
    await tapCastle(page, `initial-${width}-L${level}`)
    const migrated = await save(page)
    assert.equal(migrated.placement.korsan_kalesi, 28)
    assert.equal(migrated.buildings.korsan_kalesi, level)
    assert.equal(migrated.placement.tersane, 26)
    assert.deepEqual(migrated.resources, g.resources)
    if (startingSlot !== 28) {
      await openCity(page, true)
      await waitForCastle(page, level)
      await focusCamera(page, center)
      await tapCastle(page, `reopen-${width}-L${level}`)
      const reopened = await save(page)
      assert.deepEqual(reopened.placement, migrated.placement)
      assert.deepEqual(reopened.resources, migrated.resources)
      assert.equal(reopened.buildings.korsan_kalesi, level)
    }
  })
  console.log(`${width}px L${level}: slot ${startingSlot} → 28, stage image and castle tap verified`)
}

async function checkBuild(browser, legacySlot) {
  const [e, g] = fixture(), width = legacySlot ? 390 : 360
  if (legacySlot) {
    g.placement.korsan_kalesi = legacySlot
    g.queue = [{ id: 'korsan_kalesi', kind: 'build', start: now, end: now + 90_000 }]
  }
  await withCity(browser, width, e, async page => {
    const entry = page.locator('.construction-entry[data-building="korsan_kalesi"]')
    if (!legacySlot) {
      const pier = parcelPlot(27).center
      await focusCamera(page, pier)
      await tapCityWorldPoint(page, pier)
      await page.locator('.construction-register').waitFor()
      assert.equal(await entry.count(), 0, 'Ordinary pier should not list the castle')
      await page.getByRole('dialog', { name: 'Deniz arsası' }).getByRole('button', { name: 'Geri', exact: true }).tap()
      await focusCamera(page, center)
      await tapCityWorldPoint(page, center)
      await entry.locator('summary').tap()
      await entry.getByRole('button', { name: 'Korsan Kalesi inşa et', exact: true }).tap()
      await page.waitForTimeout(100)
    }
    const pending = await save(page)
    assert.equal(pending.placement.korsan_kalesi, 28)
    assert.equal(pending.buildings.korsan_kalesi, 0)
    assert.equal(pending.queue.length, 1)
    assert.equal(pending.queue[0].id, 'korsan_kalesi')
    if (legacySlot) {
      assert.deepEqual(pending.queue, g.queue)
      assert.deepEqual(pending.resources, g.resources)
    }
    await openCity(page, true)
    const reopened = await save(page)
    assert.deepEqual(reopened.queue, pending.queue)
    assert.deepEqual(reopened.resources, pending.resources)
    await page.clock.setFixedTime(pending.queue[0].end + 2000)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities[0].game.buildings.korsan_kalesi === 1, SAVE_KEY)
    const complete = await save(page)
    assert.equal(complete.buildings.korsan_kalesi, 1)
    assert.equal(complete.placement.korsan_kalesi, 28)
    assert.equal(complete.placement.tersane, 26)
    assert.deepEqual(complete.queue, [])
    await waitForCastle(page, 1)
    await focusCamera(page, center)
    await tapCastle(page, legacySlot ? 'legacy-complete' : 'new-complete')
  })
  console.log(legacySlot ? 'Legacy queue migrates to the islet and completes once after reload' : 'Ordinary pier excludes castle; island tap builds and survives reload')
}

async function main() {
  if (out) await fs.mkdir(out, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    await checkBuild(browser, null)
    await checkBuild(browser, 27)
    for (const width of widths) {
      for (const [i, level] of BUILDING_VISUAL_MILESTONES.entries()) {
        const legacy = width === 390 ? [25, 27, 25, 27, 25][i] : 28
        await checkStage(browser, width, level, legacy)
      }
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
