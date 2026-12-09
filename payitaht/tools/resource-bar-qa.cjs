const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { capacity, LUXURY_NAMES, OBJECTIVES, rates, luxuryRates, formatRate } = require('../lib/game/engine.ts')
const { enterGame, qaOrigin, SAVE_KEY, seedSave, skipGuide } = require('./lib/qa.cjs')

const at = Date.UTC(2026,11,9,12)
const opened = page => page.getByRole('region',{name:'Kaynak ayrıntıları',exact:true})
const toggle = (page, isOpen) => page.getByRole('button',{name:'Kaynak ayrıntılarını '+(isOpen?'kapat':'aç'),exact:true})
const frame = page => page.evaluate(() => ({
  height: document.querySelector('.exact-hud').getBoundingClientRect().height,
  camera: JSON.parse(document.documentElement.dataset.parcelCamera),
  scroll: document.documentElement.scrollWidth,
}))
async function scenario(browser,width,large) {
  const context=await browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'})
  try {
    const e=initialEmpire(at),g=e.cities[0].game,limit=capacity(g),lux=LUXURY_NAMES[g.mine.specialty]
    g.resources.wood=limit;g.luxury[g.mine.specialty]=limit;g.workers.kereste=1
    g.claimed=OBJECTIVES.map(o=>o.id)
    const page=await context.newPage();page.setDefaultTimeout(15000)
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    await skipGuide(context);await seedSave(context,e)
    await page.addInitScript(t=>{Date.now=()=>t;localStorage.setItem('payitaht-qa','1')},at)
    await page.goto(process.env.RESOURCE_BAR_QA_URL || qaOrigin('LAYOUT_QA_URL'));await enterGame(page)
    await page.waitForFunction(()=>document.documentElement.dataset.parcelCamera)
    if(large) {
      await page.evaluate(()=>{document.documentElement.style.fontSize='32px'})
      await page.locator('.ika-res-large').waitFor()
    }
    const closed=await frame(page)
    const stock=page.locator('.ika-res .ika-stock-open')
    assert.equal(await stock.count(),4)
    assert.deepEqual(await stock.locator('.ika-resource-label').allTextContents(),['Akçe','Kereste','İlim',lux])
    assert.equal(await page.locator('.hud-resource-rates dd:visible').count(),0)
    assert.equal(await page.locator('.hud-stock-full-mark:visible').count(),2)
    for(const target of [...await stock.all(),toggle(page,false)]) {
      const box=await target.boundingBox()
      assert.ok(box && box.width>=44 && box.height>=44)
    }
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(await stock.evaluateAll(bs=>bs.some(b=>{
      const label=b.querySelector('.ika-resource-label').getBoundingClientRect()
      const number=b.querySelector('.ika-chip-num > b').getBoundingClientRect()
      const box=b.getBoundingClientRect()
      return label.bottom>number.top+1 || number.right>box.right || number.bottom>box.bottom
    })),false,'stock label or number is clipped')
    if(width===390 && !large) await page.screenshot({path:'visual-review/resources/closed-390.png',animations:'disabled'})
    await toggle(page,false).tap()
    const details=opened(page)
    await details.waitFor()
    await details.getByText('Ambar sınırı:',{exact:false}).waitFor()
    assert.equal(await details.getByText(limit.toLocaleString('tr-TR'),{exact:true}).count(),1)
    assert.deepEqual(await details.locator('dt').allTextContents(),['Akçe','KeresteAmbar dolu','İlim',lux+'Ambar dolu'])
    assert.equal(await details.locator('dd:visible').count(),4)
    const current=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
    const r=rates(current)
    assert.ok(r.gold>0)
    assert.deepEqual(await details.locator('dd').allTextContents(),
      [r.gold,r.wood,r.knowledge,luxuryRates(current)[current.mine.specialty]].map(v=>formatRate(v,true)+'/dk'))
    assert.equal(await details.getByRole('button',{name:/^Nüfus:.*Üretim defterini aç/}).count(),1)
    assert.equal(await details.getByRole('button',{name:/^Sefer hakkı:.*Üretim defterini aç/}).count(),1)
    assert.equal(await details.locator('.hud-resource-status button').evaluateAll(bs=>bs.some(b=>{
      const label=b.querySelector('.ika-resource-label').getBoundingClientRect()
      const number=b.querySelector('.ika-chip-num > b').getBoundingClientRect()
      return label.bottom>number.top+1 || number.bottom>b.getBoundingClientRect().bottom
    })),false,'population or voyage allowance clips its label')
    assert.deepEqual(await frame(page),closed)
    assert.ok(closed.scroll<=width)
    if(width===390 && !large) await page.screenshot({path:'visual-review/resources/detail-390.png',animations:'disabled'})
    if(width===360 && large) await page.screenshot({path:'visual-review/resources/large-360.png',animations:'disabled'})

    await page.keyboard.press('Escape')
    await details.waitFor({state:'hidden'})
    assert.equal(await toggle(page,false).evaluate(el=>document.activeElement===el),true)
    await toggle(page,false).tap()
    await page.waitForFunction(()=>history.state?.payitaht===1)
    await page.evaluate(()=>history.back());await details.waitFor({state:'hidden'})
    await toggle(page,false).tap()
    await page.touchscreen.tap(12,690)
    await details.waitFor({state:'hidden'})
    await toggle(page,false).tap()
    await details.getByRole('button',{name:/^Nüfus:.*Üretim defterini aç/}).tap()
    await page.getByRole('dialog',{name:'Hazine ve üretim',exact:true}).waitFor()
    await details.waitFor({state:'hidden'})
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cities[0].game.resources.wood,SAVE_KEY),limit)
    assert.deepEqual(errors,[])
    console.log(`${width}px ${large?'200% text':'normal'}: stocks, limits, rates, unchanged camera and all four exits`)
  } finally {await context.close()}
}
async function checkResourceBar() {
  await fs.mkdir('visual-review/resources',{recursive:true})
  const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try { for(const width of [360,390,430]) { await scenario(browser,width,false); await scenario(browser,width,true) } }
  finally {await browser.close()}
}
if(require.main===module)checkResourceBar().catch(e=>{console.error(e);process.exitCode=1})
module.exports={checkResourceBar}
