const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { SAVE_KEY, seedSave, skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')
const { advanceEmpire, initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { LIGHTHOUSE_COST } = require('../lib/game/ai.ts')
const START = Date.UTC(2026, 11, 1), H = 3600_000
function natural() {
  let e = initialEmpire(START,'standard-1x')
  const g = e.cities[0].game
  g.resources.gold = 3500
  g.claimed = OBJECTIVES.map(x => x.id)
  e.cities.push({...structuredClone(e.cities[0]), id:'city-2', name:'Deneme kolonisi', islandId:'zeytin'})
  for (let i=1;i<=336;i++) {
    const at=START+i*H
    e=advanceEmpire(e,at)
    const p=e.world?.proposals?.find(x=>x.kind==='onarim')
    if(p)return { e:parseEmpire(JSON.stringify(e)), p, at }
  }
  throw Error('No natural civilian offer')
}
async function check(browser,width) {
  const {e,p,at}=natural()
  const c=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
  const errors=[]
  try {
    await skipGuide(c)
    async function enter(time,seed) {
      const page=await c.newPage()
      page.on('pageerror',err=>errors.push(err.message))
      if(seed)await seedSave(page,seed)
      await page.addInitScript(t=>{Date.now=()=>t;localStorage.setItem('payitaht-qa','1')},time)
      await page.goto(qaOrigin());await enterGame(page)
      await page.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
      if(time>at){
        const away=page.locator('.away[role="dialog"]')
        const close=away.getByRole('button',{name:'Şehre dön',exact:true})
        await close.tap()
        await away.waitFor({state:'detached'})
      }
      return page
    }
    const read=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY)
    const envoy=page=>page.getByRole('button',{name:/Diplomasi danışmanı/}).tap()
    const quest=async page=>{
      await page.getByRole('navigation',{name:'Oyun menüsü'}).getByRole('button',{name:/^Görevler/}).tap()
      await page.getByRole('tab',{name:/^Başarımlar/}).tap()
      return page.locator('.quest-achievement').filter({has:page.getByRole('heading',{name:'Denizin ışığı',exact:true})})
    }
    const scroll=async loc=>loc.evaluate(el=>{const sc=el.closest('.bp-scroll');if(sc)sc.scrollTop+=el.getBoundingClientRect().top-sc.getBoundingClientRect().top-8})
    const snap=async (page,loc,filename)=>{if(width===390&&filename){await scroll(loc);await page.screenshot({path:filename})}}
    let page=await enter(at,e)
    await envoy(page)
    await page.getByRole('tab',{name:/^Teklifler/}).tap()
    const card=page.getByRole('article',{name:'Fener onarımı',exact:true})
    await card.getByText(/Beklemek ya da geri çevirmek/).waitFor()
    await card.getByText('200',{exact:true}).waitFor()
    assert.equal((await read(page)).cities[0].game.resources.gold,e.cities[0].game.resources.gold)
    for(const name of ['Onarımı destekle','Geri çevir']){
      const r=await card.getByRole('button',{name,exact:true}).boundingBox()
      assert.ok(r&&r.height>=44&&r.x>=0&&r.x+r.width<=width+1,JSON.stringify(r))
    }
    assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await snap(page,card,process.env.LIGHTHOUSE_OFFER_SCREENSHOT)
    await card.getByRole('button',{name:'Onarımı destekle',exact:true}).tap()
    await card.waitFor({state:'detached'})
    let saved=await read(page)
    assert.equal(saved.cities[0].game.resources.gold,e.cities[0].game.resources.gold-LIGHTHOUSE_COST)
    assert.equal(saved.world.stories.find(st=>st.kind==='fener').funded,true)
    assert.ok(!saved.world.lighthouseRestored)
    await page.close()
    page=await enter(at+6*H)
    await envoy(page)
    await page.getByRole('tab',{name:/^Haberler/}).tap()
    const outcome=page.locator('.news-list li').filter({hasText:/Desteğinle .* feneri yeniden yandı/})
    await outcome.getByText('Sönen fener · 3/3',{exact:true}).waitFor()
    await snap(page,outcome,process.env.LIGHTHOUSE_NEWS_SCREENSHOT)
    const milestone=await quest(page)
    const claim=milestone.getByRole('button',{name:'Ödülü al',exact:true})
    await claim.waitFor()
    await snap(page,milestone,process.env.LIGHTHOUSE_GOAL_SCREENSHOT)
    saved=await read(page)
    await claim.tap()
    await claim.waitFor({state:'detached'})
    const claimed=await read(page)
    assert.equal(claimed.cities[0].game.resources.knowledge,saved.cities[0].game.resources.knowledge+60)
    assert.equal(claimed.cities[0].game.resources.gold,saved.cities[0].game.resources.gold)
    assert.equal(claimed.milestones.filter(x=>x==='lighthouse').length,1)
    assert.equal(await milestone.getAttribute('class'),'quest-achievement is-claimed')
    assert.equal(claimed.world.proposals?.some(x=>x.id===p.id)??false,false)
    assert.deepEqual(errors,[])
    console.log(width,'natural offer → deliberate 200 akçe → reopen at six hours → real 3/3 news and single 60 ilim')
  }finally{await c.close()}
}
;(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{for(const width of [360,390,430])await check(b,width)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
