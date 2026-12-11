const assert=require('node:assert/strict')
const { chromium }=require('playwright')
const { SAVE_KEY, seedSave, skipGuide, enterGame, qaOrigin }=require('./lib/qa.cjs')
const { initialEmpire, parseEmpire }=require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor }=require('../lib/game/engine.ts')
const { rivalState }=require('../lib/game/rivals.ts')
const NOW=Date.UTC(2026,11,11,8), HOUR=3600_000, ID='r-lale'
async function check(browser,width){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
 try{
  const e=initialEmpire(NOW,'standard-1x'),g=e.cities[0].game
  g.buildings.divan=5;g.buildings.elcilik=1;g.placement.elcilik=freePlotsFor(g,'elcilik')[0]
  g.resources.gold=4200;g.workers.kereste=0;g.forest.workers=0;g.claimed=OBJECTIVES.map(x=>x.id)
  rivalState(e,ID).relation=60;rivalState(e,ID).treaties=['ticaret']
  assert.equal(parseEmpire(JSON.stringify(e)).world.rivals[ID].relation,60)
  await skipGuide(c)
  const errors=[]
  const entry=async (at,seed)=>{
   const p=await c.newPage();p.on('pageerror',x=>errors.push(x.message))
   if(seed)await seedSave(p,seed)
   await p.addInitScript(time=>{Date.now=()=>time;localStorage.setItem('payitaht-qa','1')},at)
   await p.goto(qaOrigin());await enterGame(p)
   await p.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
   if(at>NOW){
    const away=p.locator('.away[role="dialog"]')
    await away.getByRole('button',{name:'Şehre dön',exact:true}).tap()
    await away.waitFor({state:'detached'})
   }
   await p.getByRole('button',{name:/Diplomasi danışmanı/}).tap()
   await p.getByRole('tab',{name:'Hükümdarlar',exact:true}).tap()
   await p.locator('.envoy-page .rival-row').filter({hasText:'Lalezar'}).tap()
   await p.getByRole('heading',{name:/Diplomasi · ilişki/}).waitFor()
   return p
  }
  let p=await entry(NOW,e)
  const read=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY)
  const row=page=>page.getByRole('article',{name:'Ticaret anlaşması',exact:true})
  const before=await read(p)
  const dialog=p.getByRole('group',{name:'Ticaret anlaşması feshi',exact:true})
  await row(p).getByRole('button',{name:'Boz',exact:true}).tap()
  await dialog.getByText(/72 saat yeniden imzalayamazsın/).waitFor()
  assert.deepEqual((await read(p)).world.rivals[ID],before.world.rivals[ID])
  for(const label of ['Anlaşmayı boz','Vazgeç']){
   const box=await dialog.getByRole('button',{name:label,exact:true}).boundingBox()
   assert.ok(box&&box.height>=44&&box.x>=0&&box.x+box.width<=width+1,JSON.stringify(box))
  }
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  if(width===390&&process.env.TREATY_SCREENSHOT){
   await row(p).evaluate(el=>{const sc=el.closest('.bp-scroll');if(sc)sc.scrollTop+=el.getBoundingClientRect().top-sc.getBoundingClientRect().top-12})
   await p.screenshot({path:process.env.TREATY_SCREENSHOT})
  }
  await dialog.getByRole('button',{name:'Vazgeç',exact:true}).tap()
  await dialog.waitFor({state:'detached'})
  assert.deepEqual((await read(p)).world.rivals[ID],before.world.rivals[ID])
  await row(p).getByRole('button',{name:'Boz',exact:true}).tap()
  await dialog.getByRole('button',{name:'Anlaşmayı boz',exact:true}).tap()
  await row(p).getByText(/Yeniden imza için 72 sa kaldı/).waitFor()
  assert.equal(await row(p).getByRole('button',{name:'Teklif et',exact:true}).isDisabled(),true)
  const after=await read(p),r=after.world.rivals[ID]
  assert.deepEqual(r.treaties,[])
  assert.equal(r.relation,50)
  assert.equal(r.treatyHold.ticaret,NOW+72*HOUR)
  assert.equal(after.cities[0].game.resources.gold,before.cities[0].game.resources.gold)
  await p.close()
  p=await entry(NOW+24*HOUR)
  await row(p).getByText(/Yeniden imza için 48 sa kaldı/).waitFor()
  assert.ok(await row(p).getByRole('button',{name:'Teklif et',exact:true}).isDisabled())
  assert.equal(await p.getByRole('article',{name:'Barış anlaşması',exact:true}).getByRole('button',{name:'Teklif et',exact:true}).isEnabled(),true)
  assert.deepEqual(errors,[])
  console.log(width,'cancel preview, explicit confirms -10, 24h reopen shows 48h remaining, other treaty available')
 }finally {await c.close()}
}
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{for(const width of [360,390,430])await check(b,width)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
