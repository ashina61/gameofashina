// Static export: each of the four real queue completions swaps the texture
// on the same city parcel. The gallery resolves all five mobile sprites.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {OBJECTIVES}=require('../lib/game/engine.ts')
const {cityBuildingImage,parcelPlot}=require('../lib/game/city-map/parcel-city.ts')
const {SAVE_KEY,qaOrigin,seedSave,skipGuide,enterGame}=require('./lib/qa.cjs')
const out=process.env.CIVIC_GROWTH_QA_OUT

async function check(browser,{id,level,width,facing,index}){
 const time=Date.now(), seed=initialEmpire(time)
 if(id==='valilik'||id==='camci'){
  const colony=structuredClone(seed.cities[0].game)
  colony.mine.specialty='kristal';seed.activeCityId='city-2'
  seed.cities.push({id:'city-2',islandId:'akcam',name:'Kristalhisar',game:colony});seed.nextId=3
 }
 const active=seed.cities.find(city=>city.id===seed.activeCityId)
 const s=active.game
 s.buildings[id]=level-1;s.buildings.divan=30;s.placement[id]=index;s.flips=facing==='right'?[id]:[]
 s.claimed=OBJECTIVES.map(o=>o.id)
 s.queue=[{id,kind:'build',start:time-2000,end:time+90000}]
 const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'})
 try{
  await skipGuide(ctx);await seedSave(ctx,seed)
  await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
  const page=await ctx.newPage(), loads=new Set(),failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  page.on('response',r=>{const p=new URL(r.url()).pathname;if(r.ok())loads.add(p);else if(p.includes('/images/game/'))failures.push(p)})
  const initialArt=cityBuildingImage(id,level-1), finalArt=cityBuildingImage(id,level)
  const hasLoaded=file=>[...loads].some(p=>p.endsWith(file))
  await page.clock.install({time})
  await page.goto(qaOrigin('CIVIC_GROWTH_QA_URL'),{waitUntil:'domcontentloaded',timeout:60000})
  await enterGame(page)
  const read=()=>page.evaluate(id=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').find(p=>p.id===id),id)
  await page.waitForFunction(id=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').some(p=>p.id===id),id)
  const before=await read()
  assert.equal(before.index,index);assert.ok(hasLoaded(initialArt))
  // The active queue's thumb can request its immediate next stage. Unqueued
  // art must stay lazy and the city should still show the current contour.
  for(const later of [5,10,15,20].filter(n=>n>level)){
   assert.equal(hasLoaded(cityBuildingImage(id,later)),false,'unqueued growth stage downloaded on city entry')
  }
  await page.clock.fastForward(91000)
  await page.waitForFunction(({id,key,level,cityId})=>JSON.parse(localStorage.getItem(key)).cities.find(c=>c.id===cityId).game.buildings[id]===level,{id,key:SAVE_KEY,level,cityId:active.id})
  await page.waitForFunction(({id,outline})=>{
   const b=JSON.parse(document.documentElement.dataset.parcelReview??'[]').find(p=>p.id===id)
   return b&&JSON.stringify(b.outline)!==outline
  },{id,outline:JSON.stringify(before.outline)})
  assert.equal((await read()).index,index);assert.ok(hasLoaded(finalArt))
  const {x,y}=parcelPlot(index).center
  await page.evaluate(({x,y})=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail:{x,y,zoom:1.25}})),{x,y})
  await page.clock.runFor(220)
  if(out)await page.screenshot({path:`${out}/${id}-city-${level}-${width}.png`})
  const band=await page.evaluate(()=>({top:document.querySelector('.ika-top').getBoundingClientRect().bottom,bottom:document.querySelector('.ika-nav').getBoundingClientRect().top}))
  await page.touchscreen.tap(width/2,(band.top+band.bottom)/2)
  await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
  await page.getByRole('button',{name:'Yapıyı yönet',exact:true}).click()
  const tab=page.getByRole('tab',{name:'Gelişim',exact:true})
  if(await tab.isVisible())await tab.click()
  await page.getByText(/^Görsel gelişim/).click()
  const stages=page.getByRole('list',{name:'Binanın beş görünümü'})
  assert.equal(await stages.locator('img').count(),5)
  assert.match(await stages.locator('[aria-current=step]').innerText(),new RegExp(`Seviye ${level}`))
  await stages.locator('img').last().scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>[...document.querySelectorAll('[aria-label="Binanın beş görünümü"] img')].every(e=>e.complete&&e.naturalWidth>0))
  if(out)await page.screenshot({path:`${out}/${id}-panel-${level}-${width}.png`})
  assert.deepEqual(failures,[])
  console.log(`${id}: ${level-1} → ${level}, ${width}px ${facing}, fixed parcel ${index}`)
 }finally{await ctx.close()}
}

async function main(){
 if(out)await fs.mkdir(out,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try {
  const widths=[360,390,390,430], indices=[3,7,13,17]
  for(const id of process.env.CIVIC_GROWTH_QA_ID ? [process.env.CIVIC_GROWTH_QA_ID] : ['saray','valilik'])for(const [i,level] of [5,10,15,20].entries()){
   await check(b,{id,level,width:widths[i],facing:i%2?'right':'left',index:indices[i]})
  }
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
