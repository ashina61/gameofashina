const assert=require('node:assert/strict')
const { chromium }=require('playwright')
const { SAVE_KEY, seedSave, skipGuide, enterGame, qaOrigin }=require('./lib/qa.cjs')
const { initialEmpire, advanceEmpire, parseEmpire }=require('../lib/game/empire.ts')
const { OBJECTIVES, freePlotsFor }=require('../lib/game/engine.ts')
const { RIVALS, rivalById, rivalState, world }=require('../lib/game/rivals.ts')
const START=Date.UTC(2026,11,1), HOUR=3600_000
function naturalOffer(style,treaty){
 let e=initialEmpire(START,'standard-1x')
 const g=e.cities[0].game
 g.buildings.divan=8;g.buildings.muze=3;g.placement.muze=freePlotsFor(g,'muze')[0]
 g.buildings.elcilik=1;g.placement.elcilik=freePlotsFor(g,'elcilik')[0]
 g.research.push('kultur');g.resources.wood=2200;g.luxury.mermer=1200;g.luxury.kukurt=800
 g.workers.kereste=0;g.forest.workers=0;g.claimed=OBJECTIVES.map(x=>x.id)
 world(e)
 for(const r of RIVALS)rivalState(e,r.id).relation=42
 for(let i=1;i<=336;i++){
  const at=START+i*HOUR
  e=advanceEmpire(e,at)
  const p=e.world.proposals?.find(p=>p.treaty===treaty&&rivalById(p.rivalId).style===style)
  if(p)return{e:parseEmpire(JSON.stringify(e)),p,at}
 }
 throw Error('Expected natural game offer '+style)
}
async function check(browser,width,style,treaty){
 const {e,p,at}=naturalOffer(style,treaty),r=rivalById(p.rivalId)
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
 try{
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await skipGuide(context);await seedSave(page,e)
  await page.addInitScript(t=>{Date.now=()=>t;localStorage.setItem('payitaht-qa','1')},at)
  await page.goto(qaOrigin());await enterGame(page)
  await page.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important}'})
  const book=page.getByRole('button',{name:/Diplomasi danışmanı/})
  await book.tap()
  await page.getByRole('tab',{name:/^Teklifler/}).tap()
  const card=page.locator('.proposal-card').filter({has:page.getByRole('button',{name:r.city+' hükümdarını aç',exact:true})})
  await card.getByText('“'+p.text+'”',{exact:true}).waitFor()
  const take=card.getByRole('button',{name:'İmzala',exact:true}),decline=card.getByRole('button',{name:'Geri çevir',exact:true})
  for(const b of [take,decline]){
   const rect=await b.boundingBox()
   assert.ok(rect&&rect.height>=44&&rect.x>=0&&rect.x+rect.width<=width+1)
  }
  assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  const snap=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
  const before=await snap()
  assert.ok(!before.world.rivals[r.id].treaties.includes(treaty))
  assert.deepEqual(before.world.deliveries,[])
  if(width===390&&style==='tuccar'&&process.env.RIVAL_PROFILE_SCREENSHOT){
   await card.evaluate(el=>{const scroll=el.closest('.bp-scroll');if(scroll)scroll.scrollTop+=el.getBoundingClientRect().top-scroll.getBoundingClientRect().top-8})
   await page.screenshot({path:process.env.RIVAL_PROFILE_SCREENSHOT})
  }
  await take.tap()
  await page.waitForFunction(([key,id,kind])=>JSON.parse(localStorage.getItem(key)).world.rivals[id].treaties.includes(kind),[SAVE_KEY,r.id,treaty])
  const after=await snap()
  assert.equal(after.world.proposals?.some(x=>x.id===p.id)??false,false)
  assert.equal(after.cities[0].game.resources.gold,before.cities[0].game.resources.gold)
  assert.deepEqual(errors,[])
  console.log(width,style,r.city,treaty,'actual offer → explicit signature, no fee')
 }finally{await context.close()}
}
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{await check(b,360,'alim','kultur');await check(b,390,'tuccar','ticaret');await check(b,430,'savasci','baris');await check(b,390,'denizci','ticaret')}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
