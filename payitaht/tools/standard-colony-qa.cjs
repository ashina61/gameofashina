/** Phone-width route launch and real local-save continuation, without QA navigation hooks. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { colonyVoyageDuration, initialEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, SAVE_KEY } = require('./lib/qa.cjs')
const time = Date.UTC(2026, 11, 10, 8)
async function check(browser, width) {
  const context = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
  try {
    const page = await context.newPage()
    await page.clock.install({time})
    const e = initialEmpire(time,'standard-1x'), g = e.cities[0].game
    g.research.push('pusula','genisleme')
    g.buildings.divan = 4; g.buildings.saray = 2; g.placement.saray = 3
    g.buildings.liman = 1; g.placement.liman = 25
    g.resources.gold = 3000; g.resources.wood = 3000; g.army.nakliye = 4
    await seedSave(page,e); await skipGuide(context)
    await page.goto(qaOrigin()); await enterGame(page)
    await page.getByRole('button',{name:'Harita',exact:true}).tap()
    const atlas = page.getByRole('dialog',{name:'Dünya haritası',exact:true}), select = atlas.getByLabel('Ada seç',{exact:true})
    await select.selectOption('zeytin')
    await atlas.getByText('Koloni rotası',{exact:true}).waitFor()
    await atlas.getByText(/3 gemi varışa kadar ayrılır/).waitFor()
    await atlas.getByRole('button',{name:'Koloni seferine çık',exact:true}).tap()
    const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).colonyVoyage,SAVE_KEY)
    const sailed = await state(), voyage = sailed.colonyVoyage
    assert.equal(sailed.cities.length,1)
    assert.equal(voyage.eta - voyage.departAt,colonyVoyageDuration(e,'zeytin'))
    assert.ok(sailed.cities[0].game.resources.wood >= 1500 && sailed.cities[0].game.resources.wood < 1501)
    await atlas.getByText(/Koloni gemileri yolda ·/).waitFor()
    if(width===390 && process.env.VOYAGE_SCREENSHOT) { await page.clock.runFor(4200); await page.screenshot({path:process.env.VOYAGE_SCREENSHOT}) }
    await select.selectOption('akcam')
    assert.equal(await atlas.getByRole('button',{name:'Koloni seferine çık',exact:true}).isDisabled(),true)
    assert.equal((await state()).colonyVoyage.islandId,'zeytin')
    await page.close()
    const reopened = await context.newPage()
    await reopened.clock.install({time:voyage.eta + 1000})
    await reopened.goto(qaOrigin()); await enterGame(reopened)
    await reopened.waitForFunction(key => JSON.parse(localStorage.getItem(key)).cities.length===2,SAVE_KEY)
    const landed = await reopened.evaluate(key => JSON.parse(localStorage.getItem(key)),SAVE_KEY)
    assert.equal(landed.colonyVoyage,undefined)
    assert.equal(landed.cities[1].islandId,'zeytin')
    assert.equal(landed.cities[0].game.army.nakliye,4)
    assert.equal(landed.activeCityId,'city-1')
    console.log(width,'funded convoy, repeat blocked, real offline save lands once')
  } finally { await context.close() }
}
;(async()=> {
  const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try { for(const w of [360,390,430]) await check(b,w) } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
