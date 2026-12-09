/* A slow critical file must not paint a broken city. Retry keeps the same save. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, SAVE_KEY, skipGuide, seedSave } = require('./lib/qa.cjs')

const at = Date.UTC(2026, 11, 9, 12)
const tile = '**/images/game/terrain/painted-town-v2/0-0.webp'
async function scenario(browser, width) {
  const context = await browser.newContext({
    viewport: { width, height: 740 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  try {
    await skipGuide(context)
    const page = await context.newPage()
    page.setDefaultTimeout(18_000)
    const fixture = initialEmpire(at)
    fixture.cities[0].name = 'Çınarhisar'
    fixture.cities[0].game.resources.wood = 613
    fixture.cities[0].game.workers.kereste = 0
    fixture.cities[0].game.forest.workers = 0
    await seedSave(page, fixture)
    await page.addInitScript(time => { Date.now = () => time }, at)
    let requests = 0, canRecover = false
    let interrupt
    const held = new Promise(resolve => { interrupt = resolve })
    await page.route(tile, async route => {
      requests++
      if (requests === 1) await held
      if (canRecover) await route.continue()
      else await route.abort('failed')
    })
    await page.goto(qaOrigin('CITY_BOOT_QA_URL'))
    await enterGame(page)
    const stage = page.locator('.city-boot')
    const assetStep = page.getByText('Arazi, yollar ve binalar yükleniyor.', { exact: true })
    await assetStep.waitFor()
    await page.waitForFunction(() => document.querySelector('.city-boot')?.dataset.stage === 'assets')
    assert.equal(await stage.getByRole('progressbar').count(), 0)
    assert.equal(await stage.locator('.city-boot-mark').evaluate(el => getComputedStyle(el).animationName), 'none')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.cityReady), undefined)
    if (width === 390) await page.screenshot({ path:'visual-review/city-boot/loading-390.png',animations:'disabled' })
    interrupt()
    await page.getByText('Şehir görselleri yüklenemedi. Oyun kaydın duruyor.', { exact: true }).waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.dataset.cityReady), undefined)
    if (width === 390) await page.screenshot({ path:'visual-review/city-boot/retry-390.png',animations:'disabled' })
    const retry = page.getByRole('button', { name:'Yeniden dene', exact:true })
    assert.ok((await retry.boundingBox()).height >= 44)
    const timeOrigin = await page.evaluate(() => performance.timeOrigin)
    const beforeRetry = requests
    canRecover = true
    await retry.tap()
    await page.waitForFunction(() => document.documentElement.dataset.cityReady)
    await stage.waitFor({ state:'hidden' })
    assert.equal(await page.locator('.city-canvas canvas').count(),1)
    assert.ok(requests > beforeRetry)
    assert.equal(await page.evaluate(() => performance.timeOrigin), timeOrigin)
    const recovered = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
    assert.equal(recovered.activeCityId,fixture.activeCityId)
    assert.equal(recovered.cities[0].name,'Çınarhisar')
    assert.equal(recovered.cities[0].game.resources.wood,613)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    console.log('Slow asset, missing tile, same-page retry and save recovery passed at ' + width)
  } finally { await context.close() }
}

async function checkCityBoot() {
  await fs.mkdir('visual-review/city-boot',{recursive:true})
  const browser = await chromium.launch({
    executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader'],
  })
  try { for (const width of [360,390,430]) await scenario(browser,width) }
  finally { await browser.close() }
}
if (require.main === module) checkCityBoot().catch(e=>{console.error(e);process.exitCode=1})
module.exports = { checkCityBoot }
