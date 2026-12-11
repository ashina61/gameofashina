/** Test the real Nakliye decision in one legacy and three phone widths. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { capacity, freePlotsFor, initialGame } = require('../lib/game/engine.ts')
const { cargoPlan } = require('../lib/game/cargo-plan.ts')
const { qaOrigin, enterGame, skipGuide, seedSave, SAVE_KEY } = require('./lib/qa.cjs')
const now=Date.UTC(2026,11,11,8)
async function check(browser,width,pace) {
  const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
  try {
    const p=await c.newPage(), e=initialEmpire(now,pace), home=e.cities[0], g=home.game
    g.buildings.divan=5;g.buildings.liman=2;g.placement.liman=freePlotsFor(g,'liman')[0]
    g.luxury.mermer=2000;g.army.nakliye=5;g.workers.kereste=0;g.forest.workers=0
    const b=initialGame(now,pace), d=initialGame(now,pace)
    b.buildings.divan=5;b.luxury.mermer=10;b.resources.wood=capacity(b)-20;b.workers.kereste=0;b.forest.workers=0
    e.cities.push({id:'city-2',islandId:'zeytin',name:'Zeytin İskelesi',game:b},{id:'city-3',islandId:'akcam',name:'Akçam Limanı',game:d})
    e.shipments.push({id:'incoming',from:'city-3',to:'city-2',resource:'mermer',ships:1,amount:35,eta:now+7200_000})
    await p.clock.install({time:now})
    await skipGuide(c);await seedSave(p,e)
    await p.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    await p.goto(qaOrigin());await enterGame(p)
    await p.addStyleTag({content:'html{font-size:130%!important}'})
    await p.waitForFunction(()=>!!window.__payitahtQa)
    await p.evaluate(()=>window.__payitahtQa.panel('cities'))
    await p.getByRole('tab',{name:'Nakliye',exact:true}).tap()
    const input=p.getByLabel('Yük miktarı'), dest=p.getByLabel('Varış şehri'), good=p.getByLabel('Taşınacak kaynak')
    const status=p.getByRole('region',{name:'Varış ambarı'}), room=p.locator('#cargo-room'), fill=p.getByRole('button',{name:'Sığan yükü yaz',exact:true}), send=p.getByRole('button',{name:'Gemileri gönder',exact:true})
    const save=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
    const before=await save()
    assert.equal(await fill.isDisabled(),true)
    await dest.selectOption('city-2')
    await input.fill('100')
    assert.match(await room.innerText(),/limanda bekleyebilir/)
    await fill.tap()
    assert.equal(await input.inputValue(),'20')
    assert.doesNotMatch(await room.innerText(),/limanda bekleyebilir/)
    await good.selectOption('mermer')
    const wanted=cargoPlan(e,'city-2','mermer').suggested
    assert.ok(wanted>0)
    assert.match(await room.innerText(),/35 yoldaki yük/)
    assert.match(await status.innerText(),/Divanhane açığı/)
    const suggested=p.getByRole('button',{name:/Önerilen yükü yaz/})
    await suggested.tap()
    assert.equal(await input.inputValue(),String(wanted))
    assert.equal(await send.isEnabled(),true)
    for (const action of [suggested,send,fill]) {
      const box=await action.boundingBox()
      assert.ok(box && box.height>=44 && box.x>=-1 && box.x+box.width<=width+1, JSON.stringify(box))
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
    const afterPreview=await save()
    assert.deepEqual(afterPreview.shipments,before.shipments)
    assert.deepEqual(afterPreview.cities.map(city=>city.game.luxury),before.cities.map(city=>city.game.luxury))
    assert.deepEqual(afterPreview.cities.map(city=>city.game.army),before.cities.map(city=>city.game.army))
    if(width===390 && process.env.CARGO_PLAN_SCREENSHOT) {
      await status.scrollIntoViewIfNeeded()
      await p.screenshot({path:process.env.CARGO_PLAN_SCREENSHOT})
    }
    await send.tap()
    await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).shipments.length===2,SAVE_KEY)
    const after=await save()
    const sent=after.shipments.find(s=>s.from===home.id)
    assert.equal(sent.amount,wanted)
    assert.equal(sent.resource,'mermer')
    assert.equal(after.cities[0].game.luxury.mermer,before.cities[0].game.luxury.mermer-wanted)
    assert.equal(after.cities[1].game.luxury.mermer,before.cities[1].game.luxury.mermer)
    assert.equal(typeof sent.loadedAt,pace==='standard-1x'?'number':'undefined')
    console.log(width,pace??'legacy','destination room, pending cargo, prefill without spending, exact send',wanted)
  } finally {await c.close()}
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{for(const width of [360,390,430])await check(browser,width,'standard-1x');await check(browser,390)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
