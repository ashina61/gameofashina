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
    // A real countdown is useful only once all non-point requirements are met.
    await page.getByRole('button',{name:/Ambar Nizamı/}).first().tap()
    const ambar = page.getByRole('article',{name:'Ambar Nizamı araştırması'})
    await ambar.getByText(/Yeterli ilim ~8 sa .+ dk sonra/).waitFor()
    assert.equal(await ambar.getByRole('button',{name:'Araştır',exact:true}).isDisabled(),true)
    if (width===390 && process.env.RESEARCH_WAIT_SCREENSHOT) await page.screenshot({path:process.env.RESEARCH_WAIT_SCREENSHOT})
    await page.getByRole('tab',{name:'Denizcilik'}).tap()
    const pusula = page.getByRole('article',{name:'Pusula araştırması'})
    await pusula.getByText('Medrese 2. seviye gerekli.',{exact:true}).waitFor()
    assert.equal(await pusula.locator('.rs-when').count(),0)
    assert.equal((await saved()).stats.researched,after.stats.researched)

    if (width === 390 && process.env.STANDARD_FOREST_TIMER === '1') {
      await page.evaluate(() => window.__payitahtQa.panel('forest'))
      await page.getByRole('tab',{name:'Gelişim',exact:true}).tap()
      await page.getByText('0 / 499',{exact:true}).waitFor()
      await page.getByRole('button',{name:'500 kereste bağışla',exact:true}).tap()
      await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities[0].game.forest.upgradeEnd,SAVE_KEY)
      const pending = (await saved()).forest
      assert.equal(pending.level,1)
      assert.equal(pending.wood,1)
      assert.ok(pending.upgradeEnd - now >= 1457000)
      await page.getByText(/24 dk.*sn kaldı/).waitFor()
      if (process.env.FOREST_TIMER_SCREENSHOT) {
        await page.clock.runFor(4200)
        await page.screenshot({path:process.env.FOREST_TIMER_SCREENSHOT})
      }
      await page.close()
      const reopened = await context.newPage()
      await reopened.clock.install({time:pending.upgradeEnd + 1000})
      await reopened.goto(qaOrigin(), {waitUntil:'domcontentloaded'})
      await enterGame(reopened)
      await reopened.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities[0].game.forest.level===2,SAVE_KEY)
      const settled = await reopened.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game.forest,SAVE_KEY)
      assert.equal(settled.upgradeEnd,undefined)
      assert.equal(settled.wood,1)
      console.log(width,'forest price/timer and one completion after reload')
    }
    console.log(width,'Town Hall exact timer, hourly research, no double countdown')
  } finally { await context.close() }
}
async function budget(browser, width) {
  const context = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const page = await context.newPage(), now = Date.UTC(2026,11,10)
    const e=initialEmpire(now,'standard-1x'), g=e.cities[0].game
    g.buildings.divan=3; g.buildings.medrese=3; g.placement.medrese=freePlotsFor(g,'medrese')[0]
    g.resources.gold=0; g.resources.knowledge=0
    g.workers.medrese=45; g.workers.kereste=10;g.mine.miners=30;g.forest.workers=30;g.army.mizrakci=20
    assert.equal(rates(g).knowledge,0)
    await page.clock.install({time:now})
    await seedSave(page,e)
    await page.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
    await skipGuide(context)
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
    await page.evaluate(() => window.__payitahtQa.panel('research'))
    const detail=page.getByRole('article',{name:'Usta Elleri araştırması'})
    await detail.getByText('Âlim maaşları karşılanmıyor. İlim birikmesi için akçe geliri artırılmalı.',{exact:true}).waitFor()
    assert.equal(await detail.getByRole('button',{name:'Araştır',exact:true}).isDisabled(),true)
    await page.getByText('Âlimler ve maaşlar',{exact:true}).first().tap()
    await page.getByText('Akçe tükenince ilim üretimi, şehrin karşılayabildiği âlim maaşına göre azalır.',{exact:true}).waitFor()
    assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game.resources.knowledge,SAVE_KEY),0)
    if (width===390 && process.env.RESEARCH_BUDGET_SCREENSHOT) await page.screenshot({path:process.env.RESEARCH_BUDGET_SCREENSHOT})
    console.log(width,'unpayable science shows a budget blocker rather than a false countdown')
  } finally { await context.close() }
}
async function advancedCost(browser, width, standard) {
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const page=await context.newPage(),now=Date.UTC(2026,11,10)
    const e=initialEmpire(now,standard ? 'standard-1x' : undefined),g=e.cities[0].game
    g.buildings.divan=7;g.buildings.medrese=8;g.placement.medrese=freePlotsFor(g,'medrese')[0]
    g.workers.medrese=10;g.resources.knowledge=1000;g.research.push('celik')
    await page.clock.install({time:now})
    await seedSave(page,e)
    await page.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
    await skipGuide(context)
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
    await page.evaluate(() => window.__payitahtQa.panel('research'))
    await page.getByRole('tab',{name:/Asker/}).tap()
    await page.getByRole('button',{name:/Barut Ustalığı/}).tap()
    const def=page.getByRole('article',{name:'Barut Ustalığı araştırması'})
    await def.getByText(standard ? '2.800 ilim' : '490 ilim',{exact:true}).waitFor()
    assert.equal(await def.getByRole('button',{name:'Araştır',exact:true}).isDisabled(),standard)
    if (standard) await def.getByText(/Yeterli ilim ~7 g 12 sa sonra/).waitFor()
    if (standard && width===390 && process.env.RESEARCH_LATE_SCREENSHOT) {
      await page.clock.runFor(800); await page.waitForTimeout(350)
      await page.screenshot({path:process.env.RESEARCH_LATE_SCREENSHOT})
    }
    const saved=await page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
    assert.equal(Math.floor(saved.resources.knowledge),1000)
    assert.equal(saved.study,null)
    console.log(width,standard ? 'advanced 1× estimate and debit threshold' : 'legacy advanced price preserved')
  } finally { await context.close() }
}
async function main() {
  const browser = await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try { for (const width of [360,390,430]) await check(browser,width); await check(browser,390,false); for (const width of [360,390,430]) await budget(browser,width); for (const width of [360,390,430]) await advancedCost(browser,width,true); await advancedCost(browser,390,false) } finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})
