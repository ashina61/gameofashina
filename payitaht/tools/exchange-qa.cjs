const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const { skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')

const now = Date.UTC(2026, 11, 5, 12)
const seed = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '-e', `
const { initialEmpire, parseEmpire } = require('./lib/game/empire.ts')
const { capacity, freePlotsFor, OBJECTIVES } = require('./lib/game/engine.ts')
const e = initialEmpire(${now}), g = e.cities[0].game
g.buildings.kara_pazar = 1
g.placement.kara_pazar = freePlotsFor(g, 'kara_pazar')[0]
g.resources.wood = 1000
g.luxury.kristal = capacity(g) - 10
g.claimed = OBJECTIVES.map(o => o.id)
console.log(JSON.stringify(parseEmpire(JSON.stringify(e))))
`]).toString())

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox'] })
  try {
    for (const width of [360, 390, 430]) {
      const context = await browser.newContext({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
      try {
        await skipGuide(context)
        await seedSave(context, seed)
        await context.addInitScript(t => { Date.now = () => t; localStorage.setItem('payitaht-qa', '1') }, now)
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', e => errors.push(e.message))
        await page.goto(qaOrigin())
        await page.getByRole('button', { name: 'Devam et', exact: true }).tap()
        await page.waitForFunction(() => window.__payitahtQa)
        await page.evaluate(() => window.__payitahtQa.building('kara_pazar'))
        const max = page.getByRole('button', { name: 'Maks.', exact: true })
        const submit = page.getByRole('button', { name: 'Takas et', exact: true })
        const amount = page.getByRole('spinbutton', { name: 'Verilecek miktar' })
        assert(!(await submit.isEnabled()), width + ': 400 should not fit')
        await max.tap()
        assert.equal(await amount.inputValue(), '31', width + ': lowest payment for all 10 crystals')
        assert(await submit.isEnabled(), width + ': max should be a valid trade')
        await submit.tap()
        await page.waitForFunction(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities[0].game.resources.wood === 969)
        const game = await page.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities[0].game)
        assert.equal(game.luxury.kristal, seed.cities[0].game.luxury.kristal + 10)
        assert(!(await max.isEnabled()), width + ': no capacity after trade')
        assert(!(await submit.isEnabled()), width + ': no second trade')
        await page.getByText('Alacağın mal için ambarda yer yok.', { exact: true }).waitFor()
        assert.deepEqual(errors, [])
        console.log(width + 'px: 31 wood → 10 crystal; full warehouse blocks next trade')
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
