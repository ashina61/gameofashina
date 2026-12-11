/* Two real UI orders; one PWA cache, one save, no player data. */
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const {chromium}=require('playwright')
const {SAVE_KEY,enterGame,skipGuide,seedSave,qaOrigin}=require('./lib/qa.cjs')
const {initialEmpire}=require('../lib/game/empire.ts')
const {BUILDINGS,OBJECTIVES,cost}=require('../lib/game/engine.ts')

const gameUrl=qaOrigin('OFFLINE_CONSTRUCTION_URL')
const now=Date.UTC(2026,11,11,13)
const ids=['divan','konut']
const fixture=initialEmpire(now)
const initial=fixture.cities[0].game
initial.workers.kereste=0
initial.claimed=OBJECTIVES.map(x=>x.id)
const weights=ids.map(id=>cost(initial,id).wood)
assert.ok(weights.every(x=>x>0))
const woodAfter=initial.resources.wood-weights.reduce((a,b)=>a+b,0)
const completion=id=>BUILDINGS[id].name+' 2. seviyeye ulaştı.'
const saved=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
const ready=page=>page.waitForFunction(()=>!!document.documentElement.dataset.cityReady,null,{timeout:30000})

async function openGame(context,at,errors,{first=false,offline=false}={}){
  const page=await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.clock.setFixedTime(at)
  if(first)await seedSave(page,fixture)
  await page.goto(gameUrl,{waitUntil:'domcontentloaded'})
  if(!first)await page.getByRole('button',{name:'Devam et',exact:true}).waitFor()
  await enterGame(page)
  await ready(page)
  assert.equal(await page.evaluate(()=>navigator.onLine),!offline)
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000})
  return page
}

async function order(page,id,count){
  await page.getByRole('button',{name:/^Şehir danışmanı/}).tap()
  await page.getByRole('button',{name:/^(Bütün yapılar|İnşa emri ver)$/}).tap()
  await page.getByRole('button',{name:'Kurulu',exact:true}).tap()
  const entry=page.locator('.construction-entry[data-building="'+id+'"]')
  await entry.locator('summary').tap()
  await entry.getByRole('button',{name:'Binaya git',exact:true}).tap()
  const panel=page.getByRole('dialog',{name:BUILDINGS[id].name,exact:true})
  await panel.getByRole('button',{name:/^Yükselt · Sv. 2/}).tap()
  await page.waitForFunction(([key,n])=>JSON.parse(localStorage.getItem(key)).cities[0].game.queue.length===n,[SAVE_KEY,count])
  const close=panel.getByRole('button',{name:'Binayı kapat',exact:true})
  if(await close.isVisible())await close.tap()
  assert.equal((await saved(page)).resources.wood,initial.resources.wood-weights.slice(0,count).reduce((a,b)=>a+b,0))
}

async function prepareOffline(page){
  await page.getByRole('button',{name:/^Hükümdar profili:/}).tap()
  await page.getByRole('button',{name:'Ayarları aç',exact:true}).tap()
  const settings=page.getByRole('dialog',{name:'Ayarlar',exact:true})
  await settings.getByRole('tab',{name:'Cihaz',exact:true}).tap()
  await settings.getByRole('button',{name:'Çevrimdışı paketi hazırla',exact:true}).tap()
  await settings.getByText(/Tam paket hazır/).waitFor({timeout:150000})
  await page.evaluate(()=>window.__payitahtQa.close())
  await settings.waitFor({state:'hidden'})
}

async function closeGame(page){
  await Promise.all([page.waitForEvent('close'),page.close({runBeforeUnload:true})])
}

function verify(state,queued,completed){
  assert.equal(state.resources.wood,woodAfter,'wood is charged exactly once')
  assert.equal(state.stats.builds,completed,'completed orders are credited exactly once')
  assert.deepEqual(state.queue,queued.slice(completed))
  for(const [i,id] of ids.entries()){
    assert.equal(state.buildings[id],i<completed?2:1)
    assert.equal(state.placement[id],initial.placement[id])
    const entries=state.log.filter(x=>x.text===completion(id))
    assert.equal(entries.length,i<completed?1:0)
    if(i<completed)assert.equal(entries[0].time,queued[i].end)
  }
}

async function persisted(page,completed){
  await page.waitForFunction(([key,n])=>{
    const g=JSON.parse(localStorage.getItem(key)).cities[0].game
    return g.stats.builds===n&&g.queue.length===2-n
  },[SAVE_KEY,completed])
  return saved(page)
}

async function background(page){
  // Headless visibility is simulated, but network disconnect, tab closure,
  // service-worker responses and reopening are real browser operations.
  await page.evaluate(()=>{
    Object.defineProperty(document,'visibilityState',{configurable:true,get:()=> 'hidden'})
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

async function scenario(browser,width){
  const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'allow'})
  const errors=[]
  try{
    await skipGuide(context);await context.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    let page=await openGame(context,now,errors,{first:true})
    await prepareOffline(page)
    for(const [i,id] of ids.entries())await order(page,id,i+1)
    const queued=(await saved(page)).queue
    assert.deepEqual(queued.map(x=>x.id),ids)
    assert.equal(queued[0].end,queued[1].start)
    await context.setOffline(true)
    await page.waitForFunction(()=>!navigator.onLine)
    await background(page)
    verify(await saved(page),queued,0)
    await closeGame(page)

    page=await openGame(context,queued[0].start+1000,errors,{offline:true})
    verify(await persisted(page,0),queued,0)
    await closeGame(page)
    page=await openGame(context,queued[1].end+30*60_000,errors,{offline:true})
    verify(await persisted(page,2),queued,2)
    const away=page.locator('.away')
    await away.getByText('Ustalar bitirdi',{exact:true}).waitFor()
    await away.getByText(/Divanhane/).waitFor()
    await away.getByText(/Konak/).waitFor()
    await away.getByRole('button',{name:'Şehre dön',exact:true}).tap()
    await closeGame(page)

    page=await openGame(context,queued[1].end+31*60_000,errors,{offline:true})
    verify(await persisted(page,2),queued,2)
    assert.equal(await page.locator('.away').getByText('Ustalar bitirdi',{exact:true}).count(),0)
    await context.setOffline(false)
    await page.waitForFunction(()=>navigator.onLine)
    await closeGame(page)
    page=await openGame(context,queued[1].end+32*60_000,errors)
    verify(await persisted(page,2),queued,2)
    assert.deepEqual(errors,[])
    return {width,orderIds:ids,woodChargedOnce:weights,totalWoodCharged:weights.reduce((a,b)=>a+b,0),
      offlineReopens:3,onlineReopens:1,completionLogsOnce:true,awaySummaryOnce:true,fullOfflinePackage:true}
  }finally{await context.close()}
}

async function main(){
  const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  const result=[]
  try{for(const width of [360,390,430]){
    result.push(await scenario(browser,width))
    console.log(JSON.stringify(result.at(-1)))
  }}finally{await browser.close()}
  if(process.env.OFFLINE_CONSTRUCTION_REPORT)await fs.writeFile(process.env.OFFLINE_CONSTRUCTION_REPORT,JSON.stringify(result,null,2)+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
