/* Browser save-panel coverage, separate from the Android system file picker. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { profileOf } = require('../lib/game/profile.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')

const now = Date.UTC(2026, 10, 27, 18, 10)
const initial = initialEmpire(now)
initial.profile = { ...profileOf(initial), ruler: 'Yedek QA' }
initial.cities[0].name = 'Sarnıçhisar'
initial.cities[0].game.buildings.divan = 3
initial.cities[0].game.claimed = OBJECTIVES.map(goal => goal.id)

const valid = structuredClone(initial)
valid.profile.ruler = 'Geri Yükleme QA'
valid.cities[0].name = 'Pınarhisar'
valid.cities[0].game.buildings.divan = 5
assert.equal(parseEmpire(JSON.stringify(valid)).cities[0].name, 'Pınarhisar')

const identity = page => page.evaluate(key => {
  const data = JSON.parse(localStorage.getItem(key))
  return {
    active: data.activeCityId,
    ruler: data.profile.ruler,
    cities: data.cities.map(({ id, name, islandId, game }) => ({
      id, name, islandId, buildings: game.buildings, placement: game.placement,
    })),
  }
}, SAVE_KEY)

async function enter(context, errors, first = false) {
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  if (first) await seedSave(page, initial)
  await page.addInitScript(at => { Date.now = () => at }, now)
  await page.goto(qaOrigin('BACKUP_REOPEN_QA_URL'))
  await enterGame(page)
  await page.getByRole('button', { name: /^Şehir:/ }).waitFor()
  return page
}

async function restore(page, file, data) {
  await page.getByRole('button', { name: /^Hükümdar profili:/ }).tap()
  await page.getByRole('button', { name: 'Ayarları aç', exact: true }).tap()
  await page.getByRole('tab', { name: 'Kayıt', exact: true }).tap()
  const waiting = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: /^Yedekten geri yükle/ }).tap()
  const chooser = await waiting
  await chooser.setFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
}

async function leave(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 15000 }), page.close({ runBeforeUnload: true })])
}

async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  })
  const errors = []
  try {
    await skipGuide(context)
    let page = await enter(context, errors, true)
    const before = await identity(page)
    assert.equal(before.ruler, 'Yedek QA')
    assert.equal(before.cities[0].name, 'Sarnıçhisar')
    assert.equal(before.cities[0].buildings.divan, 3)
    await restore(page, 'payitaht-ci-bozuk.json', { ...valid, cities: [] })
    await page.getByText('Şehir kayıtları okunamadı.', { exact: true }).waitFor()
    assert.deepEqual(await identity(page), before)
    await page.screenshot({ path: 'visual-review/backup-reopen/rejected-' + width + '.png' })
    await leave(page)

    page = await enter(context, errors)
    assert.deepEqual(await identity(page), before)
    await restore(page, 'payitaht-ci-saglam.json', valid)
    await page.getByText('Kayıt yedeği geri yüklendi.', { exact: true }).waitFor()
    const restored = await identity(page)
    assert.equal(restored.ruler, 'Geri Yükleme QA')
    assert.equal(restored.cities[0].name, 'Pınarhisar')
    assert.equal(restored.cities[0].buildings.divan, 5)
    await leave(page)

    page = await enter(context, errors)
    assert.deepEqual(await identity(page), restored)
    assert.deepEqual(errors, [])
    return { width, rejectedMalformedSave: true, preservedAfterRestart: true, restoredValidSave: true }
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/backup-reopen', { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const result = []
    for (const width of [360, 390, 430]) result.push(await scenario(browser, width))
    await fs.writeFile('visual-review/backup-reopen/report.json', JSON.stringify(result, null, 2) + '\n')
    console.log(JSON.stringify(result))
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
