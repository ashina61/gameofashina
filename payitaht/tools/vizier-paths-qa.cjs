/** Real Vezir pathways: switch from the HUD, follow an existing destination, spend nothing. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor } = require('../lib/game/engine.ts')
const { enterGame, qaOrigin, SAVE_KEY, seedSave, skipGuide } = require('./lib/qa.cjs')
async function check(browser,width) {
  const now=Date.UTC(2026,11,11)
  const e=initialEmpire(now,'standard-1x'),g=e.cities[0].game
  g.buildings.divan=5
  for (const [id,level] of [['carsi',2],['kisla',2],['medrese',3],['liman',2],['mimar',1]]) {
    g.placement[id]=freePlotsFor(g,id)[0];assert.ok(g.placement[id] != null,id)
    g.buildings[id]=level
  }
  g.army.nakliye=2;g.army.mizrakci=2;g.workers.medrese=10
  const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
  try {
    await context.addInitScript(at=>{Date.now=()=>at},now)
    await skipGuide(context)
    await seedSave(context,e)
    const page=await context.newPage()
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'});await enterGame(page)
    const read = () => page.evaluate(key=>{
      const s=JSON.parse(localStorage.getItem(key))
      const {resources,luxury,queue,study,workers,army,stats,claimed,research}=s.cities[0].game
      return {city:s.activeCityId,count:s.cities.length,resources,luxury,queue,study,workers,army,stats,claimed,research}
    },SAVE_KEY)
    const old=await read()
    const cases=[
      ['Tüccar','Çarşıya git','.building-inspector[data-building="carsi"]'],
      ['Fatih','Seraskeri aç','.bp-campaign'],
      ['Âlim','Araştırmayı aç','.research-panel'],
      ['Mimar','Mimarbaşı Odasını aç','.building-inspector[data-building="mimar"]'],
    ]
    for (const [name,action,selector] of cases) {
      await page.getByRole('button',{name:/\(Vezir\)/}).tap()
      const vz=page.locator('.bp-vizier');await vz.waitFor()
      await vz.getByText('Saatlik net üretim',{exact:true}).waitFor()
      await vz.getByText('Gelişim yolları',{exact:true}).tap()
      const paths=vz.locator('.vizier-paths')
      // Test 130% text at real widths without shrinking the town canvas.
      await paths.evaluate(root=>{const nodes=[...root.querySelectorAll('button,p,h4,summary')];const sizes=nodes.map(n=>parseFloat(getComputedStyle(n).fontSize));nodes.forEach((n,i)=>{n.style.fontSize=(sizes[i]*1.3)+'px'})})
      const pick=paths.getByRole('button',{name,exact:true})
      await pick.tap()
      assert.equal(await pick.getAttribute('aria-pressed'),'true')
      assert.equal(await paths.locator('.vizier-path-options > button[aria-pressed="true"]').count(),1)
      assert.equal(await pick.locator('.vizier-path-check').count(),1)
      const unselected=paths.locator('.vizier-path-options > button[aria-pressed="false"]').first()
      assert.notEqual(await pick.evaluate(el=>getComputedStyle(el).backgroundImage),await unselected.evaluate(el=>getComputedStyle(el).backgroundImage))
      const next=paths.getByRole('region',{name:`${name} yolunun adımı`,exact:true})
      const cta=next.getByRole('button',{name:action,exact:true})
      const geometry=await paths.evaluate(root=>({fits:root.scrollWidth<=root.clientWidth+1,small:[...root.querySelectorAll('button')].some(n=>n.getBoundingClientRect().height<44)}))
      assert.deepEqual(geometry,{fits:true,small:false},`${width}/${name}`)
      if (width===390 && name==='Âlim' && process.env.VIZIER_PATH_SCREENSHOT) {
        await paths.evaluate(root=>root.querySelectorAll('button,p,h4,summary').forEach(n=>n.style.removeProperty('font-size')))
        await cta.scrollIntoViewIfNeeded()
        await page.screenshot({path:process.env.VIZIER_PATH_SCREENSHOT})
      }
      await cta.tap();const dest=page.locator(selector).first();await dest.waitFor()
      assert.deepEqual(await read(),old,`${width}/${name} must not issue a command`)
      if (selector.startsWith('.building')) await dest.getByRole('button',{name:'Binayı kapat',exact:true}).tap()
      else await page.getByRole('dialog').getByRole('button',{name:'Geri',exact:true}).tap()
      await dest.waitFor({state:'detached'})
    }
    console.log(`${width}px: four development routes, 130% text, navigation and unchanged player save`)
  } finally { await context.close() }
}
async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try {for(const w of [360,390,430])await check(browser,w)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
