const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor, OBJECTIVES } = require('../lib/game/engine.ts')
const { ROUND_MS } = require('../lib/game/battle.ts')
const now=Date.UTC(2026,11,11,8)
async function check(browser,width,standard){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
 const errors=[]
 const state=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY)
 const actual=async(at,seed)=>{
   const p=await context.newPage()
   p.on('pageerror',e=>errors.push(e.message))
   if(seed)await seedSave(p,seed)
   await p.addInitScript(time=>{Date.now=()=>time;localStorage.setItem('payitaht-qa','1')},at)
   await p.goto(qaOrigin());await enterGame(p)
   await p.waitForFunction(()=>!!window.__payitahtQa)
   await p.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important}'})
   return p
 }
 try {
   const e=initialEmpire(now,standard?'standard-1x':undefined),g=e.cities[0].game
   g.buildings.divan=5;g.buildings.konut=10;g.buildings.hamam=4;g.placement.hamam=freePlotsFor(g,'hamam')[0];g.buildings.kisla=3;g.placement.kisla=freePlotsFor(g,'kisla')[0]
   g.army.mizrakci=80;g.army.okcu=60;g.citizens=240
   g.workers.kereste=0;g.forest.workers=0;g.claimed=OBJECTIVES.map(x=>x.id)
   assert.equal(parseEmpire(JSON.stringify(e)).cities[0].game.army.okcu,60)
   await skipGuide(context)
   let p=await actual(now,e)
   const welcome=p.getByRole('dialog').filter({has:p.getByText('HOŞ GELDİN, HÜKÜMDAR',{exact:true})})
   if(await welcome.isVisible())await welcome.getByRole('button',{name:'Şehre dön',exact:true}).tap()
   await p.locator('[data-nav=island]').tap()
   await p.getByRole('button',{name:/^Dağ Hisarı, Asi Kalesi, seviye/}).tap()
   await p.getByRole('spinbutton',{name:'Mızrakçı sayısı',exact:true}).fill('80')
   await p.getByRole('spinbutton',{name:'Okçu sayısı',exact:true}).fill('60')
   await p.getByRole('button',{name:'Sefere çık',exact:true}).tap()
   await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.missions.some(m=>m.kind==='raid'),SAVE_KEY)
   const journey=(await state(p)).missions.find(m=>m.kind==='raid')
   assert.equal(journey.units.okcu,60)
   await p.close()
   p=await actual(journey.arriveAt+5000)
   const first=(await state(p)).missions.find(m=>m.id===journey.id).battle
   const ranged=first.state.rounds[0].lineupA.range.filter(s=>s.id==='okcu')
   assert.deepEqual(ranged.map(s=>s.n),[30,30])
   assert.equal(first.state.round,1)
   assert.equal(first.state.ammoA.okcu,standard?2:1)
   assert.equal(first.info.a.ammoRule,standard?'per-volley':undefined)
   if(standard&&width===390&&process.env.AMMO_SCREENSHOT){
     await p.evaluate(()=>window.__payitahtQa.panel('army'))
     const tab=p.getByRole('tab',{name:'Seferler',exact:true})
     if(await tab.count())await tab.tap()
     const row=p.locator('.mission-row').filter({hasText:'Dağ Hisarı'})
     await row.getByRole('button',{name:'İzle',exact:true}).tap()
     const note=p.getByText('Cephane: Ateş eden her birlik türü turda bir atım harcar.',{exact:true})
     await note.waitFor()
     await row.locator('.bf').evaluate(board=>{
       const scroll=board.closest('.bp-scroll')
       if(scroll)scroll.scrollTop+=board.getBoundingClientRect().top-scroll.getBoundingClientRect().top-8
     })
     const box=await note.boundingBox()
     assert.ok(box && box.y>190 && box.y+box.height<width+370)
     await p.screenshot({path:process.env.AMMO_SCREENSHOT})
   }
   await p.close()
   p=await actual(journey.arriveAt+ROUND_MS+5000)
   const second=(await state(p)).missions.find(m=>m.id===journey.id).battle
   assert.equal(second.state.round,2)
   assert.equal(second.state.ammoA.okcu,standard?1:0)
   assert.equal(second.info.a.ammoRule,first.info.a.ammoRule)
   assert.deepEqual(errors,[])
   console.log(width,standard?'1×':'legacy','real battle, two 30-archer slots; ammo after turns 1 and 2:',first.state.ammoA.okcu,second.state.ammoA.okcu)
 }finally{await context.close()}
}
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{for(const width of [360,390,430])await check(browser,width,true);await check(browser,390,false)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
