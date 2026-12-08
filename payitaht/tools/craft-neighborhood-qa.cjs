// Compare established workshops in one saved city at a fixed camera.
// Before and after builds use identical seeds, placements, viewport and camera.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {OBJECTIVES}=require('../lib/game/engine.ts')
const {cityBuildingImage,parcelPlot}=require('../lib/game/city-map/parcel-city.ts')
const {enterGame,skipGuide,seedSave,qaOrigin,tapCityWorldPoint}=require('./lib/qa.cjs')
const textures=(id,level)=>['sm','full'].map(size=>cityBuildingImage(id,level,undefined,size))
const span=(points,key)=>Math.max(...points.map(p=>p[key]))-Math.min(...points.map(p=>p[key]))

async function main(){
 const dir=process.env.CRAFT_QA_OUT||'visual-review/craft-neighborhood'
 const produce=process.env.CRAFT_QA_GROUP==='produce'
 const stores=process.env.CRAFT_QA_GROUP==='stores'
 const harbor=process.env.CRAFT_QA_GROUP==='harbor'
 const culture=process.env.CRAFT_QA_GROUP==='culture'
 const targets=culture?["siginak","tekke","mabet","karagoz"]:harbor?['ticaret_merkezi','harita_arsivi','korsan_kalesi']:stores?['barutane','depo','tophane']:produce?['bagci','mahzen','simyahane']:['ormanci','gozlukcu','mimar']
 const baseline=process.env.CRAFT_QA_BASELINE==='1'
 const level=Number(process.env.CRAFT_QA_LEVEL||20)
 await fs.mkdir(dir,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const width of [360,390,430]){
   const now=Date.now(), seed=initialEmpire(now), g=structuredClone(seed.cities[0].game)
   g.mine.specialty=produce?'kahve':'kristal';seed.activeCityId='city-2'
   seed.cities.push({id:'city-2',islandId:'akcam',name:'Kristalhisar',game:g});seed.nextId=3
   g.buildings.divan=25;g.claimed=OBJECTIVES.map(o=>o.id)
   for(const id of Object.keys(g.buildings))if(id!=='divan'){g.placement[id]=null;g.buildings[id]=0}
   const set=[...targets.map((id,i)=>[id,id==='korsan_kalesi'?28:[3,6,7,11][i]]),['hamam',9],[produce?'mimar':'mahzen',12],['valilik',10],['carsi',13],['muze',14]]
   for(const [id,index] of set){g.placement[id]=index;g.buildings[id]=targets.includes(id)?level:10}
   const ctx=await b.newContext({viewport:{width,height:820},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
   try{
    await skipGuide(ctx);await seedSave(ctx,seed)
    await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    const page=await ctx.newPage(),errors=[],loads=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{const f=new URL(r.url()).pathname;if(r.ok())loads.push(f);else if(f.includes('/images/game/'))errors.push(f)})
    await page.goto(qaOrigin('CRAFT_QA_URL'),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(entries=>entries.every(([id,index])=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').some(x=>x.id===id&&x.index===index)),set)
    const data=JSON.parse(await page.locator('html').getAttribute('data-parcel-review'))
    const widths=Object.fromEntries(data.map(p=>[p.id,Math.round(span(p.outline,'x'))]))
    const move=detail=>page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),detail)
    await move({x:1170,y:710,zoom:.48})
    await page.waitForTimeout(220)
    await page.screenshot({path:`${dir}/city-${width}.png`})
    if(!baseline){
     for(const id of targets){
      assert.ok(textures(id,level).some(asset=>loads.some(path=>path.endsWith(asset))),`${id} city texture mismatch`)
      assert.ok(widths[id]>=120&&widths[id]<widths.divan,JSON.stringify(widths))
     }
    }
    for(const [id,index] of set.slice(0,targets.length)){
     const {x,y}=parcelPlot(index).center
     await move({x,y,zoom:1.15})
     await page.waitForTimeout(180)
     if(width===390)await page.screenshot({path:`${dir}/detail-${id}.png`})
     await tapCityWorldPoint(page,{x,y})
     await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
     if(!baseline){
      const inspector=page.locator(`.building-inspector[data-building="${id}"]`)
      const sources=await inspector.locator('img').evaluateAll(imgs=>imgs.map(img=>new URL(img.src).pathname))
      assert.ok(textures(id,level).some(asset=>sources.some(path=>path.endsWith(asset))),`${id} preview mismatch`)
     }
     await page.getByRole('button',{name:'Binayı kapat',exact:true}).click()
    }
    assert.deepEqual(errors,[])
    console.log(width,level,widths)
   }finally{await ctx.close()}
  }
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
