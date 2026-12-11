/** Actual island map → owned deposit → specialization advice → workshop preview. No command. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor } = require('../lib/game/engine.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, SAVE_KEY } = require('./lib/qa.cjs')
const rows=[['sahil','mermer','tasci','Taşçı Ustası'],['mercan','kahve','bagci','Kahve Fidanlığı'],['akcam','kristal','camci','Camcı Atölyesi'],['kizil','kukurt','simyahane','Simyahane']]
async function check(browser,width,[island,resource,id,name]) {
  const now=Date.UTC(2026,11,11), standard=resource!=='mermer'
  const e=initialEmpire(now,standard?'standard-1x':undefined),city=e.cities[0],g=city.game
  city.islandId=island
  g.mine.specialty=resource;g.mine.miners=resource==='kukurt'?0:18;g.buildings.divan=5
  g.resources.gold=3000;g.resources.wood=3000;g.luxury.kristal=900
  if(resource!=='kukurt'){
    g.research=['bagcilik','camcilik'];g.placement[id]=freePlotsFor(g,id)[0];assert.ok(g.placement[id]!=null)
    g.buildings[id]=2
  }
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
  try {
    await seedSave(context,e);await skipGuide(context)
    await context.addInitScript(at=>{Date.now=()=>at},now)
    const page=await context.newPage()
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'});await enterGame(page)
    const snap=()=>page.evaluate(key=>{
      const e=JSON.parse(localStorage.getItem(key));const g=e.cities[0].game
      return {city:e.activeCityId,count:e.cities.length,resources:g.resources,luxury:g.luxury,queue:g.queue,mine:g.mine,buildings:g.buildings,study:g.study}
    },SAVE_KEY)
    const before=await snap()
    await page.getByRole('button',{name:'Ada',exact:true}).tap()
    const map=page.locator(`.island-view[data-island="${island}"]`)
    await map.locator('.island-mine').tap()
    const workshop=page.locator('.island-register .island-workshop')
    await workshop.getByText(`Yerel atölye · ${name}`,{exact:true}).tap()
    const advice=workshop.getByRole('region',{name:`Yerel atölye: ${name}`,exact:true})
    await advice.getByText(/Ambara getirilen mal/).waitFor()
    if(resource==='mermer')assert.equal(await workshop.getByText(/Camcı Atölyesi/).count(),0)
    if (resource==='kukurt') {
      await advice.getByText('Görevli işçi yok; şu anda üretim katkısı yok.',{exact:true}).waitFor()
      await advice.getByText(/Simya araştırması gerekli/).waitFor()
      assert.equal(await advice.locator('[data-workshop="projection"]').count(),0)
    } else {
      const projected=advice.locator('[data-workshop="projection"]')
      await projected.waitFor()
      assert.equal((await projected.textContent()).includes(standard?'/ saat':'/ dk'),true)
      assert.match(await advice.locator('[data-workshop="next-benefit"]').textContent(),/^\+[^0]*[1-9]|^\+0,[1-9]/)
      if(resource==='kahve')await advice.getByText(/kahve ikramı düşülmeden/).waitFor()
    }
    const cta=advice.getByRole('button',{name:'Atölyeyi incele',exact:true})
    const geometry=await workshop.evaluate(root=>{
      const els=[...root.querySelectorAll('p,dd,dt,button,summary,strong')];const sizes=els.map(el=>parseFloat(getComputedStyle(el).fontSize))
      els.forEach((el,i)=>{el.style.fontSize=sizes[i]*1.3+'px'})
      return {fits:root.scrollWidth<=root.clientWidth+1,touch:root.querySelector('button').getBoundingClientRect().height>=44}
    })
    assert.deepEqual(geometry,{fits:true,touch:true},`${width}/${resource}`)
    if(width===390&&resource==='kristal'&&process.env.WORKSHOP_SCREENSHOT){
      await workshop.evaluate(root=>root.querySelectorAll('[style]').forEach(el=>el.style.removeProperty('font-size')))
      await cta.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WORKSHOP_SCREENSHOT})
    }
    await cta.tap()
    await page.locator(`.building-inspector[data-building="${id}"]`).waitFor()
    assert.deepEqual(await snap(),before,`${width}/${resource}: preview must not spend`)
    if(width===390&&resource==='mermer'){
      await page.getByRole('button',{name:'Binayı kapat',exact:true}).tap()
      await page.getByRole('button',{name:'Ada',exact:true}).tap()
      await map.getByLabel('Ada seç').selectOption('akcam')
      await page.locator('.island-view[data-island="akcam"] .island-mine').tap()
      await page.getByRole('dialog',{name:/Kristal/}).waitFor()
      assert.equal(await page.locator('.island-workshop').count(),0)
    }
    console.log(`${width}px ${resource}: safe workshop readout and unchanged save`)
  } finally {await context.close()}
}
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try {for(const width of [360,390,430])for(const row of rows)await check(browser,width,row)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
