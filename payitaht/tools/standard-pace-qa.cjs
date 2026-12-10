/** Real mobile player-facing estimates and persisted commands for the isolated 1× build. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor } = require('../lib/game/engine.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, SAVE_KEY } = require('./lib/qa.cjs')
async function check(browser, width) {
  const context = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const page = await context.newPage(), now = Date.UTC(2026,11,10)
    const initial = initialEmpire(now, 'standard-1x'), g = initial.cities[0].game
    g.buildings.medrese = 1
    g.placement.medrese = freePlotsFor(g,'medrese')[0]
    g.workers.medrese = 4
    await page.clock.install({time:now})
    await seedSave(page, initial)
    await page.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
    await skipGuide(context)
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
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
  try { for (const width of [360,390,430]) await check(browser,width) } finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})
