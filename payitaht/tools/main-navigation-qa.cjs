const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { initialEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor, OBJECTIVES } = require('../lib/game/engine.ts')
const { skipGuide, seedSave, enterGame, qaOrigin } = require('./lib/qa.cjs')

const at = Date.UTC(2026,11,9,12)
const keys = ['city','island','map','alliance','objectives']
const labels = ['Şehir','Ada','Harita','İttifak','Görevler']
const item = (page, key) => page.locator('[data-nav="'+key+'"]')
const panel = (page, name) => page.getByRole('dialog',{name,exact:true})
async function active(page,key) {
  await page.waitForFunction(key => {
    const buttons = [...document.querySelectorAll('.ika-nav [aria-current="page"]')]
    return buttons.length===1 && buttons[0].dataset.nav===key
  }, key)
}
async function back(page) {
  await page.waitForFunction(() => history.state?.payitaht === 1)
  await page.evaluate(() => history.back())
}
async function checkSize(page) {
  const boxes = await page.locator('.ika-nav button').evaluateAll(buttons => buttons.map(b => {
    const r=b.getBoundingClientRect(), l=b.querySelector('.ika-nav-label'), t=l.getBoundingClientRect()
    return {width:r.width,height:r.height, fits:t.left>=r.left && t.right<=r.right && l.scrollWidth<=l.clientWidth,
      clickable:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}
  }))
  assert.equal(boxes.length,5)
  for (const b of boxes) assert.ok(b.width>=44 && b.height>=44 && b.fits && b.clickable, JSON.stringify(b))
}

async function scenario(browser,width,large) {
  const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
  try {
    const e=initialEmpire(at), game=e.cities[0].game
    game.claimed=OBJECTIVES.map(goal=>goal.id)
    await skipGuide(context);await seedSave(context,e)
    const page=await context.newPage()
    page.setDefaultTimeout(14000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(t=>{Date.now=()=>t},at)
    await page.goto(qaOrigin('MAIN_NAV_QA_URL'))
    await enterGame(page)
    await active(page,'city')
    if (large) await page.evaluate(()=>{document.documentElement.style.fontSize='32px'})
    assert.deepEqual(await page.locator('.ika-nav button').evaluateAll(bs=>bs.map(b=>b.dataset.nav)),keys)
    assert.deepEqual(await page.locator('.ika-nav-label').allTextContents(),labels)
    await checkSize(page)
    if (width===390 && !large) await page.screenshot({path:'visual-review/main-navigation/city-390.png',animations:'disabled'})

    await item(page,'island').tap()
    await page.getByRole('region',{name:'Sahil Adası ada görünümü',exact:true}).waitFor()
    await active(page,'island')
    await page.locator('.island-select').selectOption('hisarada')
    await item(page,'island').tap()
    assert.equal(await page.locator('.island-select').inputValue(),'hisarada')
    await back(page)
    await page.locator('.island-view').waitFor({state:'hidden'})
    await active(page,'city')

    await item(page,'map').tap()
    const map=panel(page,'Dünya haritası')
    await map.waitFor()
    await active(page,'map')
    assert.notEqual(await map.getAttribute('aria-modal'),'true')
    const mapSelect=map.getByLabel('Ada seç',{exact:true})
    await mapSelect.selectOption('hisarada')
    await item(page,'map').tap()
    assert.equal(await mapSelect.inputValue(),'hisarada')
    await item(page,'island').tap()
    await page.getByRole('region',{name:'Sahil Adası ada görünümü',exact:true}).waitFor()
    assert.equal(await page.locator('.island-select').inputValue(),'sahil')

    const alliance=item(page,'alliance')
    assert.equal(await alliance.isEnabled(),true)
    assert.ok(await alliance.getAttribute('aria-describedby'))
    await alliance.tap()
    const pact=panel(page,'İttifak')
    await pact.waitFor();await active(page,'alliance')
    await pact.getByText('İttifak kurmak için önce Elçilik kur.',{exact:true}).waitFor()
    assert.equal(await pact.getByLabel('İttifak adı',{exact:true}).count(),0)
    await checkSize(page)
    if (width===390 && !large) await page.screenshot({path:'visual-review/main-navigation/alliance-390.png',animations:'disabled'})
    if (width===360 && large) await page.screenshot({path:'visual-review/main-navigation/large-alliance-360.png',animations:'disabled'})
    await pact.getByRole('button',{name:'Elçiliği kur',exact:true}).tap()
    await page.locator('.building-inspector[data-building="elcilik"]').waitFor()
    await back(page)
    await pact.waitFor();await active(page,'alliance')
    await item(page,'objectives').tap()
    await panel(page,'Görev defteri').waitFor();await active(page,'objectives')
    await checkSize(page)
    await back(page)
    await active(page,'island')
    await page.getByRole('region',{name:'Sahil Adası ada görünümü',exact:true}).waitFor()
    await item(page,'city').tap();await active(page,'city')
    assert.deepEqual(errors,[])
    console.log(`${width}px ${large?'200% text':'normal'}: five tabs, atlas state, Embassy return, Back and touch targets`)
  } finally { await context.close() }
}
async function unlocked(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  try {
    const e=initialEmpire(at), game=e.cities[0].game
    game.buildings.elcilik=1;game.placement.elcilik=freePlotsFor(game,'elcilik')[0]
    await skipGuide(context);await seedSave(context,e)
    const page=await context.newPage()
    await page.addInitScript(t=>{Date.now=()=>t},at)
    await page.goto(qaOrigin('MAIN_NAV_QA_URL'));await enterGame(page)
    const alliance=item(page,'alliance')
    assert.equal(await alliance.getAttribute('aria-describedby'),null)
    await alliance.tap()
    const pact=panel(page,'İttifak')
    await pact.getByLabel('İttifak adı',{exact:true}).waitFor()
    await pact.getByRole('tab',{name:'Birliğe katıl',exact:true}).tap()
    await pact.locator('details.hint summary').tap()
    await pact.getByText('Katılmak için Elçilik 3. seviye ve üyelerle ortalama 5 ilişki gerekir.',{exact:true}).waitFor()
    console.log('Embassy 1 removes lock and enables founding form; joining still requires Embassy 3')
  } finally { await context.close() }
}
async function checkMainNavigation() {
  await fs.mkdir('visual-review/main-navigation',{recursive:true})
  const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try {
    for(const width of [360,390,430]) {
      await scenario(browser,width,false)
      await scenario(browser,width,true)
    }
    await unlocked(browser)
  } finally {await browser.close()}
}
if(require.main===module)checkMainNavigation().catch(e=>{console.error(e);process.exitCode=1})
module.exports={checkMainNavigation}
