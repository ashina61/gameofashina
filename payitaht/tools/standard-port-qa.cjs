/** Phone-width 1× cargo loading, sailing and exact-once delivery from retained storage. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire, shipmentTiming } = require('../lib/game/empire.ts')
const { initialGame, freePlotsFor } = require('../lib/game/engine.ts')
const { qaOrigin, enterGame, skipGuide, seedSave, SAVE_KEY } = require('./lib/qa.cjs')
const now=Date.UTC(2026,11,11,8)
async function check(b,width) {
  const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
  try {
    const p=await c.newPage(), pace='standard-1x', e=initialEmpire(now,pace), g=e.cities[0].game
    g.buildings.divan=4; g.buildings.liman=1; g.placement.liman=freePlotsFor(g,'liman')[0]
    g.army.nakliye=4; g.resources.wood=2200; g.workers.kereste=0; g.forest.workers=0
    const z=initialGame(now,pace); z.workers.kereste=0; z.forest.workers=0
    e.cities.push({id:'city-2',islandId:'zeytin',name:'Zeytin İskelesi',game:z})
    const timing=shipmentTiming(e,'city-2',300)
    await p.clock.install({time:now})
    await skipGuide(c); await seedSave(p,e)
    await p.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    await p.goto(qaOrigin()); await enterGame(p)
    await p.waitForFunction(()=>!!window.__payitahtQa)
    await p.evaluate(()=>window.__payitahtQa.panel('cities'))
    await p.getByRole('tab',{name:'Nakliye',exact:true}).tap()
    await p.getByLabel('Varış şehri').selectOption('city-2')
    await p.getByLabel('Yük miktarı').fill('300')
    const send=p.getByRole('button',{name:'Gemileri gönder',exact:true})
    assert.equal(await send.isDisabled(),false)
    assert.match(await p.locator('#cargo-preview').innerText(),/toplam \(yükleme 10 dk, seyir [1-9][0-9]* dk\)/)
    await p.screenshot({path:width===390?process.env.PORT_SCREENSHOT:undefined})
    await send.tap()
    await p.getByRole('heading',{name:'Gemiler yükleniyor',exact:true}).waitFor()
    const start=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
    const s=start.shipments[0]
    assert.equal(s.eta-s.loadedAt,timing.sailingMs)
    assert.equal(start.cities[0].game.resources.wood,1900)
    assert.equal(start.cities[1].game.resources.wood,z.resources.wood)
    await p.clock.fastForward(s.loadedAt-now+1000)
    await p.getByRole('heading',{name:'Gemiler seferde',exact:true}).waitFor()
    await p.close()
    const n=await c.newPage()
    await n.clock.install({time:s.eta+1000})
    await n.goto(qaOrigin()); await enterGame(n)
    await n.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).shipments.length===0,SAVE_KEY)
    const done=await n.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
    assert.equal(done.cities[0].game.resources.wood,1900)
    assert.equal(done.cities[1].game.resources.wood,z.resources.wood+300)
    assert.equal(done.cities[0].game.army.nakliye,4)
    console.log(width,'preview, loading → sailing, stable arrival, cargo delivered exactly once',timing)
  } finally { await c.close() }
}
;(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try { for (const w of [360,390,430]) await check(b,w) } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
