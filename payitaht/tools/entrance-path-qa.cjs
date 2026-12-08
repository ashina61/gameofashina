/* Real phone-width inspection of the surveyed brownfield-to-street connections. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, initialGame } = require('../lib/game/engine.ts')
const { SAVE_KEY, qaOrigin, seedSave, skipGuide, enterGame, tapCityWorldPoint } = require('./lib/qa.cjs')
const { PARCEL_PLOTS } = require('../lib/game/city-map/parcel-city.ts')

const out = process.env.ENTRANCE_QA_OUT || 'visual-review/entrance-path'
const cases = [[360, 1, false], [390, 5, true], [430, 10, false], [360, 15, true], [430, 20, false]]
const spots = [['konut', 2], ['medrese', 3], ['kereste', 4], ['carsi', 5], ['ambar', 8], ['hamam', 9], ['kisla', 11]]
const baseline = process.env.ENTRANCE_QA_BASELINE === '1'

async function check(browser, width, level, flip, placements = spots, prefix = '') {
  const now = Date.now(), e = initialEmpire(now)
  const crystal = placements.some(([id]) => id === 'camci')
  const sulfur = placements.some(([id]) => id === 'simyahane')
  const coffee = placements.some(([id]) => id === 'bagci')
  const governor = placements.some(([id]) => id === 'valilik')
  assert.ok([crystal,sulfur,coffee].filter(Boolean).length<=1, 'each workshop fixture uses the producing city')
  if (crystal || sulfur || coffee || governor) {
    assert.ok(!placements.some(([id]) => id === 'saray'), 'Saray belongs in the capital')
    const colony = initialGame(now)
    const district = crystal ? ['akcam','Kristalhisar','kristal'] :
      sulfur ? ['kizil','Kızılhisar','kukurt'] : ['zeytin','Zeytinhisar','kahve']
    colony.mine.specialty = district[2]
    e.cities.push({ id: 'city-2', islandId: district[0], name: district[1], game: colony })
    e.nextId = 3
    e.activeCityId = 'city-2'
  }
  const g = e.cities.find(city => city.id === e.activeCityId).game
  g.buildings.divan = 10
  g.claimed = OBJECTIVES.map(o => o.id)
  // Keep non-fixture starter buildings on distinct free parcels, even in dense layouts.
  const used = new Set(placements.map(([, plot]) => plot))
  const fixtureIds = new Set(placements.map(([id]) => id))
  for (const [id, plot] of Object.entries(g.placement)) {
    if (fixtureIds.has(id) || plot == null || !used.has(plot)) continue
    const free = PARCEL_PLOTS.find(p => p.index > 0 && p.index <= 24 && !used.has(p.index) && !Object.values(g.placement).includes(p.index))
    assert.ok(free, 'qa fixture has free land')
    g.placement[id] = free.index
    used.add(free.index)
  }
  for (const [id, plot] of placements) { g.buildings[id] = level; g.placement[id] = plot }
  if (flip) g.flips = placements.map(([id]) => id)
  const context = await browser.newContext({
    viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  try {
    await skipGuide(context)
    await seedSave(context, e)
    await context.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    const page = await context.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(qaOrigin('ENTRANCE_QA_URL'), { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.waitForFunction(ids => {
      const d = document.documentElement.dataset, found = JSON.parse(d.parcelReview ?? '[]')
      return !!d.parcelCamera && ids.every(([id, index]) => found.some(p => p.id === id && p.index === index))
    }, placements)
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    await page.getByRole('button', { name: 'Bina etiketlerini gizle', exact: true }).tap()
    await page.getByRole('button', { name: 'Harita araçları', exact: true }).tap()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    for (const [id, plot] of placements) {
      const center = PARCEL_PLOTS[plot].center
      const rev = await page.evaluate(({ x, y }) => {
        const rev = Number(document.documentElement.dataset.cityReady)
        document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: { x, y: y + 32, zoom: 1.20 } }))
        return rev
      }, center)
      await page.waitForFunction(rev => {
        const d = document.documentElement.dataset
        return Number(d.cityReady) > rev && Math.abs(JSON.parse(d.parcelCamera ?? '{}').zoom - 1.20) < .001
      }, rev)
      if (!baseline) {
        const paths = await page.evaluate(() => JSON.parse(document.documentElement.dataset.entranceReview ?? '[]'))
        const path = paths.find(p => p.plot === plot)
        assert.ok(path && path.points.length >= 2, `No entrance path for ${id}`)
        assert.equal(path.id, id)
        assert.equal(path.flip, flip)
      }
      await page.screenshot({ path: `${out}/${prefix}${width}-L${level}-${id}.png` })
      await tapCityWorldPoint(page, center)
      await page.locator(`.building-inspector[data-building="${id}"]`).waitFor({ timeout: 12_000 })
      await page.getByRole('button', { name: 'Binayı kapat', exact: true }).tap()
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px L${level} ${flip ? 'mirrored' : 'normal'}: all surveyed door approaches and building taps`)
  } finally { await context.close() }
}
async function checkConstruction(browser, id, plot) {
  const now = Date.now(), e = initialEmpire(now), g = e.cities[0].game
  g.buildings.divan = 10
  if (plot === 2 && id === 'carsi') g.placement.konut = 5
  if (plot === 6) g.placement.tas = 10
  g.buildings[id] = 0; g.placement[id] = plot
  g.claimed = OBJECTIVES.map(o => o.id)
  const end = now + 90_000
  g.queue = [{ id, kind: 'build', start: now - 3_000, end }]
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  try {
    await skipGuide(context)
    await seedSave(context, e)
    await context.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    const page = await context.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.clock.setFixedTime(now)
    await page.goto(qaOrigin('ENTRANCE_QA_URL'), { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.waitForFunction(() => !!document.documentElement.dataset.parcelCamera)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const {x,y} = PARCEL_PLOTS[plot].center
    await page.evaluate(detail => document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail })), { x, y: y + 32, zoom: 1.2 })
    await page.waitForFunction(() => Math.abs(JSON.parse(document.documentElement.dataset.parcelCamera).zoom - 1.2) < .001)
    function hasPaintedApproach() {
      return page.evaluate(id => JSON.parse(document.documentElement.dataset.entranceReview ?? '[]').some(p => p.id === id), id)
    }
    assert.equal(await hasPaintedApproach(), false, 'no road before construction finishes')
    await page.screenshot({ path: `${out}/${id}-building.png` })
    await page.clock.setFixedTime(end + 2_000)
    await page.waitForFunction(({key,id}) => JSON.parse(localStorage.getItem(key)).cities[0].game.buildings[id] === 1, {key:SAVE_KEY,id})
    await page.waitForFunction(id => JSON.parse(document.documentElement.dataset.entranceReview ?? '[]').some(p => p.id === id), id)
    await page.screenshot({ path: `${out}/${id}-complete.png` })
    assert.deepEqual(errors, [])
    console.log(`${id} approach only appears after the actual construction queue finishes`)
  } finally { await context.close() }
}
async function main() {
  await fs.mkdir(out, { recursive: true })
  const b = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    async function checkLastLandLayouts() {
      const cities = [
        [['tekke',6],['mabet',2],['karagoz',9],['barutane',12],['tophane',14],['siginak',17],['saray',11]],
        [['tekke',5],['mabet',14],['karagoz',21],['barutane',9],['tophane',18],['siginak',22],['saray',12]],
        [['tekke',7],['mabet',9],['karagoz',12],['barutane',20],['tophane',22],['siginak',14],['saray',17]],
        [['tekke',10],['mabet',1],['karagoz',18],['barutane',17],['tophane',6],['siginak',12],['saray',22]],
        [['tekke',1],['mabet',12],['karagoz',20],['barutane',11],['tophane',21],['siginak',6],['saray',9]],
      ]
      const colonies = [
        [['bagci',6],['valilik',9]], [['bagci',12],['valilik',14]], [['bagci',11],['valilik',17]],
        [['bagci',22],['valilik',18]], [['bagci',14],['valilik',22]],
      ]
      for (const [i, [w,l,flip]] of cases.entries()) {
        await check(b, w, l, flip, cities[i], `last-capital-${i}-`)
        await check(b, w, l, flip, colonies[i], `last-colony-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'tekke', 6)
    }
    if (process.env.ENTRANCE_QA_LAST_LAND_ONLY === '1') {
      await checkLastLandLayouts()
      return
    }
    async function checkCommerceLayouts() {
      const layouts = [
        [['ticaret_merkezi', 6], ['depo', 2], ['harita_arsivi', 9]],
        [['ticaret_merkezi', 11], ['depo', 12], ['harita_arsivi', 14]],
        [['ticaret_merkezi', 20], ['depo', 7], ['harita_arsivi', 21]],
        [['ticaret_merkezi', 17], ['depo', 10], ['harita_arsivi', 18]],
        [['ticaret_merkezi', 22], ['depo', 21], ['harita_arsivi', 5]],
      ]
      for (const [i, [w, l, flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i], `commerce-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'depo', 12)
    }
    if (process.env.ENTRANCE_QA_COMMERCE_ONLY === '1') {
      await checkCommerceLayouts()
      return
    }
    async function checkArtisanLayouts() {
      const layouts = [
        [['ormanci', 6], ['gozlukcu', 2], ['mimar', 9]],
        [['ormanci', 11], ['gozlukcu', 12], ['mimar', 14]],
        [['ormanci', 20], ['gozlukcu', 7], ['mimar', 21]],
        [['ormanci', 17], ['gozlukcu', 10], ['mimar', 18]],
        [['ormanci', 22], ['gozlukcu', 21], ['mimar', 5]],
      ]
      for (const [i, [w, l, flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i], `artisan-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'ormanci', 6)
    }
    if (process.env.ENTRANCE_QA_ARTISAN_ONLY === '1') {
      await checkArtisanLayouts()
      return
    }
    async function checkProductionLayouts() {
      const layouts = [
        [['simyahane', 6], ['mahzen', 2]],
        [['simyahane', 9], ['mahzen', 12]],
        [['simyahane', 21], ['mahzen', 11]],
        [['simyahane', 7], ['mahzen', 17]],
        [['simyahane', 20], ['mahzen', 22]],
      ]
      for (const [i, [w, l, flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i], `production-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'mahzen', 12)
    }
    if (process.env.ENTRANCE_QA_PRODUCTION_ONLY === '1') {
      await checkProductionLayouts()
      return
    }
    async function checkWorkshopLayouts() {
      const layouts = [
        [['camci', 6], ['kara_pazar', 2]],
        [['camci', 9], ['kara_pazar', 12]],
        [['camci', 11], ['kara_pazar', 21]],
        [['camci', 10], ['kara_pazar', 17]],
        [['camci', 22], ['kara_pazar', 14]],
      ]
      for (const [i, [w, l, flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i], `workshop-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'kara_pazar', 12)
    }
    if (process.env.ENTRANCE_QA_WORKSHOP_ONLY === '1') {
      await checkWorkshopLayouts()
      return
    }
    async function checkCreekLayouts() {
      const layouts = [
        [['konut', 10], ['medrese', 21]],
        [['marangoz', 10], ['kisla', 21]],
        [['kisla', 10], ['kereste', 21]],
        [['medrese', 10], ['konut', 21]],
        [['elcilik', 10], ['tasci', 21]],
      ]
      for (const [i, [w, l, flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i], `creek-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'medrese', 21)
    }
    if (process.env.ENTRANCE_QA_CREEK_ONLY === '1') {
      await checkCreekLayouts()
      return
    }
    async function checkWestLayouts() {
      const layouts = [
        [['konut', 6], ['medrese', 12], ['tasci', 14], ['carsi', 17]],
        [['marangoz', 6], ['muze', 12], ['hamam', 14], ['kereste', 17]],
        [['kisla', 6], ['cami', 12], ['elcilik', 14], ['ambar', 17]],
        [['medrese', 6], ['kahvehane', 12], ['cami', 14], ['marangoz', 17]],
        [['elcilik', 6], ['ambar', 12], ['kisla', 14], ['tasci', 17]],
      ]
      for (const [i, [w,l,flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i], `west-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'medrese', 6)
    }
    if (process.env.ENTRANCE_QA_WEST_ONLY === '1') {
      await checkWestLayouts()
      return
    }
    async function checkTradeLayouts() {
      const layouts = [
        [['kahvehane', 1], ['marangoz', 2], ['tasci', 9]],
        [['kahvehane', 9], ['marangoz', 1], ['tasci', 2]],
        [['kahvehane', 2], ['marangoz', 9], ['tasci', 1]],
      ]
      for (const [i, [w,l,flip]] of cases.entries()) {
        await check(b, w, l, flip, layouts[i % layouts.length], `trade-${i}-`)
      }
      if (!baseline) await checkConstruction(b, 'marangoz', 1)
    }
    if (process.env.ENTRANCE_QA_TRADE_ONLY === '1') {
      await checkTradeLayouts()
      return
    }
    const civicLayouts = [
      [['cami', 2], ['muze', 9], ['elcilik', 11]],
      [['cami', 9], ['muze', 11], ['elcilik', 2]],
      [['cami', 11], ['muze', 2], ['elcilik', 9]],
    ]
    if (process.env.ENTRANCE_QA_CIVIC_ONLY !== '1') {
      const newLayouts = [
        [['konut', 7], ['medrese', 18], ['kisla', 20]],
        [['konut', 18], ['medrese', 20], ['kisla', 22]],
        [['konut', 20], ['medrese', 22], ['kisla', 7]],
        [['konut', 22], ['medrese', 7], ['kisla', 18]],
      ]
      // Each layout moves all three buildings to another legal land parcel.
      // Test the scattered routes at three widths and both sprite facings.
      if (process.env.ENTRANCE_QA_SHARED_ONLY !== '1') {
        for (const [w, l, flip] of cases) await check(b, w, l, flip)
      }
      for (const [i, layout] of newLayouts.entries()) {
        const [w, l, flip] = cases[i]
        await check(b, w, l, flip, layout, `shared-${i}-`)
      }
      await check(b, 430, 20, true, newLayouts[0], 'shared-0-')
    }
    if (process.env.ENTRANCE_QA_SHARED_ONLY !== '1') {
      for (const [i, [w,l,flip]] of cases.entries()) {
        await check(b, w, l, flip, civicLayouts[i % civicLayouts.length], `civic-${i}-`)
      }
    }
    if (!baseline && process.env.ENTRANCE_QA_CIVIC_ONLY === '1') await checkConstruction(b, 'muze', 11)
    if (process.env.ENTRANCE_QA_SHARED_ONLY === '1' || process.env.ENTRANCE_QA_CIVIC_ONLY === '1') return
    await checkTradeLayouts()
    await checkWestLayouts()
    await checkCreekLayouts()
    await checkWorkshopLayouts()
    await checkProductionLayouts()
    await checkArtisanLayouts()
    await checkCommerceLayouts()
    await checkLastLandLayouts()
    if (!baseline) {
      const swapped = [['konut', 5], ['carsi', 2]]
      for (const [w,l,flip] of cases) await check(b, w, l, flip, swapped, 'alternate-')
    }
    if (!baseline) for (const [id, plot] of [['medrese', 3], ['ambar', 8], ['carsi', 2], ['konut', 18], ['muze', 11]]) await checkConstruction(b, id, plot)
  }
  finally { await b.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
