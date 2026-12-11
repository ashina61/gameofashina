// Resume a real saved game: the return card and city news must reflect the engine's local cap.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { capacity, initialGame, rates } = require('../lib/game/engine.ts')
const { enterGame, qaOrigin, seedSave, skipGuide } = require('./lib/qa.cjs')

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    const hour = 3600_000
    const scenarios = [
      { width: 390, elapsed: 20 * 60_000, ambar: 1, mode: 'stock-only', heading: '20 dakika yoktun', caps: [], journal: /20 dakika boyunca üretim hesaplandı/ },
      { width: 430, elapsed: 26 * hour, ambar: 16, mode: 'time-only', heading: '1 gün 2 saat yoktun', caps: ['Sahilhisar (24 saat)'], journal: /ilk 24 saat.*Ambar sınırı: 24 saat/ },
      { width: 360, elapsed: 8.5 * hour, ambar: 1, heading: '8 saat 30 dakika yoktun', caps: [], journal: /8 saat 30 dakika boyunca üretim hesaplandı/ },
      { width: 390, elapsed: 9.5 * hour, ambar: 1, upgrade: true, heading: '9 saat 30 dakika yoktun', caps: ['Sahilhisar (9 saat)'], journal: /ilk 9 saat.*Ambar sınırı: 9 saat/ },
      { width: 430, elapsed: 26 * hour, ambar: 16, heading: '1 gün 2 saat yoktun', caps: ['Sahilhisar (24 saat)', 'Kristalhisar (12 saat)'], journal: /ilk 24 saat.*Ambar sınırı: 24 saat/ },
    ]
    for (const scenario of scenarios) {
      const now = Date.now()
      const start = now - scenario.elapsed
      const seed = initialEmpire(start)
      seed.cities[0].game.buildings.ambar = scenario.ambar
      if (scenario.upgrade) seed.cities[0].game.queue = [{ kind: 'build', id: 'ambar', start, end: start + hour }]
      if (scenario.mode) {
        const game = seed.cities[0].game
        game.workers.kereste = 0
        game.resources.wood = 0
        if (scenario.mode === 'stock-only') game.resources.gold = capacity(game) - rates(game).gold * 20
        else { game.resources.gold = 0; game.buildings.divan = 16 }
      } else {
        const colony = initialGame(start)
        colony.buildings.ambar = 4
        seed.cities.push({ id: 'city-2', islandId: 'akcam', name: 'Kristalhisar', game: colony })
        seed.nextId = 3
      }

      const context = await browser.newContext({ viewport: { width: scenario.width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
      try {
        await skipGuide(context)
        await seedSave(context, seed)
        await context.addInitScript(time => { Date.now = () => time }, now)
        const page = await context.newPage(), errors = []
        page.on('pageerror', error => errors.push(error.message))
        await page.goto(qaOrigin('OFFLINE_PRODUCTION_QA_URL'), { waitUntil: 'domcontentloaded' })
        await enterGame(page)
        const card = page.getByRole('dialog', { name: scenario.heading })
        await card.waitFor({ timeout: 8_000 }).catch(async error => { console.error((await page.locator('body').innerText()).slice(-1400), errors); throw error })
        const notice = card.getByText(/Çevrimdışı üretim sınırına ulaşan şehirler/)
        assert.equal(await notice.count(), scenario.caps.length ? 1 : 0, 'return card uses actual capped cities')
        if (scenario.caps.length) assert.ok((await notice.innerText()).includes(scenario.caps.join(', ')))
        const stock = card.locator('.away-full').filter({ hasText: 'Dönüşte dolu stoklar' })
        assert.equal(await stock.count(), scenario.mode === 'time-only' ? 0 : 1)
        assert.equal(await card.getByText(/boşa gitti|ambarlar doldu/).count(), 0)
        if (scenario.mode === 'stock-only') {
          assert.match(await stock.innerText(), /Sahilhisar \(Akçe\)/)
          await fs.mkdir('visual-review/offline-production', { recursive: true })
          await page.screenshot({ path: 'visual-review/offline-production/storage-only-390.png' })
        }
        if (scenario.upgrade) {
          assert.equal(await card.getByText('Ambar 2. seviye (Sahilhisar)', { exact: true }).count(), 1)
          assert.ok(!(await notice.innerText()).includes('Kristalhisar'))
        }
        await card.getByRole('button', { name: 'Şehre dön' }).click()
        await page.getByRole('button', { name: /Şehir danışmanı \(Vezir\)/ }).click()
        await page.getByRole('tab', { name: 'Haberler', exact: true }).click()
        const log = page.getByText(/^Hoş geldin! Yokluğund/)
        await log.waitFor({ timeout: 10_000 })
        assert.match(await log.innerText(), scenario.journal)
        assert.equal(await page.getByText(/en fazla 8 saati/).count(), 0)
        assert.deepEqual(errors, [])
        console.log(`${scenario.width}px: ${scenario.heading}, ${scenario.caps.join(', ') || 'sınıra ulaşan şehir yok'}; Vezir günlüğü doğrulandı`)
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
