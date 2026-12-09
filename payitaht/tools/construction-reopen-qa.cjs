/* Two distinct upgrades survive tab closure. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { checkCityBoot } = require('./city-boot-qa.cjs')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { constructionCue } = require('../lib/game/construction-cue.ts')
const { BUILDINGS, OBJECTIVES, cost } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18)
const fixture = initialEmpire(now)
const initial = fixture.cities[0].game
initial.workers.kereste = 0
initial.claimed = OBJECTIVES.map(goal => goal.id)
const ids = ['divan', 'konut']
const weights = ids.map(id => cost(initial, id).wood)
assert.ok(weights.every(weight => weight > 0))
const woodAfter = initial.resources.wood - weights[0] - weights[1]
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
  await page.addInitScript(time => {
    Date.now = () => time
    localStorage.setItem('payitaht-qa', '1')
    if (localStorage.getItem('payitaht-hafif') === null) localStorage.setItem('payitaht-hafif', 'kapali')
  }, at)
  await page.goto(qaOrigin('CONSTRUCTION_REOPEN_QA_URL'))
  await enterGame(page)
  await advisor(page).waitFor()
  return page
}

async function badge(page, job, time, hammer = -.34) {
  const cue = job ? constructionCue(job.start, job.end, time) : null
  const expected = job && cue ? [{ start: job.start, end: job.end, ...cue, hammer }] : []
  await page.waitForFunction(expected => {
    const review = document.documentElement.dataset.constructionReview
    if (!review) return false
    const entries = JSON.parse(review)
    return entries.length === expected.length && entries.every((entry, i) =>
      Object.keys(expected[i]).every(k => expected[i][k] === entry[k]))
  }, expected)
}

async function closeGame(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 12000 }), page.close({ runBeforeUnload: true })])
}

async function inspector(page, id) {
  await advisor(page).tap()
  await page.getByRole('button', { name: /^(Bütün yapılar|İnşa emri ver)$/ }).tap()
  await page.getByRole('button', { name: 'Kurulu', exact: true }).tap()
  const entry = page.locator('.construction-entry[data-building="' + id + '"]')
  await entry.locator('summary').tap()
  await entry.getByRole('button', { name: 'Binaya git', exact: true }).tap()
  const panel = page.getByRole('dialog', { name: BUILDINGS[id].name, exact: true })
  await panel.waitFor()
  return panel
}

const completion = id => BUILDINGS[id].name + ' 2. seviyeye ulaştı.'
function verify(state, completed) {
  assert.equal(state.resources.wood, woodAfter)
  assert.equal(state.stats.builds, completed)
  assert.deepEqual(state.queue.map(job => job.id), ids.slice(completed))
  for (const [index, id] of ids.entries()) {
    assert.equal(state.placement[id], initial.placement[id])
    assert.equal(state.buildings[id], index < completed ? 2 : 1)
    assert.equal(state.log.filter(entry => entry.text === completion(id)).length, index < completed ? 1 : 0)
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
    for (const [index, id] of ids.entries()) {
      const panel = await inspector(page, id)
      await panel.getByRole('button', { name: /^Yükselt · Sv. 2/ }).tap()
      await page.waitForFunction(([key, length]) => JSON.parse(localStorage.getItem(key)).cities[0].game.queue.length === length, [SAVE_KEY, index + 1])
      assert.equal((await saved(page)).resources.wood, initial.resources.wood - weights.slice(0, index + 1).reduce((a, b) => a + b, 0))
      const closePanel = panel.getByRole('button', { name: 'Binayı kapat' })
      if (await closePanel.isVisible()) await closePanel.tap()
    }

    const queued = await saved(page)
    verify(queued, 0)
    const [first, second] = queued.queue
    assert.equal(second.start, first.end)
    await closeGame(page)

    page = await openGame(context, first.start + 1000, errors)
    const early = await saved(page)
    verify(early, 0)
    assert.deepEqual(early.queue, queued.queue)
    await badge(page, first, first.start + 1000)
    await closeGame(page)

    if (width === 390) {
      page = await openGame(context, first.start + 330, errors)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await badge(page, first, first.start + 330, .18)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await badge(page, first, first.start + 330)
      await page.screenshot({ path: 'visual-review/construction-reopen/active-390.png' })
      await closeGame(page)

      const midpoint = Math.floor((first.start + first.end) / 2)
      page = await openGame(context, midpoint, errors)
      await badge(page, first, midpoint)
      await page.screenshot({ path: 'visual-review/construction-reopen/middle-390.png' })
      await page.evaluate(() => localStorage.setItem('payitaht-hafif', 'acik'))
      await closeGame(page)

      page = await openGame(context, first.start + 330, errors)
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await badge(page, first, first.start + 330)
      await page.evaluate(() => localStorage.setItem('payitaht-hafif', 'kapali'))
      await closeGame(page)
    }

    page = await openGame(context, first.end + 1000, errors)
    const halfway = await saved(page)
    verify(halfway, 1)
    assert.deepEqual(halfway.queue, [second])
    await badge(page, second, first.end + 1000)
    await advisor(page).tap()
    await page.locator('.vizier-work').getByText(BUILDINGS[second.id].name, { exact: true }).waitFor()
    await page.screenshot({ path: 'visual-review/construction-reopen/second-' + width + '.png' })
    await closeGame(page)

    for (const elapsed of [1000, 5000]) {
      page = await openGame(context, second.end + elapsed, errors)
      const settled = await saved(page)
      verify(settled, 2)
      await badge(page, null, second.end + elapsed)
      const entries = settled.log.filter(entry => ids.some(id => entry.text === completion(id)))
      assert.deepEqual(entries.map(entry => [entry.text, entry.time]), [[completion(second.id), second.end], [completion(first.id), first.end]])
      if (elapsed === 5000) {
        const panel = await inspector(page, second.id)
        await panel.getByRole('button', { name: /^Yükselt · Sv. 3/ }).waitFor()
        await page.screenshot({ path: 'visual-review/construction-reopen/complete-' + width + '.png' })
      }
      await closeGame(page)
    }
    assert.deepEqual(errors, [])
    return { width, builds: ids, keresteChargedOnce: weights, queuePreserved: true, bothCompletedOnce: true, activeBadgeOnly: true, reducedMotion: true }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/construction-reopen', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/construction-reopen/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
  await checkCityBoot()
}
main().catch(error => { console.error(error); process.exitCode = 1 })
