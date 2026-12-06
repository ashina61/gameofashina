/**
 * Run against two already-built consecutive Pages exports:
 * node tools/pwa-update-qa.cjs /old/out /new/out
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { chromium } = require('playwright')

const base = '/gameofashina/'
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' }
const cityName = 'Güncellemehisar'

async function main() {
  const dirs = process.argv.slice(2).map(dir => path.resolve(dir))
  assert.equal(dirs.length, 2, 'Pass the previous and candidate static exports')
  const html = dirs.map(dir => fs.readFileSync(path.join(dir, 'index.html'), 'utf8'))
  const cacheName = dirs.map(dir => fs.readFileSync(path.join(dir, 'sw.js'), 'utf8').match(/^const CACHE = '([^']+)'/m)?.[1])
  assert.ok(cacheName.every(Boolean))
  assert.notEqual(cacheName[0], cacheName[1])
  assert.ok(fs.readFileSync(path.join(dirs[1], 'sw.js'), 'utf8').includes(`const PREVIOUS_CACHE = '${cacheName[0]}'`))
  const scriptPaths = source => [...source.matchAll(/<script[^>]*src="([^"]+)"[^>]*>/g)].filter(match => !/nomodule/i.test(match[0])).map(match => match[1])
  const oldScripts = scriptPaths(html[0]), nextScripts = scriptPaths(html[1]).filter(src => !oldScripts.includes(src))
  assert.ok(nextScripts.length, 'Need a different application build, not just a worker-only edit')

  let release = 0
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const file = path.resolve(dirs[release], url.pathname.slice(base.length) || 'index.html')
    if (!url.pathname.startsWith(base) || !file.startsWith(dirs[release] + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end()
      return
    }
    res.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream')
    res.setHeader('cache-control', 'no-store')
    fs.createReadStream(file).pipe(res)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}${base}`
  let browser
  try {
    browser = await chromium.launch({
      headless: true, executablePath: process.env.QA_CHROME_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
    })
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const cityReady = () => page.waitForFunction(() => document.documentElement.dataset.cityReady, {}, { timeout: 30_000 })
    async function resume() {
      await page.getByRole('button', { name: 'Devam et', exact: true }).tap({ timeout: 20_000 })
      await cityReady()
      assert.equal(await page.evaluate(name => localStorage.getItem('payitaht-adalari-v1')?.includes(name), cityName), true)
    }
    await page.goto(url)
    await page.getByRole('button', { name: 'Hikâyeye başla', exact: true }).tap()
    await page.getByLabel('Başkentin adı').fill(cityName)
    await page.locator('.title-form button[type=submit]').tap()
    await cityReady()
    await page.waitForFunction(async ({ name, scripts }) => {
      if (!navigator.serviceWorker.controller || !(await caches.has(name))) return false
      const cache = await caches.open(name)
      const resources = performance.getEntriesByType('resource').map(entry => entry.name)
      const scriptsAndGame = [...scripts, ...resources.filter(url => new URL(url).pathname.includes('/_next/static/') && url.endsWith('.js'))]
      return (await Promise.all(scriptsAndGame.map(src => cache.match(src)))).every(Boolean)
    }, { name: cacheName[0], scripts: oldScripts })

    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await resume()
    await context.setOffline(false)
    release = 1
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration()
      const changed = new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
      await registration.update()
      await Promise.race([changed, new Promise((_, reject) => setTimeout(() => reject(new Error('worker did not update')), 15_000))])
    })
    assert.equal(await page.evaluate(async scripts => (await Promise.all(scripts.map(src => caches.match(src)))).some(item => !item), nextScripts), true)

    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await resume()
    assert.deepEqual(errors, [])
    console.log(`390 px: saved city reopened offline after ${cacheName[0]} → ${cacheName[1]} interrupted update`)

    await context.setOffline(false)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await resume()
    await page.waitForFunction(async scripts => (await Promise.all(scripts.map(src => caches.match(src)))).every(Boolean), nextScripts)
    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await resume()
    assert.deepEqual(errors, [])
    console.log('New build caches its boot assets on use and the saved city reopens offline again')
  } finally {
    await browser?.close()
    server.close()
  }
}

main().catch(error => { console.error(error); process.exitCode = 1 })
