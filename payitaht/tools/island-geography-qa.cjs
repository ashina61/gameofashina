const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { cityBuildingImage } = require('../lib/game/city-map/building-art-catalogue.ts')
const { initialEmpire } = require('../lib/game/empire.ts')
const { parcelPlot } = require('../lib/game/city-map/parcel-city.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, tapCityWorldPoint } = require('./lib/qa.cjs')

async function check(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  const origin = qaOrigin()
  try {
    if (width === 390) {
      const e = initialEmpire(Date.now()), g = e.cities[0].game
      g.buildings.divan = 4; g.buildings.saray = 1; g.placement.saray = 3
      g.buildings.liman = 1; g.placement.liman = 25
      g.resources.gold = 3000; g.resources.wood = 3000; g.army.nakliye = 4
      await seedSave(page, e)
      await page.addInitScript(() => localStorage.setItem('payitaht-qa', '1'))
    }
    await skipGuide(context)
    await page.goto(origin, { waitUntil: 'domcontentloaded' })
    await enterGame(page)
    await page.getByRole('button', { name: 'Ada', exact: true }).click()
    await page.getByRole('region', { name: 'Sahil Adası ada görünümü', exact: true }).getByLabel('Ada seç').selectOption('mercan')
    const island = page.getByRole('region', { name: 'Mercan Adası ada görünümü', exact: true })
    await island.waitFor()
    const viewport = island.locator('.map-viewport')
    await viewport.locator('xpath=self::*[@data-map-scale="1.08"]').waitFor()
    await page.waitForFunction(() => {
      const el = document.querySelector('.island-view[data-island="mercan"] .map-viewport')
      if (!el) return false
      const box = el.getBoundingClientRect()
      const map = el.querySelector('.island-bg').getBoundingClientRect()
      return map.width > box.width * 1.07 &&
        Math.abs((box.left + box.right) / 2 - (map.left + map.right) / 2) < 2
    })
    const artSize = await island.locator('img.island-bg').evaluate(async img => {
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    })
    assert.ok(artSize[0] >= 600 && artSize[0] === artSize[1], JSON.stringify(artSize))
    const painted = await island.locator('[data-painted-landmark]').evaluateAll(nodes => nodes.map(n => n.dataset.paintedLandmark).sort())
    assert.deepEqual(painted, ['forest', 'kale', 'korsan', 'koy', 'mine'])
    assert.equal(await island.locator('[data-painted-landmark] > img').count(), 0)
    assert.match(await island.locator('.island-rival img').getAttribute('src'), /\/buildings\/.*divan.*\.webp$/)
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
    const structures = await island.evaluate(el => {
      const art = el.querySelector('.island-bg')
      const canvas = Object.assign(document.createElement('canvas'), { width: art.naturalWidth, height: art.naturalHeight })
      const cx = canvas.getContext('2d', { willReadFrequently: true })
      cx.drawImage(art, 0, 0)
      const rect = art.getBoundingClientRect()
      return Array.from(el.querySelectorAll('.island-spot'), node => {
        const x = parseFloat(node.style.left) / 100, y = parseFloat(node.style.top) / 100
        const rgba = cx.getImageData(Math.round(x * canvas.width) - 6, Math.round(y * canvas.height) - 6, 13, 13).data
        let dry = 0
        for (let i = 0; i < rgba.length; i += 4) {
          const [r, g, b, a] = rgba.subarray(i, i + 4)
          if (a > 230 && (r > b + 8 || g > b + 16) && r > b * 0.9) dry++
        }
        const box = node.getBoundingClientRect()
        const sprite = node.querySelector('img')?.getBoundingClientRect() ?? box
        return { name: node.getAttribute('aria-label'), onLand: dry / 169,
          distance: Math.abs(sprite.bottom - (rect.top + rect.height * y)),
          width: box.width, height: box.height,
          hits: node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) }
      })
    })
    assert.ok(structures.length >= 6, JSON.stringify(structures))
    assert.ok(structures.every(s => s.onLand > 0.70 && s.distance < 3 && s.width >= 44 && s.height >= 44 && s.hits), JSON.stringify(structures))
    for (const [kind, title, product] of [['mine', 'Kahve yatağı', 'Kahve'], ['forest', 'Ada ormanı', 'Kereste']]) {
      await island.locator('.island-' + kind).tap()
      const sheet = page.getByRole('dialog', { name: title, exact: false })
      await sheet.getByText(product, { exact: true }).waitFor()
      await sheet.getByRole('button', { name: 'Kapat', exact: true }).tap()
      await sheet.waitFor({ state: 'detached' })
    }
    if (width === 390 || width === 360) {
      await fs.mkdir('visual-review/island-geography', { recursive: true })
      await page.screenshot({ path: `visual-review/island-geography/mercan-${width}.png` })
      if (width === 360) {
        // This comparison is for a human visual check, not a recognition score.
        const hideLabels = await page.addStyleTag({ content: '.island-view[data-island="mercan"] .island-label { display: none !important }' })
        await island.locator('.island-label').first().waitFor({ state: 'hidden' })
        await page.screenshot({ path: 'visual-review/island-geography/mercan-360-label-free.png' })
        await hideLabels.evaluate(node => node.remove())
      }
    }
    if (width === 430) {
      await island.getByRole('button', { name: 'Harita yakınlaştırmasını sıfırla' }).tap()
      await viewport.locator('xpath=self::*[@data-map-scale="1"]').waitFor()
      // The DOM scale is set before the browser paints the fitted frame.
      await page.waitForFunction(() => {
        const el = document.querySelector('.island-view[data-island="mercan"] .map-viewport')
        if (!el) return false
        const box = el.getBoundingClientRect()
        const map = el.querySelector('.island-bg').getBoundingClientRect()
        return map.left >= box.left - 1 && map.right <= box.right + 1 &&
          map.top >= box.top - 1 && map.bottom <= box.bottom + 1
      })
    }
    const cityCount = () => page.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities.length)
    const before = await cityCount()
    await island.getByRole('button', { name: /^Boş alan 4:/ }).tap()
    const atlas = page.getByRole('dialog', { name: 'Dünya haritası', exact: true })
    await atlas.getByLabel('Ada seç', { exact: true }).waitFor()
    assert.equal(await atlas.getByLabel('Ada seç', { exact: true }).inputValue(), 'mercan')
    await atlas.getByText('Mercan yarımadası', { exact: true }).waitFor()
    assert.equal(await cityCount(), before)
    if (width === 390) {
      await atlas.getByRole('button', { name: 'Koloni kur', exact: true }).tap()
      await atlas.waitFor({ state: 'detached' })
      assert.equal(await cityCount(), before + 1)
      const savedSite = (tab = page) => tab.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities.find(c => c.islandId === 'mercan')?.coastalSite)
      assert.equal(await savedSite(), 'yerlesim-4')
      await page.getByRole('button', { name: 'Ada', exact: true }).click()
      const town = island.locator('.island-city[data-coastal-site="yerlesim-4"]')
      await town.waitFor()
      const municipality = await town.locator('img').getAttribute('src')
      assert.ok(municipality.endsWith(cityBuildingImage('divan', 1)), municipality)
      assert.ok(Math.abs(await town.evaluate(el => parseFloat(el.style.left)) - 32.1) < 0.1)
      assert.equal(await island.locator('.island-reserved').count(), 3)
      const cityLabel = await town.locator('.island-label').boundingBox()
      const rivalLabel = await island.locator('.island-rival .rival-label').first().boundingBox()
      assert.ok(cityLabel && rivalLabel &&
        (rivalLabel.x + rivalLabel.width <= cityLabel.x ||
          cityLabel.x + cityLabel.width <= rivalLabel.x ||
          rivalLabel.y + rivalLabel.height <= cityLabel.y ||
          cityLabel.y + cityLabel.height <= rivalLabel.y), JSON.stringify({ cityLabel, rivalLabel }))
      const ownSprite = await town.locator('img').boundingBox()
      const rivalSprite = await island.locator('.island-rival img').first().boundingBox()
      assert.ok(ownSprite && rivalSprite && ownSprite.height <= 32 && rivalSprite.height <= 32 &&
        ownSprite.width <= 42 && rivalSprite.width <= 42 && rivalSprite.x - ownSprite.x - ownSprite.width > 40,
        JSON.stringify({ ownSprite, rivalSprite }))
      await page.getByText('Yeni şehir kuruldu. Şimdi bu şehri geliştirebilirsin.', { exact: true }).waitFor({ state: 'hidden', timeout: 6000 })
      await town.locator('img').evaluate(img => img.decode())
      await page.screenshot({ path: 'visual-review/island-geography/mercan-founded-390.png' })
      await town.tap()
      await island.waitFor({ state: 'detached' })
      await page.waitForFunction(() => document.documentElement.dataset.parcelCamera)
      const spot = parcelPlot(0).center
      await page.evaluate(spot => document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: { ...spot, zoom: 0.75 } })), spot)
      await tapCityWorldPoint(page, spot)
      const inspector = page.locator('.building-inspector[data-building="divan"]')
      await inspector.waitFor()
      await inspector.getByText('Yapı bilgisi', { exact: true }).click()
      const cityArt = inspector.locator('img[src*="/buildings/"][src*="divan"]').first()
      assert.equal(await cityArt.getAttribute('src'), municipality)
      await cityArt.evaluate(img => img.decode())
      await page.screenshot({ path: 'visual-review/island-geography/mercan-divanhane-390.png' })
      const reopened = await context.newPage()
      await reopened.goto(origin, { waitUntil: 'domcontentloaded' })
      await enterGame(reopened)
      assert.equal(await savedSite(reopened), 'yerlesim-4')
      await reopened.getByRole('button', { name: 'Ada', exact: true }).click()
      await reopened.locator('.island-city[data-coastal-site="yerlesim-4"]').waitFor()
    }
    console.log(`${width}px Mercan: four dry and tappable plots; grounded structures; atlas leaves the save untouched`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await check(browser, width) }
  finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
