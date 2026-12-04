/* Play the actual Ada → target atlas → colony controls on mobile, not a mock. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, seedSave, skipGuide } = require('./lib/qa.cjs')

async function check(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  if (width === 430) {
    const e = initialEmpire(Date.now()), g = e.cities[0].game
    g.buildings.divan = 4
    g.buildings.saray = 1; g.placement.saray = 3
    g.buildings.liman = 1; g.placement.liman = 25
    g.resources.gold = 3000; g.resources.wood = 3000; g.army.nakliye = 4
    await seedSave(context, e)
  }
  await skipGuide(context)
  const atlas = page.getByRole('dialog', { name: 'Dünya haritası', exact: true })
  const atlasSelect = atlas.getByLabel('Ada seç', { exact: true })
  const island = page.getByRole('region', { name: 'Hisar Adası ada görünümü', exact: true })
  const resources = atlas.getByRole('button', { name: 'Koloni kur', exact: true })
  const flag = island.getByRole('button', { name: 'Boş alan 1: Koloni şartlarını gör', exact: true })
  const hit = async loc => {
    await loc.waitFor()
    const box = await loc.boundingBox()
    assert.ok(box.width >= 43 && box.height >= 43, JSON.stringify(box))
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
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
    await atlas.locator('.wm-route-preview').waitFor()
    if (savedCamera) assert.deepEqual(await camera(), savedCamera)
    else assert.ok((await camera())[0] > 0)
    await resources.waitFor()
    if (width === 430) {
      assert.equal(await resources.isEnabled(), true)
      await resources.tap()
      await atlas.waitFor({ state: 'hidden' })
      assert.equal(await page.locator('.island-view').count(), 0)
      await page.getByText('Yeni şehir kuruldu. Şimdi bu şehri geliştirebilirsin.', { exact: true }).waitFor()
    } else {
      assert.equal(await resources.isDisabled(), true)
      assert.match(await atlas.locator('#atlas-colony-requirements').innerText(), /Saray.*seviye/)
      await fs.mkdir('visual-review/island-settlement', { recursive: true })
      await page.screenshot({ path: `visual-review/island-settlement/conditions-${width}.png` })
      await atlas.getByRole('button', { name: 'Geri', exact: true }).click()
      if (width === 360) await island.waitFor()
      else assert.equal(await page.locator('.island-view').count(), 0)
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px: marker, selected target, route, ${width === 430 ? 'colony created' : 'blockers and return'}`)
  } finally { await context.close() }
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  try { for (const width of [360, 390, 430]) await check(browser, width) }
  finally { await browser.close() }
}
main().catch(e => { console.error(e); process.exitCode = 1 })
