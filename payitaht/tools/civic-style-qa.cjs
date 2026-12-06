// Compare a permitted crystal colony before/after; use each real city image,
// not a separately scaled concept rendering. Building names stay off.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {OBJECTIVES}=require('../lib/game/engine.ts')
const {cityBuildingImage,parcelPlot}=require('../lib/game/city-map/parcel-city.ts')
const {enterGame,skipGuide,seedSave,qaOrigin}=require('./lib/qa.cjs')
const textureAtLevel5=id=>['sm','full'].map(size=>cityBuildingImage(id,5,undefined,size))
const span=(points,key)=>Math.max(...points.map(p=>p[key]))-Math.min(...points.map(p=>p[key]))

async function main(){
 const dir=process.env.CITY_STYLE_QA_OUT||'visual-review/city-style'
 const baseline=process.env.CITY_STYLE_QA_BASELINE==='1'
 await fs.mkdir(dir,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const width of [360,390,430]){
   const now=Date.now(), seed=initialEmpire(now), g=structuredClone(seed.cities[0].game)
   g.mine.specialty='kristal';seed.activeCityId='city-2'
   seed.cities.push({id:'city-2',islandId:'akcam',name:'Kristalhisar',game:g});seed.nextId=3
   g.buildings.divan=5;g.claimed=OBJECTIVES.map(o=>o.id)
   for(const id of Object.keys(g.buildings))if(id!=='divan'){g.placement[id]=null;g.buildings[id]=0}
   const set=[['camci',2],['ormanci',3],['gozlukcu',6],['hamam',9],['mahzen',12],['valilik',10]]
   for(const [id,index] of set){g.placement[id]=index;g.buildings[id]=5}
   const ctx=await b.newContext({viewport:{width,height:820},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
   try{
    await skipGuide(ctx);await seedSave(ctx,seed)
    await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    const page=await ctx.newPage(),errors=[],loads=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{const f=new URL(r.url()).pathname;if(r.ok())loads.push(f);else if(f.includes('/images/game/'))errors.push(f)})
    await page.goto(qaOrigin('CITY_STYLE_QA_URL'),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(entries=>entries.every(([id,index])=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').some(x=>x.id===id&&x.index===index)),set)
    const data=JSON.parse(await page.locator('html').getAttribute('data-parcel-review'))
    const widths=Object.fromEntries(data.map(p=>[p.id,Math.round(span(p.outline,'x'))]))
    const move=detail=>page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),detail)
    await move({x:1170,y:710,zoom:.48})
    await page.waitForTimeout(220)
    await page.screenshot({path:`${dir}/city-${width}.png`})
    if(!baseline){
     for(const id of ['hamam','camci','ormanci','gozlukcu'])assert.ok(textureAtLevel5(id).some(asset=>loads.some(path=>path.endsWith(asset))),`${id} city texture mismatch`)
     for(const id of ['camci','ormanci','gozlukcu','mahzen'])assert.ok(widths[id]<=182&&widths[id]>=150,JSON.stringify(widths))
     assert.ok(widths.divan>widths.valilik&&widths.valilik>widths.camci)
    }
    for(const [id,index] of set.slice(0,4)){
     const {x,y}=parcelPlot(index).center
     await move({x,y,zoom:1.15})
     await page.waitForTimeout(180)
     if(width===390)await page.screenshot({path:`${dir}/detail-${id}.png`})
     const band=await page.evaluate(()=>({top:document.querySelector('.ika-top').getBoundingClientRect().bottom,bottom:document.querySelector('.ika-nav').getBoundingClientRect().top}))
     await page.touchscreen.tap(width/2,(band.top+band.bottom)/2)
     await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
     if(!baseline){
      const inspector=page.locator(`.building-inspector[data-building="${id}"]`)
      const sources=await inspector.locator('img').evaluateAll(imgs=>imgs.map(img=>new URL(img.src).pathname))
      assert.ok(textureAtLevel5(id).some(asset=>sources.some(path=>path.endsWith(asset))),`${id} preview mismatch`)
     }
     await page.getByRole('button',{name:'Binayı kapat',exact:true}).click()
    }
    assert.deepEqual(errors,[])
    console.log(width,widths)
   }finally{await ctx.close()}
  }
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
