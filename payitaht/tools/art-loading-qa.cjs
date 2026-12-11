/** Cold-start and on-demand requests for the painted city, using the real browser entry. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { SAVE_KEY, enterGame, qaOrigin, skipGuide, tapCityWorldPoint } = require('./lib/qa.cjs')
const start = Date.UTC(2026,11,11,10)
const file = url => new URL(url).pathname.split('/').at(-1)
const walls = ['hillside-bastion.webp','hillside-gate.webp','hillside-stone.webp']
const isWall = url => walls.includes(file(url))
const ready = page => page.waitForFunction(() => !!document.documentElement.dataset.cityReady)
const stage = (page, level) => page.waitForFunction(lv=>JSON.parse(document.documentElement.dataset.wallReview??'null')?.stage===lv,level)
const gameUrl = qaOrigin('ART_QA_URL')
const baseline = process.env.ART_QA_BASELINE_URL

async function fixture(browser,width,{level=0,transition=false,sw=false}={}){
  const ctx = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:sw?'allow':'block'})
  await skipGuide(ctx)
  if(level||transition){
    const empire = initialEmpire(start,'standard-1x'), game=empire.cities[0].game
    game.buildings.surlar=level
    if(transition)game.queue=[{id:'surlar',kind:'build',start:start-1000,end:start+90000}]
    await ctx.addInitScript(([key,data])=>{if(!localStorage.getItem(key))localStorage.setItem(key,data)},[SAVE_KEY,JSON.stringify(empire)])
  }
  await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
  const page=await ctx.newPage(),errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(isWall(r.url()))requests.push(file(r.url()))})
  if(transition)await page.clock.install({time:start})
  return {ctx,page,errors,requests}
}

async function cold(browser,width,url,expected){
  const {ctx,page,errors,requests}=await fixture(browser,width)
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await page.evaluate(()=>performance.mark('qa-enter-start'))
    await enterGame(page)
    await ready(page);await stage(page,0)
    assert.deepEqual([...requests].sort(),expected)
    const metrics=await page.evaluate(list=>({
      elapsedMs:Math.round(performance.now()-performance.getEntriesByName('qa-enter-start')[0].startTime),
      wallBodyBytes:performance.getEntriesByType('resource').filter(e=>list.some(n=>e.name.endsWith('/'+n))).reduce((s,e)=>s+e.encodedBodySize,0),
      wallTransferBytes:performance.getEntriesByType('resource').filter(e=>list.some(n=>e.name.endsWith('/'+n))).reduce((s,e)=>s+e.transferSize,0),
      terrainRequests:performance.getEntriesByType('resource').filter(e=>e.name.includes('/terrain/painted-town-v2/')).length,
    }),walls)
    assert.equal(metrics.terrainRequests,9,'cold initial terrain unchanged')
    assert.deepEqual(errors,[])
    return {...metrics,wallRequests:requests.length}
  }finally{await ctx.close()}
}

async function transition(browser,width,failures=0){
  const {ctx,page,errors,requests}=await fixture(browser,width,{transition:true})
  let failed=0
  try{
    if(failures)await page.route('**/hillside-gate.webp',route=>{
      if(failures>=2||failed<failures){failed++;return route.abort('failed')}
      return route.continue()
    })
    await page.goto(gameUrl);await enterGame(page);await ready(page);await stage(page,0)
    assert.deepEqual(requests,[])
    await page.evaluate(()=>{window.__firstCityCanvas=document.querySelector('canvas')})
    // Phaser's smoothed frame delta is not advanced by simulated wall time.
    // Observe the failed requests while the browser renders at real cadence.
    const retryFinished=failures>=2?page.waitForEvent('requestfailed',{
      predicate:request=>file(request.url())==='hillside-gate.webp'&&failed===2,timeout:25000,
    }):null
    void retryFinished?.catch(()=>{})
    await page.clock.fastForward(91000)
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).cities[0].game.buildings.surlar===1,SAVE_KEY)
    if(failures)await page.waitForFunction(()=>JSON.parse(document.documentElement.dataset.wallReview??'null')?.level===1)
    if(failures>=2){
      await retryFinished
      assert.equal(failed,2)
      await ready(page)
      assert.equal(await page.evaluate(()=>JSON.parse(document.documentElement.dataset.wallReview).stage),0)
      const gate=await page.evaluate(()=>JSON.parse(document.documentElement.dataset.wallReview).gate)
      const rev=await page.evaluate(({x,y})=>{
        const before=Number(document.documentElement.dataset.cityReady)
        document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail:{x,y,zoom:.68}}))
        return before
      },gate)
      await page.waitForFunction(before=>{
        const data=document.documentElement.dataset
        return Number(data.cityReady)>before&&Math.abs(JSON.parse(data.parcelCamera).zoom-.68)<.001
      },rev)
      await tapCityWorldPoint(page,gate)
      await page.locator('.building-inspector[data-building="surlar"]').waitFor({timeout:10000})
    }else{
      await stage(page,1);await ready(page)
      assert.equal(await page.evaluate(()=>JSON.parse(document.documentElement.dataset.wallReview).towers),6)
    }
    assert.equal(await page.evaluate(()=>window.__firstCityCanvas===document.querySelector('canvas')),true)
    assert.deepEqual([...requests].sort(),(failures?[...walls,'hillside-gate.webp']:walls).sort())
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({width,transition:'0→1',failures,recovered:failures<2,wallRequests:requests.length}))
  }finally{await ctx.close()}
}

async function walled(browser){
  const {ctx,page,errors,requests}=await fixture(browser,430,{level:10})
  try{
    await page.goto(gameUrl);await enterGame(page);await ready(page);await stage(page,10)
    assert.deepEqual([...requests].sort(),walls)
    assert.deepEqual(errors,[])
    console.log('430 px: existing level-10 save renders at first ready')
  }finally{await ctx.close()}
}

async function offline(browser){
  const {ctx,page,errors,requests}=await fixture(browser,390,{transition:true,sw:true})
  try{
    await page.goto(gameUrl);await enterGame(page);await ready(page);await stage(page,0)
    assert.deepEqual(requests,[])
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    await page.getByRole('button',{name:/^Hükümdar profili:/}).tap()
    await page.getByRole('button',{name:'Ayarları aç',exact:true}).tap()
    const settings=page.getByRole('dialog',{name:'Ayarlar',exact:true})
    await settings.getByRole('tab',{name:'Cihaz',exact:true}).tap()
    await settings.getByRole('button',{name:'Çevrimdışı paketi hazırla',exact:true}).tap()
    await settings.getByText(/Tam paket hazır/).waitFor({timeout:150000})
    await ctx.setOffline(true)
    await page.reload({waitUntil:'domcontentloaded'});await enterGame(page);await ready(page);await stage(page,0)
    await page.clock.fastForward(91000)
    await stage(page,1);await ready(page)
    assert.equal(await page.evaluate(()=>JSON.parse(document.documentElement.dataset.wallReview).towers),6)
    assert.deepEqual(errors,[])
    console.log('390 px: full package supports first wall build while offline')
  }finally{await ctx.close()}
}

async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{
    for(const width of [360,390,430]){
      if(baseline)console.log(JSON.stringify({width,baseline:await cold(browser,width,baseline,walls)}))
      console.log(JSON.stringify({width,candidate:await cold(browser,width,gameUrl,[])}))
    }
    for(const width of [360,390,430])await transition(browser,width,0)
    await walled(browser)
    await transition(browser,390,1)
    await transition(browser,430,2)
    await offline(browser)
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
