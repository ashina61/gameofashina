/** Real mobile player-facing estimates and persisted commands for the isolated 1× build. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { formatRate, freePlotsFor, rates } = require('../lib/game/engine.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, SAVE_KEY } = require('./lib/qa.cjs')
async function check(browser, width, standard = true) {
  const context = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const page = await context.newPage(), now = Date.UTC(2026,11,10)
    const initial = initialEmpire(now, standard ? 'standard-1x' : undefined), g = initial.cities[0].game
    g.buildings.medrese = 1
    g.placement.medrese = freePlotsFor(g,'medrese')[0]
    g.workers.medrese = 4
    g.forest.workers = 3
    await page.clock.install({time:now})
    await seedSave(page, initial)
    await page.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
    await skipGuide(context)
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
    const display = formatRate(rates(g).knowledge * (standard ? 60 : 1), true)
    const hud = page.locator('#hud-resources [data-k="knowledge"] button')
    await hud.waitFor()
    assert.ok((await hud.getAttribute('aria-label')).includes(display + (standard ? '/saat' : '/dk')))
    await page.evaluate(() => window.__payitahtQa.panel('forest'))
    const register = page.locator('.island-register')
    await register.getByText(standard ? '3 / saat' : '12 / dk', {exact:true}).first().waitFor()
    await register.getByText('Üretim hesabı ve işletme',{exact:true}).tap()
    await register.getByText(standard ? 'Her oduncu şehir çarpanlarından önce saatte 1 kereste keser.' : 'Her oduncu şehir çarpanlarından önce dakikada 4 kereste keser.',{exact:false}).waitFor()
    if (!standard) {
      assert.equal((await saved()).progressionPace, undefined)
      console.log(width,'existing save retains minute display and no profile marker')
      return
    }
    if (width===390 && process.env.HOURLY_SCREENSHOT) await page.screenshot({path:process.env.HOURLY_SCREENSHOT})
    await page.evaluate(() => window.__payitahtQa.buildingPreview('divan'))
    await page.getByText('7 dk 38 sn',{exact:true}).waitFor()
    if (width===390 && process.env.STANDARD_SCREENSHOT) await page.screenshot({path:process.env.STANDARD_SCREENSHOT})
    await page.getByRole('button',{name:/Yükselt · Sv. 2/}).tap()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities[0].game.queue.length===1,SAVE_KEY)
    assert.equal((await saved()).queue[0].end-(await saved()).queue[0].start,458000)
    await page.evaluate(() => window.__payitahtQa.panel('research'))
    await page.getByText('Puanla açılır',{exact:true}).first().waitFor()
    await page.getByText(/\+4 ilim \/ saat/).first().waitFor()
    const detail = page.getByRole('article',{name:'Usta Elleri araştırması'})
    await detail.getByRole('button',{name:'Araştır',exact:true}).tap()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities[0].game.research.includes('tools'), SAVE_KEY)
    await page.getByText('Sonraki teknolojiler ve keşfedilenler',{exact:true}).first().tap()
    await page.getByRole('button',{name:/Usta Elleri.*Keşfedildi/}).waitFor()
    const after = await saved()
    assert.equal(after.study,null)
    assert.ok(after.research.includes('tools'))
    assert.equal(Math.floor(after.resources.knowledge),10)
    console.log(width,'Town Hall exact timer, hourly research, no double countdown')
  } finally { await context.close() }
}
async function main() {
  const browser = await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try { for (const width of [360,390,430]) await check(browser,width); await check(browser,390,false) } finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})
