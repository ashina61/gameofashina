// Player-facing lock on the wrong island, followed by a real build after changing city.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {initialEmpire}=require('../lib/game/empire.ts')
const {initialGame,OBJECTIVES}=require('../lib/game/engine.ts')
const {parcelPlot}=require('../lib/game/city-map/parcel-city.ts')
const {enterGame,skipGuide,seedSave,qaOrigin,SAVE_KEY}=require('./lib/qa.cjs')
async function main(){
 const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  for(const width of [360,390,430]){
   const now=Date.now(), e=initialEmpire(now), colony=initialGame(now)
   e.cities.push({id:'city-2',islandId:'akcam',name:'Kristalhisar',game:colony});e.nextId=3
   for(const {game:g} of e.cities){
    g.buildings.divan=20;g.resources={gold:12000,wood:12000,knowledge:500}
    g.luxury={mermer:2000,kristal:2000,kahve:2000,kukurt:2000}
    g.research=['camcilik','simya','bagcilik'];g.claimed=OBJECTIVES.map(o=>o.id)
   }
   const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'})
   try{
    await skipGuide(ctx);await seedSave(ctx,e)
    await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.clock.install({time:now})
    await page.goto(qaOrigin('LOCAL_PRODUCTION_QA_URL'),{waitUntil:'domcontentloaded'});await enterGame(page)
    const saved=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
    const entry=page.locator('.construction-entry[data-building="camci"]')
    const plot=3
    async function tapVacantPlot(){
     await page.waitForFunction(()=>!!document.documentElement.dataset.cityReady)
     const {x,y}=parcelPlot(plot).center
     await page.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),{x,y,zoom:1.15})
     await page.clock.runFor(220)
     const band=await page.evaluate(()=>({top:document.querySelector('.ika-top').getBoundingClientRect().bottom,bottom:document.querySelector('.ika-nav').getBoundingClientRect().top}))
     await page.touchscreen.tap(width/2,(band.top+band.bottom)/2)
     await page.locator('.construction-register').waitFor()
    }
    await tapVacantPlot()
    await page.locator('.construction-blocked > summary').click()
    assert.match(await entry.locator('summary').innerText(),/Kristal üreten şehir gerekli/)
    await entry.locator('summary').click()
    assert.match(await entry.locator('.construction-lock-note').innerText(),/Yalnız kristal üreten şehirde kurulur\. Bu şehir mermer üretiyor/)
    assert.equal(await entry.getByRole('button',{name:'Camcı Atölyesi inşa et',exact:true}).isDisabled(),true)
    const noBuild=await saved();assert.equal(noBuild.cities[0].game.placement.camci,null)
    assert.equal(noBuild.cities[0].game.queue.length,0)
    assert.ok(noBuild.cities[0].game.luxury.kristal>0,'imported crystal is intentionally present')
    await page.getByRole('button',{name:'Geri',exact:true}).first().click()
    await page.getByRole('button',{name:'Şehir: Sahilhisar. Şehir seç',exact:true}).click()
    await page.getByRole('menuitemradio',{name:/Kristalhisar/}).click()
    await page.getByRole('button',{name:'Şehir: Kristalhisar. Şehir seç',exact:true}).waitFor()
    await page.clock.runFor(600)
    await tapVacantPlot()
    assert.ok(await entry.isVisible())
    await entry.locator('summary').click()
    const build=entry.getByRole('button',{name:'Camcı Atölyesi inşa et',exact:true})
    assert.equal(await build.isEnabled(),true)
    await build.click();await page.clock.runFor(100)
    const yes=await saved()
    assert.equal(yes.cities[0].game.placement.camci,null)
    assert.equal(yes.cities[1].game.placement.camci,plot)
    assert.equal(yes.cities[1].game.queue[0]?.id,'camci')
    assert.deepEqual(errors,[])
    console.log(`${width}px: stocked marble city blocked, crystal city built after a real city switch`)
   }finally{await ctx.close()}
  }
 }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})
