const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const { skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const now = Date.UTC(2026, 10, 27, 18)
const seed = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', '-e', `
const {initialEmpire,parseEmpire}=require('./lib/game/empire.ts');
const {freePlotsFor,OBJECTIVES,capacity}=require('./lib/game/engine.ts');
const e=initialEmpire(${now}),g=e.cities[0].game;
for(const [id,n] of [['divan',10],['ambar',10],['ticaret_merkezi',2],['liman',2]]){g.buildings[id]=n;if(g.placement[id]===null)g.placement[id]=freePlotsFor(g,id)[0];}
g.resources.gold=8000;g.resources.wood=8000;g.army.nakliye=2;
g.luxury={mermer:5000,kristal:5000,kahve:5000,kukurt:5000};g.claimed=OBJECTIVES.map(o=>o.id);
const {postOffer}=require('./lib/game/rivals.ts');const posted=postOffer(e,'wood',200,100,${now}-1);if(posted.error)throw Error(posted.error);posted.empire.cities[0].game.resources.wood=capacity(posted.empire.cities[0].game);console.log(JSON.stringify(parseEmpire(JSON.stringify(posted.empire))));`]).toString())
async function main() {
 await fs.mkdir('visual-review/refund', {recursive:true})
 const report=[]
 for(const width of [360,390,430]) {
  const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox']})
  try {
   const context=await browser.newContext({viewport:{width,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'})
   await skipGuide(context);await seedSave(context,seed)
   await context.addInitScript(t=>{Date.now=()=>t;localStorage.setItem('payitaht-qa','1')},now)
   const page=await context.newPage(),errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.goto(qaOrigin());await page.getByRole('button',{name:'Devam et',exact:true}).click()
   await page.waitForFunction(()=>window.__payitahtQa)
   await page.evaluate(()=>window.__payitahtQa.building('ticaret_merkezi'))
   await page.getByRole('button',{name:'Tekliflerin',exact:true}).click()
   const offerId=seed.world.offers[0].id
   const row=page.locator(`.own-offer[data-offer="${offerId}"]`)
   const withdraw=row.getByRole('button',{name:'Geri çek',exact:true})
   assert(await withdraw.isDisabled())
   assert.match(await row.innerText(),/200 birim daha yer aç/)
   await row.scrollIntoViewIfNeeded()
   const fits=await row.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})
   assert(fits)
   await page.screenshot({path:`visual-review/refund/blocked-${width}.png`})
   await page.getByRole('button',{name:'Teklif ver',exact:true}).click()
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('payitaht-adalari-v1')).world.offers.length===2)
   assert(await withdraw.isEnabled())
   await withdraw.click()
   await page.waitForFunction(id=>!JSON.parse(localStorage.getItem('payitaht-adalari-v1')).world.offers.some(o=>o.id===id),offerId)
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('payitaht-adalari-v1')))
   assert.equal(saved.cities[0].game.resources.wood,seed.cities[0].game.resources.wood-500+200)
   assert.deepEqual(errors,[])
   report.push({width,passed:true,refundPreserved:true})
  }finally{await browser.close()}
 }
 await fs.writeFile('visual-review/refund/report.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify(report))
}
main().catch(e=>{console.error(e);process.exitCode=1})
