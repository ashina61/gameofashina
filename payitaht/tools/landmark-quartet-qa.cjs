// Real Phaser scenes, one scale/camera for each before/after comparison.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const { chromium }=require('playwright')
const { initialEmpire }=require('../lib/game/empire.ts')
const { OBJECTIVES }=require('../lib/game/engine.ts')
const { cityBuildingImage,parcelPlot }=require('../lib/game/city-map/parcel-city.ts')
const { SAVE_KEY,seedSave,skipGuide,enterGame,qaOrigin }=require('./lib/qa.cjs')
const plots=[['cami',3],['medrese',8],['muze',9],['hamam',6],['kisla',2],['korsan_kalesi',28]]
const ext=(a,k)=>[Math.min(...a.map(p=>p[k])),Math.max(...a.map(p=>p[k]))]
const span=(a,k)=>{const [min,max]=ext(a,k);return Math.round(max-min)}
const expectedIds=['cami','medrese','muze','korsan_kalesi']
const output=process.env.LANDMARK_QUARTET_OUT
const baseline=process.env.LANDMARK_QUARTET_BASELINE==='1'

async function run(browser,width,level){
 const e=initialEmpire(Date.now()), g=e.cities[0].game
 g.buildings.divan=30;g.claimed=OBJECTIVES.map(o=>o.id)
 for(const id of Object.keys(g.buildings))if(id!=='divan'){g.buildings[id]=0;g.placement[id]=null}
 for(const [id,index] of plots){g.placement[id]=width===390&&id==='korsan_kalesi'?27:index;g.buildings[id]=id==='korsan_kalesi'?3:level}
 const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
 try{
  await skipGuide(context);await seedSave(context,e)
  await context.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
  const page=await context.newPage(),loads=new Set(),errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('response',r=>{const path=new URL(r.url()).pathname;if(r.ok())loads.add(path);else if(path.includes('/images/game/'))errors.push(path)})
  await page.goto(qaOrigin('LANDMARK_QUARTET_URL'),{waitUntil:'domcontentloaded'})
  await enterGame(page)
  await page.waitForFunction(plots=>plots.every(([id,index])=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').some(p=>p.id===id&&p.index===index)),plots)
  const pieces=JSON.parse(await page.locator('html').getAttribute('data-parcel-review'))
  const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
  assert.equal(saved.placement.korsan_kalesi,28,'legacy city keeps its castle on the islet')
  assert.equal(saved.buildings.korsan_kalesi,3)
  const dims={}
  const camera=detail=>page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),detail)
  if(output){
   await camera({x:1250,y:920,zoom:.45});await page.waitForTimeout(250)
   await page.screenshot({path:`${output}/city-${width}-${level}.png`})
   await camera({x:2835,y:1765,zoom:1.1});await page.waitForTimeout(250)
   await page.screenshot({path:`${output}/islet-${width}.png`})
  }
  for(const id of expectedIds){
   const info=pieces.find(p=>p.id===id), islet=id==='korsan_kalesi'
   const [lx,rx]=ext(info.ground,'x'),[ty,by]=ext(info.ground,'y')
   dims[id]=[span(info.outline,'x'),span(info.outline,'y'),span(info.ground,'x')]
   const art=cityBuildingImage(id,islet?3:level)
   if(!baseline)assert.ok([...loads].some(p=>p.endsWith(art)),art)
   // Aim the camera at the ground, not empty space between towers or roofs.
   const plot=parcelPlot(info.index).center
   const aim=islet?plot:{x:(lx+rx)/2,y:(ty+by)/2}
   await camera({...aim,zoom:1.25});await page.waitForTimeout(150)
   const point=await page.evaluate(({x,y})=>{
    const cam=JSON.parse(document.documentElement.dataset.parcelCamera)
    const top=document.querySelector('.ika-top').getBoundingClientRect().bottom
    const bottom=document.querySelector('.ika-nav').getBoundingClientRect().top
    return {x:innerWidth/2+(x-cam.x)*cam.zoom,y:(top+bottom)/2+(y-cam.y)*cam.zoom}
   },aim)
   await page.touchscreen.tap(point.x,point.y)
   const inspector=page.locator(`.building-inspector[data-building="${id}"]`)
   await inspector.waitFor()
   if(!baseline&&id==='medrese')await inspector.getByText('Yapı bilgisi',{exact:true}).click()
   if(!baseline)await inspector.locator(`img[src$="${art}"]`).first().waitFor()
   await page.getByRole('button',{name:'Binayı kapat',exact:true}).click()
  }
  if(!baseline){
   assert.ok(dims.cami[0]>=[145,165,185][[1,10,20].indexOf(level)],JSON.stringify(dims))
   assert.ok(dims.korsan_kalesi[0]>=195,JSON.stringify(dims))
  }
  assert.deepEqual(errors,[])
  console.log(width,level,JSON.stringify(dims))
 }finally{await context.close()}
}
async function main(){
 if(output)await fs.mkdir(output,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{for(const [w,l] of [[360,1],[390,10],[430,20]])await run(b,w,l)}
 finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
