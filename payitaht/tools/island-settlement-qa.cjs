/* Play the actual Ada → target atlas → colony controls on mobile, not a mock. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, seedSave, skipGuide } = require('./lib/qa.cjs')

async function check(browser, width, canFound, resizeBeforeTouch = false, shortForShip = false) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.addInitScript(() => {
    const inputs = window.__qaIslandInputs = []
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      document.addEventListener(type, event => {
        const button = event.target?.closest?.('button')
        const top = document.elementFromPoint(event.clientX, event.clientY)
        inputs.push({
          type, x: event.clientX, y: event.clientY, pointer: event.pointerType, trusted: event.isTrusted,
          target: button?.getAttribute('aria-label') ?? event.target?.getAttribute?.('class'),
          top: top?.getAttribute('class'),
        })
        if (inputs.length > 12) inputs.shift()
      }, true)
    }
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  if (canFound || shortForShip) {
    const e = initialEmpire(Date.now()), g = e.cities[0].game
    g.research.push('pusula', 'genisleme')
    g.buildings.divan = 4
    g.buildings.saray = 1; g.placement.saray = 3
    g.buildings.liman = 1; g.placement.liman = 25
    g.resources.gold = shortForShip ? 300 : 3000; g.resources.wood = 3000; g.army.nakliye = shortForShip ? 1 : 4
    // Install only on this document; reopen/reload must use the real save.
    await seedSave(page, e)
  }
  await skipGuide(context)
  const atlas = page.getByRole('dialog', { name: 'Dünya haritası', exact: true })
  const atlasSelect = atlas.getByLabel('Ada seç', { exact: true })
  const island = page.getByRole('region', { name: 'Hisar Adası ada görünümü', exact: true })
  const resources = atlas.getByRole('button', { name: 'Koloni kur', exact: true })
  const flag = island.getByRole('button', { name: 'Boş alan 1: Koloni şartlarını gör', exact: true })
  let touch
  const hit = async loc => {
    await loc.waitFor()
    const box = await loc.boundingBox()
    assert.ok(box.width >= 43 && box.height >= 43, JSON.stringify(box))
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    touch = await loc.evaluate((el, { x, y, box }) => {
      const map = el.closest('.map-viewport')
      const top = document.elementFromPoint(x, y)
      return {
        x, y, box, viewport: [window.innerWidth, window.innerHeight],
        markerAtPoint: !!top && el.contains(top),
        hit: top?.closest('button')?.getAttribute('aria-label') ?? top?.getAttribute('class'),
        mapReady: map?.dataset.mapReady, scroll: [map?.scrollLeft, map?.scrollTop],
      }
    }, { x, y, box })
    if (resizeBeforeTouch) {
      await page.setViewportSize({ width, height: 590 })
      // Confirm the old point no longer identifies the first settlement.
      await page.waitForFunction(({ x, y }) => {
        const stale = document.elementFromPoint(x, y)?.closest('button')
        return stale !== document.querySelector('.island-settle')
      }, { x, y }, { timeout: 5_000 })
    }
    // Raw viewport coordinates are stale if the map is resized or shifted
    // between measurement and input. Tap a stable, hit-testable marker, without
    // forcing it: Playwright still sends genuine touch input through Chromium.
    await island.locator('.map-viewport[data-map-ready=true]').waitFor({ timeout: 5_000 })
    await loc.tap({ timeout: 8_000 })
    const input = await page.evaluate(() => window.__qaIslandInputs.slice(-3))
    assert.ok(input.some(event =>
      event.type === 'pointerup' && event.pointer === 'touch' && event.trusted &&
      event.target === 'Boş alan 1: Koloni şartlarını gör'), JSON.stringify(input))
  }
  try {
    await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await enterGame(page)
    await page.getByRole('button', { name: width === 390 ? 'Harita' : 'Ada', exact: true }).click()
    let savedCamera
    const camera = () => atlas.locator('.map-viewport').evaluate(el => [el.scrollLeft, el.scrollTop, Number(el.dataset.mapScale)])
    if (width === 390) {
      await atlas.getByRole('button', { name: 'Haritayı yakınlaştır', exact: true }).click()
      await atlasSelect.selectOption('hisarada')
      await atlas.locator('.map-viewport[data-map-ready=true]').waitFor()
      savedCamera = await camera()
      await atlas.getByRole('button', { name: 'Adayı gör', exact: true }).tap()
    } else {
      const local = page.getByRole('region', { name: 'Sahil Adası ada görünümü', exact: true })
      assert.equal(await local.getByRole('button', { name: /Koloni şartlarını gör/ }).count(), 0)
      await local.getByLabel('Ada seç', { exact: true }).selectOption('hisarada')
    }
    await island.waitFor()
    assert.equal(await island.getByRole('button', { name: /^Boş alan/ }).count(), 4)
    const mine = island.getByRole('button', { name: /madeni$/ })
    assert.equal(await mine.isDisabled(), false)
    // A newly opened atlas can measure zero before mobile layout settles.
    // Keep its viewport unmeasurable for one frame, but leave controls mounted.
    const deferredMapSize = savedCamera && !canFound
      ? await page.addStyleTag({ content: '.world-map-scroll .map-viewport { display: none !important; }' }) : null
    if (width === 360) {
      // A desktop drag beginning on a flag shouldn't act as a click. Keyboard
      // activation afterwards must still work, without a new pointerdown.
      const b = await flag.boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.mouse.down()
      await page.mouse.move(b.x + b.width / 2 + 35, b.y + b.height / 2, { steps: 4 })
      await page.mouse.up()
      assert.equal(await atlas.count(), 0)
      await flag.focus()
      await page.keyboard.press('Enter')
    } else await hit(flag)
    await atlasSelect.waitFor()
    assert.equal(await atlasSelect.inputValue(), 'hisarada')
    if (resizeBeforeTouch) {
      await atlas.locator('.wm-route-preview').waitFor()
      console.log(`${width}px: touch after viewport resize opens the correct colony route`)
      return
    }
    await atlas.locator('.wm-route-preview').waitFor({ state: 'attached' })
    if (deferredMapSize) {
      assert.equal(await atlas.locator('.map-viewport').getAttribute('data-map-ready'), null)
      await deferredMapSize.evaluate(el => el.remove())
    }
    await atlas.locator('.map-viewport[data-map-ready=true]').waitFor()
    await atlas.locator('.wm-route-preview').waitFor()
    if (savedCamera) assert.deepEqual(await camera(), savedCamera)
    else assert.ok((await camera())[0] > 0)
    await resources.waitFor()
    const nextStep = atlas.locator('.atlas-colony-next')
    if (canFound) assert.equal(await nextStep.count(), 0, 'a ready, non-coastal colony needs no preparation')
    else {
      await nextStep.waitFor()
      assert.match(await nextStep.innerText(), shortForShip
        ? /Sıradaki adım:.*gemi için başkentte [1-9][0-9]* akçe daha biriktir/
        : /Sıradaki adım:.*Pusula, ardından Genişleme/)
      assert.ok(await nextStep.evaluate(el => {
        const rect = el.getBoundingClientRect()
        const scroller = el.closest('.wm-sheet')
        return rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth &&
          rect.top >= scroller.getBoundingClientRect().top - 1 &&
          rect.bottom <= scroller.getBoundingClientRect().bottom + 1
      }), 'the next action should be visible without scrolling the colony sheet')
      const save = await page.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')))
      assert.equal(save.cities.length, 1)
      if (width === 390) {
        await fs.mkdir('visual-review/island-settlement', { recursive: true })
        const screenshot = shortForShip ? 'colony-ship-funds-390.png' : 'colony-next-390.png'
        await page.screenshot({ path: `visual-review/island-settlement/${screenshot}` })
      }
      if (shortForShip) {
        assert.equal(await resources.isDisabled(), true)
        assert.equal(save.cities[0].game.army.nakliye, 1)
        assert.deepEqual(errors, [])
        console.log(`${width}px: real atlas shows a ship's akçe shortage, no purchase or founding`)
        return
      }
    }
    const preview = atlas.getByRole('region', { name: 'Koloni önizlemesi', exact: true })
    await preview.getByText('Varsayılan şehir konumu', { exact: true }).waitFor()
    await preview.getByText('Koloni kaynağı: Kükürt ve kereste', { exact: true }).waitFor()
    assert.equal(await preview.getAttribute('data-colony-site'), 'default')
    assert.equal((await preview.locator('.colony-preview-marker').evaluate(el => [el.style.left, el.style.top])).join(), '50%,43%')
    assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    if (canFound) {
      assert.equal(await resources.isEnabled(), true)
      await resources.tap()
      await atlas.waitFor({ state: 'hidden' })
      assert.equal(await page.locator('.island-view').count(), 0)
      await page.getByText('Yeni şehir kuruldu. Şimdi bu şehri geliştirebilirsin.', { exact: true }).waitFor()
      const guide = page.getByRole('complementary', { name: 'İlk koloni hedefi', exact: true })
      const mineAction = guide.getByRole('button', { name: 'Madene git', exact: true })
      await mineAction.waitFor({ timeout: 5000 })
      const box = await mineAction.boundingBox()
      assert.ok(box && box.y >= 0 && box.y + box.height <= 844 && box.width >= 44 && box.height >= 44, JSON.stringify(box))
      const readSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('payitaht-adalari-v1')))
      const founded = await readSave()
      const colony = founded.cities.find(c => c.id === founded.activeCityId)
      assert.equal(colony.islandId, 'hisarada')
      assert.equal(colony.game.mine.miners, 0)

      await mineAction.tap()
      await page.locator('.island-register').getByText('Kükürt madeni', { exact: true }).waitFor()
      const counter = page.getByRole('slider', { name: 'Madenci sayısı' })
      await counter.press('Home')
      for (let i = 0; i < 5; i++) await counter.press('ArrowRight')
      await page.getByRole('button', { name: '5 madenci ata', exact: true }).tap()
      await page.waitForFunction(id => JSON.parse(localStorage.getItem('payitaht-adalari-v1')).cities.find(c => c.id === id).game.mine.miners === 5, colony.id)
      const staffed = await readSave()
      assert.equal(staffed.activeCityId, colony.id)
      const { capacity, formatNumber, formatRate, luxuryProduction, mineCapacity } = require('../lib/game/engine.ts')
      const employed = staffed.cities.find(c => c.id === colony.id).game
      const readout = page.getByRole('region', { name: 'Maden · Kükürt', exact: true })
      await readout.getByText(`5 / ${mineCapacity(employed)}`, { exact: true }).waitFor()
      await readout.getByText(`${formatRate(luxuryProduction(employed).kukurt)} / dk`, { exact: true }).waitFor()
      const storage = readout.locator('dd').nth(2)
      assert.equal((await storage.textContent()).split(' / ')[1], formatNumber(capacity(employed)))
      assert.ok(await readout.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      assert.equal(staffed.cities.find(c => c.id === 'city-1').game.mine.miners, 0)
      const reopened = await context.newPage()
      reopened.on('pageerror', e => errors.push(e.message))
      await reopened.goto(qaOrigin(), { waitUntil: 'domcontentloaded' })
      await enterGame(reopened)
      await reopened.getByRole('complementary', { name: 'İlk koloni hedefi', exact: true })
        .getByRole('button', { name: 'Valiliği aç', exact: true }).waitFor()
      await reopened.getByRole('button', { name: 'Harita', exact: true }).tap()
      const world = reopened.getByRole('dialog', { name: 'Dünya haritası', exact: true })
      await world.getByLabel('Ada seç', { exact: true }).selectOption('hisarada')
      const worldMine = world.getByRole('region', { name: 'Maden · Kükürt', exact: true })
      await worldMine.getByText(`5 / ${mineCapacity(employed)}`, { exact: true }).waitFor()
      await worldMine.getByText(`${formatRate(luxuryProduction(employed).kukurt)} / dk`, { exact: true }).waitFor()
      await world.getByRole('region', { name: 'Orman · Kereste', exact: true }).waitFor()
      assert.ok(await worldMine.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
      if (width === 390) {
        await fs.mkdir('visual-review/island-settlement', { recursive: true })
        await worldMine.scrollIntoViewIfNeeded()
        await reopened.screenshot({ path: 'visual-review/island-settlement/atlas-production-390.png' })
      }
      await reopened.close()
    } else {
      assert.equal(await resources.isDisabled(), true)
      const conditions = await atlas.locator('#atlas-colony-requirements').innerText()
      assert.match(conditions, /Genişleme araştırması tamamlanmalı/)
      assert.match(conditions, /Saray.*seviye/)
      await fs.mkdir('visual-review/island-settlement', { recursive: true })
      await page.screenshot({ path: `visual-review/island-settlement/conditions-${width}.png` })
      await atlas.getByRole('button', { name: 'Geri', exact: true }).click()
      if (width !== 390) await island.waitFor()
      else assert.equal(await page.locator('.island-view').count(), 0)
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px: marker, selected target, route, ${canFound ? 'colony, mine assignment and second step after reopen' : 'blockers and return'}`)
  } catch (error) {
    if (touch) {
      const dir = 'visual-review/island-settlement'
      const diagnostic = {
        width, canFound, resizeBeforeTouch, touch, errors,
        inputs: await page.evaluate(() => window.__qaIslandInputs).catch(() => []),
        dialogs: await page.getByRole('dialog').evaluateAll(nodes => nodes.map(el => el.getAttribute('aria-label'))).catch(() => []),
      }
      console.error('Settlement touch diagnostic:', JSON.stringify(diagnostic))
      await fs.mkdir(dir, { recursive: true })
      await page.screenshot({ path: `${dir}/touch-failure-${width}-${canFound}-${resizeBeforeTouch}.png`, timeout: 3000 }).catch(() => {})
    }
    throw error
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try {
    for (const width of [360, 390, 430]) await check(browser, width, false)
    for (const width of [360, 390, 430]) await check(browser, width, true)
    await check(browser, 430, true, true)
    for (const width of [360, 390, 430]) await check(browser, width, false, false, true)
  }
  finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
