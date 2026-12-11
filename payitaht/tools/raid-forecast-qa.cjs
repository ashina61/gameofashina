const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { SAVE_KEY, enterGame, skipGuide, seedSave, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor, OBJECTIVES } = require('../lib/game/engine.ts')
const { troopList } = require('../lib/game/battle.ts')
const { targetInfo } = require('../lib/game/missions/world.ts')
const { raidForecast } = require('../lib/game/raid-forecast.ts')
const now=Date.UTC(2026,11,11,8), id='sahil-koy'
async function check(browser,width,stale) {
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
  try {
    const e=initialEmpire(now), g=e.cities[0].game
    g.buildings.divan=4;g.buildings.kisla=2;g.placement.kisla=freePlotsFor(g,'kisla')[0]
    g.army.mizrakci=60;g.workers.kereste=0;g.forest.workers=0;g.claimed=OBJECTIVES.map(x=>x.id)
    const target=targetInfo(e,id,now), time=now-(stale?61:5)*60_000
    const head={cityId:e.cities[0].id,npcId:id,time,kind:'spy',success:true,title:'İstihbarat'}
    const common=`Seviye ${target.level} ${target.kindName}.`
    e.reports=[{...head,id:'spy-g',intel:'garnizon',lines:[common,`Garnizon: ${troopList(target.garrison)}.`]},
      {...head,id:'spy-s',intel:'sur',lines:[common,`Sur: seviye 0, can ${target.wallHp}.`,'Toplam savunma 24.']}]
    const p=await context.newPage(), errors=[]
    p.on('pageerror',x=>errors.push(x.message))
    await skipGuide(context);await seedSave(p,e)
    await p.addInitScript(time=>{Date.now=()=>time},now)
    await p.goto(qaOrigin());await enterGame(p)
    await p.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important}'})
    const welcome=p.getByRole('dialog').filter({has:p.getByText('HOŞ GELDİN, HÜKÜMDAR',{exact:true})})
    if(await welcome.isVisible())await welcome.getByRole('button',{name:'Şehre dön',exact:true}).tap()
    await p.locator('[data-nav=island]').tap()
    await p.getByRole('button',{name:/^Karaçalı, Barbar Köyü, seviye/}).tap()
    const status=p.getByRole('region',{name:'Sefer öncesi tahmin',exact:true})
    await status.getByText('Önce sefere gidecek kara birliklerini seç.',{exact:true}).waitFor()
    const read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
    const before=await read()
    const roster=p.getByRole('spinbutton',{name:'Mızrakçı sayısı',exact:true})
    await roster.fill('25')
    const result=raidForecast(e,id,{mizrakci:25},now)
    if(stale){
      await status.getByText(/Kayıp tahmini için güncel rapor gerekli/).waitFor()
      assert.doesNotMatch(await status.innerText(),/Tahmini kayıp: \d/)
    } else {
      assert.equal(result.state,'estimate')
      await status.getByText(new RegExp(`Tahmini kayıp: ${result.ground.lost} asker`)).waitFor()
      await status.getByText('En eski rapor 5 dk önce. Varışta durum değişebilir.',{exact:true}).waitFor()
      const send=p.getByRole('button',{name:'Sefere çık',exact:true})
      const box=await send.boundingBox()
      assert.ok(box&&box.height>=44)
      assert.ok(await status.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
      if(width===390&&process.env.RAID_FORECAST_SCREENSHOT){
        await status.scrollIntoViewIfNeeded()
        await p.screenshot({path:process.env.RAID_FORECAST_SCREENSHOT})
      }
    }
    const after=await read()
    assert.deepEqual(after.missions,before.missions)
    assert.deepEqual(after.cities[0].game.army,before.cities[0].game.army)
    assert.deepEqual(after.reports,before.reports)
    assert.deepEqual(errors,[])
    console.log(width,stale?'old intel no numerical forecast':'forecast before dispatch, no game changes')
  } finally {await context.close()}
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{for(const width of [360,390,430])await check(browser,width,false);await check(browser,390,true)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
