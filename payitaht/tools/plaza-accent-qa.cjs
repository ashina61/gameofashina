const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {OBJECTIVES}=require('../lib/game/engine.ts')
const {PARCEL_PLOTS}=require('../lib/game/city-map/parcel-city.ts')
const {skipGuide,seedSave,qaOrigin,enterGame,tapCityWorldPoint}=require('./lib/qa.cjs')
const out=process.env.PLAZA_QA_OUT??'visual-review/plaza'
;(async()=>{
 await fs.mkdir(out,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{for(const width of [360,390,430]){
  const e=initialEmpire(Date.now()),g=e.cities[0].game
  g.buildings.divan=10;g.claimed=OBJECTIVES.map(o=>o.id);g.buildings.medrese=5;g.placement.medrese=3
  const c=await b.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
  try{
   await skipGuide(c);await seedSave(c,e);await c.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
   const p=await c.newPage(),errors=[],requests=new Set()
   p.on('pageerror',e=>errors.push(e.message))
   p.on('response',r=>{if(r.ok())requests.add(new URL(r.url()).pathname)})
   await p.goto(qaOrigin('PLAZA_QA_URL'),{waitUntil:'domcontentloaded'})
   await enterGame(p)
   await p.waitForFunction(()=>!!document.documentElement.dataset.parcelCamera)
   await p.getByRole('button',{name:'Harita araçları',exact:true}).tap()
   await p.getByRole('button',{name:'Bina etiketlerini gizle',exact:true}).tap()
   await p.getByRole('button',{name:'Harita araçları',exact:true}).tap()
   await p.evaluate(()=>document.fonts.ready.then(()=>undefined))
   const camera=async detail=>{
    const rev=await p.evaluate(params=>{const rev=Number(document.documentElement.dataset.cityReady);document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail:params}));return rev},detail)
    await p.waitForFunction(({rev,z})=>Number(document.documentElement.dataset.cityReady)>rev&&Math.abs(JSON.parse(document.documentElement.dataset.parcelCamera).zoom-z)<.001,{rev,z:detail.zoom})
   }
   await camera({x:1735,y:970,zoom:1.2})
   assert.ok([...requests].some(p=>p.endsWith('/painted-town-v2/1-1.webp')))
   assert.ok(![...requests].some(p=>/\/(stone-bench|terracotta-pots|lavender)-sm\.webp$/.test(p)))
   await p.screenshot({path:`${out}/plaza-${width}.png`})
   const plot=PARCEL_PLOTS[3]
   await camera({...plot.center,zoom:1.2})
   await tapCityWorldPoint(p,plot.center)
   await p.locator('.building-inspector[data-building="medrese"]').waitFor()
   const roads=await p.evaluate(()=>JSON.parse(document.documentElement.dataset.entranceReview??'[]'))
   assert.ok(roads.some(r=>r.id==='medrese'&&r.plot===3))
   assert.deepEqual(errors,[])
   console.log(`${width}px: terrain composition, unchanged Medrese entrance and tap`)
  }finally{await c.close()}
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
