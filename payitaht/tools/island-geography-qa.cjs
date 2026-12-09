const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { enterGame, qaOrigin, skipGuide } = require('./lib/qa.cjs')

async function check(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  const origin = qaOrigin()
  try {
    await skipGuide(context)
    await page.goto(origin, { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.getByRole('button', { name: 'Ada', exact: true }).click()
    await page.getByRole('region', { name: 'Sahil Adası ada görünümü', exact: true }).getByLabel('Ada seç').selectOption('mercan')
    const island = page.getByRole('region', { name: 'Mercan Adası ada görünümü', exact: true })
    await island.waitFor()
    await island.locator('img.island-bg').evaluate(img => img.decode())
    const marks = await island.evaluate(el => {
      const art = el.querySelector('.island-bg')
      const canvas = Object.assign(document.createElement('canvas'), { width: art.naturalWidth, height: art.naturalHeight })
      const cx = canvas.getContext('2d', { willReadFrequently: true })
      cx.drawImage(art, 0, 0)
      return Array.from(el.querySelectorAll('.island-settle'), node => {
        const x = parseFloat(node.style.left) / 100
        const y = parseFloat(node.style.top) / 100
        const { data } = cx.getImageData(Math.round(x * canvas.width) - 9, Math.round(y * canvas.height) - 9, 19, 19)
        let land = 0
        for (let j = 0; j < data.length; j += 4) {
          const [r, g, b, a] = data.subarray(j, j + 4)
          if (a > 230 && (r > b + 8 || g > b + 16) && r > b * 0.9) land++
        }
        const p = node.getBoundingClientRect()
        return { fraction: land / 361, width: p.width, height: p.height,
          clear: node.contains(document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2)) }
      })
    })
    assert.equal(marks.length, 4)
    assert.ok(marks.every(m => m.fraction > 0.7 && m.width >= 44 && m.height >= 44 && m.clear), JSON.stringify(marks))
    if (width === 390) {
      await fs.mkdir('visual-review/island-geography', { recursive: true })
      await page.screenshot({ path: 'visual-review/island-geography/mercan-390.png' })
    }
    const cityCount = () => page.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities.length)
    const before = await cityCount()
    await island.getByRole('button', { name: /^Boş alan 4:/ }).tap()
    const atlas = page.getByRole('dialog', { name: 'Dünya haritası', exact: true })
    await atlas.getByLabel('Ada seç', { exact: true }).waitFor()
    assert.equal(await atlas.getByLabel('Ada seç', { exact: true }).inputValue(), 'mercan')
    assert.equal(await cityCount(), before)
    console.log(`${width}px Mercan: four dry, tappable plots; atlas leaves the save untouched`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await check(browser, width) }
  finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
