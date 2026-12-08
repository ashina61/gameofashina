/**
 * Live static-export check. Serve the production export at the Pages base URL.
 * OFFLINE_QA_URL=http://127.0.0.1:4173/gameofashina/ node tools/offline-qa.cjs
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { qaOrigin } = require('./lib/qa.cjs')
const gameUrl = qaOrigin('OFFLINE_QA_URL')

async function main() {
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.QA_CHROME_PATH,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  })
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    const errors = [], failures = [], downloaded = new Set()
    context.on('requestfailed', request => failures.push([request.url(),request.failure()?.errorText]))
    context.on('request', request => downloaded.add(new URL(request.url()).pathname))
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(gameUrl)
    await page.getByRole('button', { name: 'Hikâyeye başla', exact: true }).tap()
    await page.getByLabel('Başkentin adı').fill('Çınarhisar')
    await page.locator('.title-form button[type=submit]').tap()
    await page.waitForFunction(() => document.documentElement.dataset.cityReady, {}, { timeout: 45_000 })
    await page.waitForFunction(() => navigator.serviceWorker.controller, {}, { timeout: 45_000 })

    // A previously visited city can reopen offline without the optional download.
    async function resumeOffline() {
      await context.setOffline(true)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('button', { name: 'Devam et', exact: true }).tap()
      try { await page.waitForFunction(() => document.documentElement.dataset.cityReady, {}, { timeout: 18_000 }) }
      catch (error) {
        console.log('offline diagnostics', { errors, failures: failures.slice(-35), ui: (await page.locator('body').innerText()).slice(0,250) })
        throw error
      }
      assert.ok(await page.evaluate(() => localStorage.getItem('payitaht-adalari-v1').includes('Çınarhisar')))
    }
    const lateSprites = ['parcel-growth/divan-10.webp', 'parcel-growth/divan-15-sm.webp', 'parcel-growth/kereste-20-sm.webp', 'parcel-growth/cami-neighborhood-20-sm.webp', 'parcel-growth/cami-identity-1-sm.webp', 'parcel-growth/muze-identity-5-sm.webp', 'parcel-growth/medrese-derslik-20-sm.webp', 'parcel-v10/muze-sm.webp', 'parcel-v10/korsan_kalesi-sm.webp', ...['siginak','tekke','mabet','karagoz'].map(id => `parcel-growth/${id}-20-sm.webp`)].map(name => new URL(`images/game/buildings/${name}`, gameUrl).pathname)
    for (const path of lateSprites) assert.ok(!downloaded.has(path), 'an unvisited late-game sprite should not download automatically')
    await page.waitForFunction(async () => {
      const name = (await caches.keys()).find(key => key.startsWith('payitaht-shell-'))
      if (!name) return false
      const cache = await caches.open(name)
      const used = performance.getEntriesByType('resource').filter(entry => {
        const url = new URL(entry.name)
        return url.origin === location.origin && (url.pathname.includes('/_next/static/') || url.pathname.includes('/images/game/'))
      })
      return used.length > 20 && (await Promise.all(used.map(entry => cache.match(entry.name)))).every(Boolean)
    })
    await resumeOffline()
    console.log('saved city reopened offline')
    await context.setOffline(false)
    await page.getByRole('button', { name: /^Hükümdar profili:/ }).tap()
    await page.getByRole('button', { name: 'Ayarları aç', exact: true }).tap()
    const settings = page.getByRole('dialog', { name: 'Ayarlar', exact: true })
    await settings.getByRole('tab', { name: 'Cihaz', exact: true }).tap()
    await settings.getByRole('button', { name: 'Çevrimdışı paketi hazırla', exact: true }).tap()
    await settings.getByText(/Tam paket hazır/).waitFor({ timeout: 150_000 })
    await context.setOffline(true)
    for (const path of lateSprites) {
      const sprite = await page.evaluate(async url => {
        const res = await fetch(url)
        return [res.status, (await res.arrayBuffer()).byteLength]
      }, new URL(path, gameUrl).href)
      assert.equal(sprite[0], 200)
      assert.ok(sprite[1] > 1000)
    }
    await resumeOffline()
    console.log('saved city reopened offline')
    assert.deepEqual(errors, [])
    console.log('390 px: automatic late asset download skipped; saved city reopened offline before and after optional full download')
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
