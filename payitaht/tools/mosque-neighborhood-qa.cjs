// Read actual Phaser cutouts at the same camera scale with no name labels.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {OBJECTIVES}=require('../lib/game/engine.ts')
const {cityBuildingImage,parcelPlot}=require('../lib/game/city-map/parcel-city.ts')
const {enterGame,skipGuide,seedSave,qaOrigin}=require('./lib/qa.cjs')
const fixtures=[['cami',3],['medrese',8],['kisla',2],['hamam',9]]
const span=(points,key)=>Math.max(...points.map(p=>p[key]))-Math.min(...points.map(p=>p[key]))

async function run(browser,width,level){
 const seed=initialEmpire(Date.now()), g=seed.cities[0].game
 g.buildings.divan=20;g.claimed=OBJECTIVES.map(o=>o.id)
 for(const id of Object.keys(g.buildings))if(id!=='divan'){g.placement[id]=null;g.buildings[id]=0}
 for(const [id,index] of fixtures){g.placement[id]=index;g.buildings[id]=level}
 const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
 try{
  await skipGuide(ctx);await seedSave(ctx,seed)
  await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
  const page=await ctx.newPage(),loads=new Set(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{const path=new URL(r.url()).pathname;if(r.ok())loads.add(path);else if(path.includes('/images/game/'))errors.push(path)})
  await page.goto(qaOrigin('MOSQUE_NEIGHBORHOOD_QA_URL'),{waitUntil:'domcontentloaded'})
  await enterGame(page)
  await page.waitForFunction(fixtures=>fixtures.every(([id,index])=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').some(p=>p.id===id&&p.index===index)),fixtures)
  const reviews=JSON.parse(await page.locator('html').getAttribute('data-parcel-review'))
  const widths=Object.fromEntries(fixtures.map(([id])=>[id,Math.round(span(reviews.find(p=>p.id===id).outline,'x'))]))
  if(!process.env.MOSQUE_NEIGHBORHOOD_BASELINE){
   assert.ok([...loads].some(path=>path.endsWith(cityBuildingImage('cami',level))), 'expected city texture')
   // Calibrated in world pixels for the fixed Cami parcel and camera.
   // Hamam has its own progression; changing its silhouette cannot resize Cami.
   const [min,max]={1:[161,163],5:[187,189],20:[194,201]}[level]
   assert.ok(widths.cami>=min && widths.cami<=max, JSON.stringify(widths))
  }
  const move=detail=>page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),detail)
  await move({x:1250,y:930,zoom:.42})
  if(process.env.MOSQUE_NEIGHBORHOOD_OUT){
   await page.waitForTimeout(200)
   await page.screenshot({path:`${process.env.MOSQUE_NEIGHBORHOOD_OUT}/mosque-${level}-${width}.png`})
  }
  const {x,y}=parcelPlot(3).center
  await move({x,y,zoom:1.15})
  // The render loop publishes the applied camera. Tapping the old viewport
  // centre immediately after a zoom can still hit a different world point.
  await page.waitForFunction(()=>Math.abs(JSON.parse(document.documentElement.dataset.parcelCamera??'{}').zoom-1.15)<.001)
  const hit=await page.evaluate(({x,y})=>{
   const camera=JSON.parse(document.documentElement.dataset.parcelCamera)
   const top=document.querySelector('.ika-top').getBoundingClientRect().bottom
   const bottom=document.querySelector('.ika-nav').getBoundingClientRect().top
   return {x:innerWidth/2+(x-camera.x)*camera.zoom,y:(top+bottom)/2+(y-camera.y)*camera.zoom}
  },{x,y})
  await page.touchscreen.tap(hit.x,hit.y)
  const inspector=page.locator('.building-inspector[data-building="cami"]')
  await inspector.waitFor()
  if(!process.env.MOSQUE_NEIGHBORHOOD_BASELINE){
   await inspector.locator(`img[src$="${cityBuildingImage('cami',level)}"]`).first().waitFor()
  }
  assert.deepEqual(errors,[])
  console.log(width,level,widths)
 }finally{await ctx.close()}
}
async function main(){
 if(process.env.MOSQUE_NEIGHBORHOOD_OUT)await fs.mkdir(process.env.MOSQUE_NEIGHBORHOOD_OUT,{recursive:true})
 const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const [width,level] of [[360,1],[360,5],[390,5],[430,5],[430,20]])await run(browser,width,level)
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
