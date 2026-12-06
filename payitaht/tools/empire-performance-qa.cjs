/* Chromium mobile emulation benchmark, not a device, GPU or battery benchmark.
 * Serve a production static export; use QA_URL and optionally QA_CHROMIUM_PATH.
 * This script seeds fresh disposable contexts, never a player's real save.
 */
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const os = require('node:os')
const { chromium } = require('playwright')
const { SAVE_KEY, qaOrigin, skipGuide, enterGame } = require('./lib/qa.cjs')

const islands = ['sahil', 'zeytin', 'akcam', 'kizil', 'akdeniz', 'yalcin', 'baglik', 'atessiz', 'mercan', 'sakiz', 'lodos', 'kartal']
const fixture = JSON.parse(readFileSync(require.resolve('./fixtures/late-game.json'), 'utf8'))
const url = qaOrigin('EMPIRE_PERFORMANCE_QA_URL')
const samples = Number(process.env.PERF_SAMPLES ?? 3)
const sampleMs = 5000
const ms = n => Math.round(n * 100) / 100
const mib = n => ms(n / 1024 / 1024)
assert.ok(Number.isSafeInteger(samples) && samples >= 1 && samples <= 20, 'PERF_SAMPLES must be 1–20')

function makeSave(count) {
  const save = structuredClone(fixture)
  const now = Date.now()
  const model = save.cities[0].game
  save.cities = islands.slice(0, count).map((islandId, i) => ({
    id: `city-${i + 1}`, islandId, name: `Sınama Şehri ${i + 1}`,
    game: { ...structuredClone(model), updatedAt: now - 6 * 3600_000 },
  }))
  save.capitalId = save.activeCityId = 'city-1'
  save.nextId = count + 1
  save.threats = []; save.sieges = []; save.missions = []; save.shipments = []; save.nextThreat = {}
  save.world.start = now
  save.world.wars = []
  return save
}

async function session(browser, cityCount) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    serviceWorkers: 'block',
  })
  try {
    const fixture = makeSave(cityCount)
    await skipGuide(context)
    // Seed once so the reload genuinely reads what the game saved.
    await context.addInitScript(([key, save]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save))
    }, [SAVE_KEY, fixture])
    const page = await context.newPage()
    page.setDefaultTimeout(45000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const cdp = await context.newCDPSession(page)
    await cdp.send('Performance.enable')
    const ready = () => page.waitForFunction(() => Boolean(document.documentElement.dataset.cityReady), null, { timeout: 45000 })
    const snapshot = async () => {
      const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]))
      for (const key of ['TaskDuration', 'JSHeapUsedSize', 'Nodes']) assert.ok(Number.isFinite(metrics[key]), key)
      return metrics
    }
    const load = async () => {
      await page.getByRole('button', { name: /Devam et/i }).waitFor()
      const start = performance.now()
      await enterGame(page)
      await ready()
      const elapsed = ms(performance.now() - start)
      const closeAway = page.locator('.away').getByRole('button', { name: 'Şehre dön', exact: true })
      if (await closeAway.isVisible()) await closeAway.click()
      return elapsed
    }
    const checkSave = async expectedCity => {
      await page.waitForFunction(({ key, count, city }) => {
        const save = JSON.parse(localStorage.getItem(key) || 'null')
        return save?.cities.length === count && save.activeCityId === city
          && save.cities.every(c => Date.now() - c.game.updatedAt < 60_000)
      }, { key: SAVE_KEY, count: cityCount, city: expectedCity })
    }
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    const coldMs = await load()
    await checkSave('city-1')
    const before = await snapshot()
    const frame = await page.evaluate(duration => new Promise(resolve => {
      const from = performance.now(), gaps = []
      let last = null
      const step = time => {
        if (last !== null) gaps.push(time - last)
        last = time
        if (time - from < duration) requestAnimationFrame(step)
        else resolve({ duration: time - from, gaps })
      }
      requestAnimationFrame(step)
    }), sampleMs)
    const after = await snapshot()
    const ordered = frame.gaps.sort((a, b) => a - b)
    const result = {
      cityCount, coldMs,
      steadyRendererTaskMs: ms((after.TaskDuration - before.TaskDuration) * 1000),
      steadyRendererTaskPct: ms((after.TaskDuration - before.TaskDuration) * 100_000 / frame.duration),
      rafP95Ms: ms(ordered[Math.ceil(ordered.length * 0.95) - 1]),
      jsHeapBeforeMiB: mib(before.JSHeapUsedSize), jsHeapAfterMiB: mib(after.JSHeapUsedSize),
      nodesAfter: after.Nodes, switchesMs: [],
    }
    for (let i = cityCount; i > 1; i--) {
      await page.getByRole('button', { name: /Şehir seç/ }).click()
      await page.evaluate(() => { window.__performancePreviousCanvas = document.querySelector('canvas') })
      const start = performance.now()
      await page.getByRole('menuitemradio', { name: new RegExp(`Sınama Şehri ${i}(?!\\d)`) }).click()
      await page.getByRole('button', { name: new RegExp(`^Şehir: Sınama Şehri ${i}\\. Şehir seç`) }).waitFor()
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas')
        return canvas && canvas !== window.__performancePreviousCanvas && Boolean(document.documentElement.dataset.cityReady)
      })
      // Drop the old canvas reference before forced-GC measurement.
      await page.evaluate(() => { delete window.__performancePreviousCanvas })
      await checkSave(`city-${i}`)
      assert.equal(await page.locator('canvas').count(), 1)
      result.switchesMs.push(ms(performance.now() - start))
    }
    await cdp.send('HeapProfiler.collectGarbage')
    const afterSwitch = await snapshot()
    result.jsHeapAfterSwitchesGcMiB = mib(afterSwitch.JSHeapUsedSize)
    await page.reload({ waitUntil: 'domcontentloaded' })
    result.reloadMs = await load()
    await checkSave(cityCount > 1 ? 'city-2' : 'city-1')
    assert.deepEqual(errors, [])
    return result
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.QA_CHROMIUM_PATH,
    args: ['--no-sandbox', '--no-zygote', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    const results = []
    for (let i = 0; i < samples; i++) {
      for (const count of i % 2 === 0 ? [1, 12] : [12, 1]) {
        results.push(await session(browser, count))
        console.error(`sample ${i + 1}/${samples}: ${count} cities passed`)
      }
    }
    console.log(JSON.stringify({
      url, browser: browser.version(), cpu: os.cpus()[0]?.model, platform: process.platform,
      viewport: '390×844, DPR 1', renderer: 'SwiftShader',
      note: 'Task share is main-thread occupancy, not system CPU. JS heap excludes GPU/texture and process RSS.',
      results,
    }, null, 2))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
