const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { cityBuildingImage } = require('../lib/game/city-map/building-art-catalogue.ts')
const { initialEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, tapCityWorldPoint } = require('./lib/qa.cjs')

async function check(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  const origin = qaOrigin()
  try {
    if (width === 390) {
      const e = initialEmpire(Date.now()), g = e.cities[0].game
      g.research.push('pusula', 'genisleme')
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
      const fitWidth = Math.min(560, el.clientWidth, el.clientHeight / 1.25)
      return Math.abs(map.width - fitWidth * 1.08) < 2 &&
        Math.abs((box.left + box.right) / 2 - (map.left + map.right) / 2) < 2
    })
    const artSize = await island.locator('img.island-bg').evaluate(async img => {
      await img.decode()
      return [img.naturalWidth, img.naturalHeight]
    })
    assert.ok(artSize[0] >= 600 && artSize[1] / artSize[0] === 1.25, JSON.stringify(artSize))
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
          clear: node.contains(document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2)),
          iconFoot: Math.abs(node.firstElementChild.getBoundingClientRect().bottom - (p.y + p.height / 2)) }
      })
    })
    assert.equal(marks.length, 8)
    assert.ok(marks.every(m => m.fraction > 0.7 && m.width >= 44 && m.height >= 44 && m.clear && m.iconFoot < 3), JSON.stringify(marks))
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
        const sprite = node.querySelector(':scope > img')?.getBoundingClientRect() ?? box
        return { name: node.getAttribute('aria-label'), onLand: dry / 169,
          distance: Math.abs(sprite.bottom - (rect.top + rect.height * y)),
          width: box.width, height: box.height,
          hits: node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) }
      })
    })
    assert.ok(structures.length >= 6, JSON.stringify(structures))
    assert.ok(structures.every(s => s.onLand > 0.70 && s.distance < 3 && s.width >= 44 && s.height >= 44 && s.hits), JSON.stringify(structures))
    const markers = island.locator('.island-spot:is(.island-mine,.island-forest)')
    assert.equal(await markers.locator('.island-workplace-icon').count(), 2)
    assert.ok(await markers.locator('.island-label').evaluateAll(labels => labels.every(label => label.scrollWidth <= label.clientWidth + 1)))
    const [coffeeIcon, woodIcon] = await markers.locator('.island-workplace-icon').evaluateAll(images => images.map(image => image.getAttribute('src')))
    assert.match(coffeeIcon, /res-kahve\.webp$/)
    assert.match(woodIcon, /res-kereste\.webp$/)
    for (const [kind, title, product, art] of [['mine', 'Kahve terası', 'Kahve', 'mine-kahve'], ['forest', 'Ada ormanı', 'Kereste', 'forest']]) {
      await island.locator('.island-' + kind).tap()
      const sheet = page.getByRole('dialog', { name: title, exact: false })
      await sheet.getByText(product, { exact: true }).waitFor()
      const portrait = sheet.locator('.island-workplace-portrait img')
      assert.ok((await portrait.getAttribute('src')).endsWith('/' + art + '.webp'))
      assert.ok(await portrait.evaluate(async img => { await img.decode(); return img.naturalWidth > 0 }))
      await sheet.getByRole('button', { name: 'Koloni şartlarını gör' }).waitFor()
      if (width === 390) {
        await fs.mkdir('visual-review/island-geography', { recursive: true })
        await page.screenshot({ path: `visual-review/island-geography/mercan-workplace-${kind}-390.png`, animations: 'disabled' })
      }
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
    const vacant = island.getByRole('button', { name: /^Boş alan 8:/ })
    assert.equal(await vacant.getAttribute('data-coastal-site'), 'yerlesim-8')
    const vacantAnchor = await vacant.evaluate(el => [el.style.left, el.style.top])
    const atlas = page.getByRole('dialog', { name: 'Dünya haritası', exact: true })
    const preview = atlas.getByRole('region', { name: 'Koloni önizlemesi', exact: true })
    for (let plot = 1; plot <= 8; plot++) {
      const site = `yerlesim-${plot}`
      const flag = island.getByRole('button', { name: new RegExp(`^Boş alan ${plot}:`) })
      const coordinates = await flag.evaluate(el => [el.style.left, el.style.top])
      await flag.tap()
      const choice = atlas.getByLabel('Koloni yeri', { exact: true })
      await choice.waitFor()
      assert.equal(await choice.inputValue(), site, `${width}px: flag ${plot} selects the wrong coastal site`)
      assert.equal(await preview.getAttribute('data-colony-site'), site)
      assert.deepEqual(await preview.locator('.colony-preview-marker').evaluate(el => [el.style.left, el.style.top]), coordinates)
      await preview.getByText('Başlangıç erzağı: 250 akçe · 400 kereste', { exact: true }).waitFor()
      await preview.getByText('Koloni kaynağı: Kahve ve kereste', { exact: true }).waitFor()
      assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      await atlas.getByRole('button', { name: 'Adayı gör', exact: true }).tap()
      await atlas.waitFor({ state: 'detached' })
      await island.locator(`[data-coastal-site="${site}"][aria-current="location"]`).waitFor()
      assert.equal(await cityCount(), before)
    }
    if (width === 390) {
      // This time choose the shore site directly in the world atlas.
      await page.getByRole('button', { name: 'Harita', exact: true }).click()
      await atlas.getByLabel('Ada seç', { exact: true }).selectOption('mercan')
    } else {
      await vacant.tap()
    }
    assert.equal(await atlas.getByLabel('Ada seç', { exact: true }).inputValue(), 'mercan')
    const picker = atlas.getByLabel('Koloni yeri', { exact: true })
    await picker.waitFor()
    assert.equal(await picker.locator('option:not([disabled])').count(), 8)
    if (width === 390) {
      assert.equal(await picker.inputValue(), '')
      assert.equal(await atlas.getByRole('button', { name: 'Koloni kur', exact: true }).isDisabled(), true)
      assert.equal(await preview.count(), 0)
      await picker.selectOption('yerlesim-8')
    }
    assert.equal(await picker.inputValue(), 'yerlesim-8')
    await atlas.getByText('8/8 boş', { exact: true }).waitFor()
    await atlas.getByText('Kereste ve kahve üretimi koloniyle açılır.', { exact: true }).waitFor()
    assert.equal(await atlas.locator('.map-resource-readout').count(), 0)
    assert.match(await atlas.getByLabel('Ada seç', { exact: true }).locator('option[value="mercan"]').textContent(), /8 boş yuva/)
    const atlasPin = atlas.getByRole('button', { name: /^Mercan Adası \[/ })
    assert.match(await atlasPin.getAttribute('aria-description'), /8\/8 boş yuva/)
    assert.match(await atlasPin.textContent(), /Kahve · 8 boş/)
    assert.equal(await cityCount(), before)
    // Comparison is read-only and does not replace the selected Mercan plot.
    const capitalStock = () => page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('payitaht-adalari-v1'));
      const c = state.cities.find(c => c.id === (state.capitalId ?? state.cities[0].id));
      return [c.game.resources.gold, c.game.resources.wood];
    });
    const stockBefore = await capitalStock();
    const compare = atlas.locator('.wm-colony-compare');
    await compare.locator('summary').tap();
    const second = compare.getByLabel('Karşılaştırılacak ada', { exact: true });
    assert.equal(await second.locator('option[value="sahil"], option[value="mercan"]').count(), 0);
    await second.selectOption('akcam');
    const table = compare.getByRole('table', { name: 'Koloni adayları', exact: true });
    await table.getByRole('columnheader', { name: 'Mercan Adası', exact: true }).waitFor();
    await table.getByRole('columnheader', { name: 'Akçam Adası', exact: true }).waitFor();
    assert.deepEqual(await table.getByRole('row', {name: /^Özel kaynak/}).getByRole('cell').allTextContents(), ['Kahve','Kristal']);
    assert.deepEqual(await table.getByRole('row', {name: /^Şehir yeri/}).getByRole('cell').allTextContents(), ['8 boş kıyı yuvası','Varsayılan şehir yeri']);
    const routeTimes = await table.getByRole('row', {name: /^Deniz yolu/}).getByRole('cell').allTextContents();
    assert.equal(routeTimes.length, 2);
    assert.notEqual(routeTimes[0], routeTimes[1]);
    await compare.getByText(/1100 akçe ve 1500 kereste.*3 boş ticaret gemisi/).waitFor();
    const fit = await compare.evaluate(el=>el.scrollWidth <= el.clientWidth + 2);
    assert.ok(fit, `${width}px: colony comparison overflows`);
    assert.equal(await picker.inputValue(), 'yerlesim-8');
    assert.equal(await cityCount(), before);
    assert.ok((await capitalStock()).every((amount,i)=>amount>=stockBefore[i]), 'comparison must not debit the capital');
    if (width === 360) {
      const largeTextFits = await compare.evaluate(el => {
        const items = Array.from(el.querySelectorAll('summary, label, select, th, td, p, strong'));
        const fonts = items.map(n => [n, n.style.fontSize, parseFloat(getComputedStyle(n).fontSize)]);
        for (const [n,, px] of fonts) n.style.fontSize = `${px * 1.5}px`;
        const fits = el.scrollWidth <= el.clientWidth + 2;
        for (const [n, previous] of fonts) n.style.fontSize = previous;
        return fits;
      });
      assert.ok(largeTextFits, 'colony comparison overflows at 150% text');
    }
    if (width === 390) {
      await compare.evaluate(el => {
        const body = el.closest('.bp-scroll');
        body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top;
      });
      await page.waitForTimeout(230);
      await page.screenshot({path:'visual-review/island-geography/koloni-karsilastirma-390.png'});
    }
    await compare.locator('summary').tap();
    await table.waitFor({state:'hidden'});
    if (width === 360) {
      await picker.selectOption('yerlesim-6')
      await atlas.getByRole('button', { name: 'Adayı gör', exact: true }).tap()
      await atlas.waitFor({ state: 'detached' })
      await island.locator('[data-coastal-site="yerlesim-6"][aria-current="location"]').waitFor()
      await island.getByRole('button', { name: 'Dünya haritasına dön', exact: true }).tap()
      await picker.waitFor()
      assert.equal(await picker.inputValue(), 'yerlesim-6')
      assert.equal(await cityCount(), before)
    }
    if (width === 390) {
      await preview.locator('img').evaluate(img => img.decode())
      await preview.scrollIntoViewIfNeeded()
      await page.screenshot({ path: 'visual-review/island-geography/mercan-colony-preview-390.png' })
      await page.screenshot({ path: 'visual-review/island-geography/mercan-atlas-empty-390.png' })
      await atlas.getByRole('button', { name: 'Koloni kur', exact: true }).tap()
      await atlas.waitFor({ state: 'detached' })
      assert.equal(await cityCount(), before + 1)
      const savedSite = (tab = page) => tab.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities.find(c => c.islandId === 'mercan')?.coastalSite)
      assert.equal(await savedSite(), 'yerlesim-8')
      await page.getByRole('button', { name: 'Ada', exact: true }).click()
      const town = island.locator('.island-city[data-coastal-site="yerlesim-8"]')
      await town.waitFor()
      assert.deepEqual(await town.evaluate(el => [el.style.left, el.style.top]), vacantAnchor)
      const municipality = await town.locator('img').getAttribute('src')
      assert.ok(municipality.endsWith(cityBuildingImage('divan', 1)), municipality)
      assert.equal(await island.locator('.island-reserved').count(), 7)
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
        ownSprite.width <= 42 && rivalSprite.width <= 42 &&
        (ownSprite.x + ownSprite.width <= rivalSprite.x || rivalSprite.x + rivalSprite.width <= ownSprite.x ||
          ownSprite.y + ownSprite.height <= rivalSprite.y || rivalSprite.y + rivalSprite.height <= ownSprite.y),
        JSON.stringify({ ownSprite, rivalSprite }))
      await page.getByText('Yeni şehir kuruldu. Şimdi bu şehri geliştirebilirsin.', { exact: true }).waitFor({ state: 'hidden', timeout: 6000 })
      await town.locator('img').evaluate(img => img.decode())
      await page.screenshot({ path: 'visual-review/island-geography/mercan-founded-390.png' })
      await town.tap()
      await island.waitFor({ state: 'detached' })
      // Owned settlement uses the same visible name when switching from map to production.
      await page.getByRole('button', { name: 'Ada', exact: true }).tap()
      await island.getByRole('button', { name: 'Kahve terası', exact: true }).tap()
      const terrace = page.getByRole('dialog', { name: 'Kahve terası', exact: true })
      await terrace.getByRole('region', { name: 'Teras · Kahve', exact: true }).waitFor()
      await terrace.getByText('Kahve işçisi', { exact: true }).waitFor()
      await terrace.getByRole('button', { name: 'Kapat', exact: true }).tap()
      // Closing the register can briefly hide the map; don't skip the return tap.
      await terrace.waitFor({ state: 'detached' })
      await island.waitFor({ state: 'visible' })
      await island.getByRole('button', { name: 'Şehre dön', exact: true }).tap()
      await island.waitFor({ state: 'detached' })
      // Wait for the real Phaser frame, then tap the artwork rather than assuming
      // that the ground slot centre is inside the visible Divanhane sprite.
      await page.waitForFunction(() => {
        const d = document.documentElement.dataset
        return d.cityReady && d.parcelCamera && JSON.parse(d.parcelReview ?? '[]').some(piece => piece.id === 'divan' && piece.outline?.length >= 3)
      })
      const target = await page.evaluate(() => {
        const points = JSON.parse(document.documentElement.dataset.parcelReview).find(piece => piece.id === 'divan').outline
        return { x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
          y: points.reduce((sum, p) => sum + p.y, 0) / points.length }
      })
      // The previous ready frame can survive the transition into a new city.
      // While Phaser is loading the colony's textures it skips markReady(),
      // so wait for a real matching rendered frame, not a one-shot QA event.
      await page.waitForFunction(point => {
        const camera = JSON.parse(document.documentElement.dataset.parcelCamera ?? '{}')
        if (Math.abs(camera.zoom - 0.75) < 0.01 && Math.hypot(camera.x - point.x, camera.y - point.y) < 3) return true
        document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: { ...point, zoom: 0.75 } }))
        return false
      }, target, { polling: 150 })
      await tapCityWorldPoint(page, target)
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
      assert.equal(await savedSite(reopened), 'yerlesim-8')
      await reopened.getByRole('button', { name: 'Ada', exact: true }).click()
      await reopened.locator('.island-city[data-coastal-site="yerlesim-8"]').waitFor()
      await reopened.getByRole('button', { name: 'Harita', exact: true }).click()
      const ownedAtlas = reopened.getByRole('dialog', { name: 'Dünya haritası', exact: true })
      await ownedAtlas.getByLabel('Ada seç', { exact: true }).selectOption('mercan')
      const ownedCard = ownedAtlas.getByRole('dialog', { name: 'Mercan Adası adası', exact: true })
      await ownedCard.getByText('7/8 boş', { exact: true }).waitFor()
      assert.equal(await ownedCard.getByRole('region', { name: 'Koloni önizlemesi', exact: true }).count(), 0)
      for (const name of ['Orman · Kereste', 'Teras · Kahve']) {
        const summary = ownedCard.getByRole('region', { name, exact: true })
        await summary.getByText('0 / dk', { exact: true }).waitFor()
        for (const label of ['İşçi / sınır', 'Ambar / sınır']) {
          await summary.getByText(label, { exact: true }).waitFor()
        }
        assert.ok(await summary.evaluate(el => el.scrollWidth <= el.clientWidth + 1), name)
      }
      await ownedCard.getByText('Yeni Sahil burada; bu adada ikinci şehir kuramazsın.', { exact: true }).waitFor()
      assert.equal(await ownedCard.getByRole('button', { name: 'Koloni kur', exact: true }).count(), 0)
      await reopened.screenshot({ path: 'visual-review/island-geography/mercan-atlas-owned-390.png' })
    }
    console.log(`${width}px Mercan: all eight flags open and round-trip their own site without founding; grounded structures`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await check(browser, width) }
  finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
