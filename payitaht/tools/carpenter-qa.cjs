// Real city input: the new workshop and adjacent buildings remain separately tappable.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {OBJECTIVES}=require('../lib/game/engine.ts')
const {cityBuildingImage,parcelPlot}=require('../lib/game/city-map/parcel-city.ts')
const {enterGame,skipGuide,seedSave,qaOrigin}=require('./lib/qa.cjs')

async function main(){
 const root=process.env.CARPENTER_QA_OUT||'visual-review/carpenter'
 await fs.mkdir(root,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const width of [360,390,430])for(const id of [process.env.WORKSHOP_QA_ID||'marangoz']){
   const now=Date.now(), seed=initialEmpire(now)
   if(id==='camci'){
    const colony=structuredClone(seed.cities[0].game)
    colony.mine.specialty='kristal';seed.activeCityId='city-2'
    seed.cities.push({id:'city-2',islandId:'akcam',name:'Kristalhisar',game:colony});seed.nextId=3
   }
   const g=seed.cities.find(c=>c.id===seed.activeCityId).game
   g.buildings.divan=22;g.claimed=OBJECTIVES.map(o=>o.id)
   for(const id of Object.keys(g.buildings))if(id!=='divan'){g.placement[id]=null;g.buildings[id]=0}
   const set=id==='camci'?[[id,2],['gozlukcu',6],['marangoz',9],['ambar',3]]:[[id,2],['kisla',6],['medrese',9],['elcilik',3]]
   for(const [id,index] of set){g.placement[id]=index;g.buildings[id]=20}
   const ctx=await b.newContext({viewport:{width,height:820},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
   try{
    await skipGuide(ctx);await seedSave(ctx,seed)
    await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    const page=await ctx.newPage(),errors=[],loads=[]
    page.on('response',r=>{if(r.ok())loads.push(new URL(r.url()).pathname)})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(qaOrigin('CARPENTER_QA_URL'),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(entries=>entries.every(([id,index])=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').some(x=>x.id===id&&x.index===index)),set)
    if(id==='camci'){
     const tools=page.getByRole('button',{name:'Harita araçları',exact:true})
     await tools.tap()
     await page.getByRole('button',{name:'Bina etiketlerini gizle',exact:true}).tap()
     await tools.tap()
    }
    const cam=id==='camci'?{x:1175,y:710,zoom:.54}:{x:1170,y:710,zoom:.63}
    await page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),cam)
    await page.waitForTimeout(220)
    await page.screenshot({path:`${root}/${id}-city-${width}.png`})
    const band=await page.evaluate(()=>({top:document.querySelector('.ika-top').getBoundingClientRect().bottom,bottom:document.querySelector('.ika-nav').getBoundingClientRect().top}))
    for(const [id,index] of set.slice(0,3)){
     const {x,y}=parcelPlot(index).center
     await page.touchscreen.tap(width/2+(x-cam.x)*cam.zoom,(band.top+band.bottom)/2+(y-cam.y)*cam.zoom)
     await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
     await page.getByRole('button',{name:'Binayı kapat',exact:true}).click()
    }
    const focus=parcelPlot(2).center
    await page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),{...focus,zoom:1.15})
    await page.waitForTimeout(220)
    await page.screenshot({path:`${root}/${id}-detail-${width}.png`})
    await page.touchscreen.tap(width/2,(band.top+band.bottom)/2)
    await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
    assert.ok(loads.some(p=>p.endsWith(cityBuildingImage(id,20))),'new workshop texture not loaded')
    assert.deepEqual(errors,[])
    console.log(`${width}px: ${id}, identical camera; workshop and both neighbors remain independently tappable`)
   }finally{await ctx.close()}
  }
 }finally{await b.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
