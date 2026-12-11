/** First Palace gate and research navigation in a funded 1× browser save. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, seedSave, skipGuide, SAVE_KEY } = require('./lib/qa.cjs')
async function check(b) {
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const p=await c.newPage(), time=Date.UTC(2026,11,10,8)
    const s=initialEmpire(time,'standard-1x'), g=s.cities[0].game
    g.buildings.divan=3
    g.resources={gold:4000,wood:4000,knowledge:500}
    await p.clock.install({time}); await seedSave(p,s); await skipGuide(c)
    await p.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    await p.goto(qaOrigin()); await enterGame(p)
    await p.waitForFunction(()=>!!window.__payitahtQa)
    await p.evaluate(()=>window.__payitahtQa.building('saray'))
    const page=p.getByRole('dialog',{name:'Saray sayfası',exact:true})
    await page.waitFor()
    const warning=page.getByText('Saray inşaatı için Medrese’de Genişleme araştırmasını tamamla.',{exact:true}).filter({visible:true})
    if (!await warning.count()) await page.getByRole('tab',{name:'Gelişim',exact:true}).tap()
    await warning.first().waitFor()
    const button=page.getByRole('button',{name:'İnşa et',exact:false}).filter({visible:true}).first()
    assert.equal(await button.isDisabled(),true)
    await page.getByRole('button',{name:'Araştırma defterini aç',exact:true}).filter({visible:true}).first().tap()
    await p.getByRole('tablist',{name:'Araştırma dalları',exact:true}).waitFor()
    const saved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).cities[0].game,SAVE_KEY)
    assert.equal(saved.buildings.saray,0)
    assert.equal(saved.queue.length,0)
    assert.equal(saved.study,null)
    assert.ok(saved.resources.knowledge>=500)
    console.log('390 standard first Palace locked; research shortcut opens without spending or starting an action')
  } finally { await c.close() }
}
;(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try { await check(b) } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
