/* Two cities, one shared technology. Only the initial save is injected. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { foundColony, initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, RESEARCH, freePlotsFor } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18)
const research = 'tools'
const { name: studyName, cost } = RESEARCH[research]
const source = initialEmpire(now)
const capitalId = source.activeCityId
const capital = source.cities[0].game
capital.buildings.divan = 4
for (const [id, level] of [['saray', 2], ['liman', 2]]) {
  capital.buildings[id] = level
  capital.placement[id] = freePlotsFor(capital, id)[0]
}
capital.army.nakliye = 5
capital.resources.gold = 8000
capital.resources.wood = 8000
capital.research.push('pusula', 'genisleme')
const found = foundColony(source, 'zeytin', now)
assert.equal(found.error, undefined)
const fixture = found.empire
const colony = fixture.cities.find(city => city.id !== capitalId)
fixture.activeCityId = capitalId
for (const { game } of fixture.cities) {
  game.buildings.medrese = 1
  game.placement.medrese = freePlotsFor(game, 'medrese')[0]
  game.workers.medrese = 0
  game.resources.knowledge = 100
  game.claimed = OBJECTIVES.map(goal => goal.id)
}

const store = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const game = (state, id) => state.cities.find(city => city.id === id).game
const button = page => page.getByRole('button', { name: /^Araştırma danışmanı/ })
const card = page => page.getByRole('article', { name: studyName + ' araştırması' })

async function openGame(context, at, errors, first = false) {
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
  })
  if (first) await seedSave(page, fixture)
  await page.addInitScript(time => { Date.now = () => time }, at)
  await page.goto(qaOrigin('RESEARCH_REOPEN_QA_URL'))
  await enterGame(page)
  await button(page).waitFor()
  return page
}

async function closeGame(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 12000 }), page.close({ runBeforeUnload: true })])
}

async function selectCity(page, city) {
  await page.getByRole('button', { name: /^Şehir: .*Şehir seç$/ }).tap()
  await page.getByRole('menuitemradio', { name: new RegExp('^' + city.name) }).tap()
  await page.waitForFunction(([key, id]) => JSON.parse(localStorage.getItem(key)).activeCityId === id, [SAVE_KEY, city.id])
}

async function showResearch(page, completed = false) {
  await button(page).tap()
  if (completed) {
    const branch = page.locator('.rs-scroll:not([inert])')
    await branch.locator('summary').filter({ hasText: 'Sonraki teknolojiler ve keşfedilenler' }).tap()
    await branch.getByRole('button', { name: new RegExp(studyName) }).tap()
  }
  await card(page).waitFor()
}

async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  const errors = []
  const verifyActive = state => {
    assert.equal(game(state, capitalId).resources.knowledge, 100 - cost)
    assert.equal(game(state, colony.id).resources.knowledge, 100)
    assert.equal(game(state, colony.id).study, null)
    assert.ok(state.cities.every(city => !city.game.research.includes(research)))
  }
  const verifyCompleted = state => {
    for (const city of state.cities) {
      const { game: g } = city
      const home = city.id === capitalId
      assert.equal(g.study, null)
      assert.equal(g.research.filter(id => id === research).length, 1)
      assert.equal(g.resources.knowledge, home ? 100 - cost : 100)
      assert.equal(g.stats.researched, home ? 1 : 0)
      assert.equal(g.log.filter(entry => entry.text === studyName + ' araştırması tamamlandı.').length, home ? 1 : 0)
    }
  }
  try {
    await skipGuide(context)
    let page = await openGame(context, now, errors, true)
    await showResearch(page)
    await card(page).getByRole('button', { name: 'Araştır', exact: true }).tap()
    await card(page).getByRole('button', { name: 'Sürüyor', exact: true }).waitFor()
    const initial = await store(page)
    const study = game(initial, capitalId).study
    assert.equal(study.id, research)
    verifyActive(initial)
    await closeGame(page)

    page = await openGame(context, study.start + 1000, errors)
    const resumed = await store(page)
    verifyActive(resumed)
    assert.deepEqual(game(resumed, capitalId).study, study)
    await selectCity(page, colony)
    await showResearch(page)
    assert.match(await card(page).innerText(), /Bu araştırma başka bir şehrinde sürüyor/)
    assert.ok(await card(page).getByRole('button', { name: 'Araştır', exact: true }).isDisabled())
    await page.screenshot({ path: 'visual-review/research-reopen/blocked-' + width + '.png' })
    await closeGame(page)

    for (const elapsed of [1000, 5000]) {
      page = await openGame(context, study.end + elapsed, errors)
      const settled = await store(page)
      assert.equal(settled.activeCityId, colony.id)
      verifyCompleted(settled)
      await showResearch(page, true)
      await card(page).getByText('Keşfedildi', { exact: true }).waitFor()
      if (elapsed === 5000) await page.screenshot({ path: 'visual-review/research-reopen/complete-' + width + '.png' })
      await closeGame(page)
    }
    assert.deepEqual(errors, [])
    return { width, costOnce: cost, unlockedBothCities: true, duplicateBlocked: true, completionLoggedOnce: true }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/research-reopen', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/research-reopen/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
