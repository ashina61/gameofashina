const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { qaOrigin, SAVE_KEY, skipGuide, enterGame } = require('./lib/qa.cjs')
const { initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { freePlotsFor } = require('../lib/game/engine.ts')

const START = Date.UTC(2026, 11, 11, 10)
async function check(browser, width) {
  const context = await browser.newContext({viewport:{width,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'})
  try {
    const fixture = initialEmpire(START, 'standard-1x'), city = fixture.cities[0].game
    city.placement.elcilik = freePlotsFor(city, 'elcilik')[0]; city.buildings.elcilik = 1
    assert.equal(parseEmpire(JSON.stringify(fixture)).cities[0].game.buildings.elcilik, 1)
    await skipGuide(context)
    await context.addInitScript(([key, save]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, save) }, [SAVE_KEY, JSON.stringify(fixture)])
    const page = await context.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.clock.install({time:START})
    await page.goto(qaOrigin(), {waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(()=>!!document.documentElement.dataset.cityReady)
    await page.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    const state = ()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY)
    const nav = page.getByRole('navigation',{name:'Oyun menüsü'})
    const alliance = nav.getByRole('button',{name:/^İttifak/})
    const daily = async()=>{
      await nav.getByRole('button',{name:/^Görevler/}).tap()
      await page.getByRole('tab',{name:/^Günlük/}).tap()
      const forest = page.getByText('Ada ormanına 100 kereste bağışla',{exact:true})
      await forest.waitFor({timeout:8000}).catch(async error=>{
        console.error('Daily state:',(await state()).daily,await page.locator('.quest-daily-list').allTextContents()); throw error
      })
    }
    const weekly = async()=>{
      await alliance.tap()
      await page.getByRole('tab',{name:'Görevler',exact:true}).tap()
      await page.getByRole('heading',{name:'İttifak görevleri',exact:true}).waitFor()
    }
    await alliance.tap()
    await page.getByLabel('İttifak adı',{exact:true}).fill('Sahil Birliği')
    await page.getByLabel('Kısaltma',{exact:true}).fill('SB')
    await page.getByRole('button',{name:'İttifakı kur',exact:true}).tap()
    await page.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k)).world?.pact,SAVE_KEY)
    await weekly()
    for(const label of ['Şehirlerinde altı inşaat tamamla','Ada ormanlarına toplam 600 kereste bağışla','İttifaka yeni bir üye kazandır'])
      await page.getByText(label,{exact:true}).waitFor()
    assert.equal(await page.getByText('İki nakliye gönder',{exact:true}).count(),0)
    assert.equal(await page.getByText('İki casus görevi düzenle',{exact:true}).count(),0)
    await daily()
    assert.equal(await page.locator('.quest-daily-card').count(),2)
    const select = nav.getByRole('button',{name:/^Ada/})
    await select.tap()
    await page.locator('.island-forest').tap()
    const manageForest=page.getByRole('button',{name:'Ormanı yönet',exact:true})
    const upgradeForest=page.getByRole('tab',{name:'Gelişim',exact:true})
    await manageForest.or(upgradeForest).first().waitFor()
    if (!await upgradeForest.isVisible()) await manageForest.tap()
    await upgradeForest.tap()
    const amounts=page.getByRole('group',{name:'Kereste bağış miktarı'})
    await amounts.getByRole('button',{name:'100',exact:true}).tap()
    const donate100=page.getByRole('button',{name:'100 kereste bağışla',exact:true})
    const box=await donate100.boundingBox()
    assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width + 1)
    await donate100.tap()
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).cities[0].game.stats.donated===100,SAVE_KEY)
    await amounts.getByRole('button',{name:'500',exact:true}).tap()
    await page.getByRole('button',{name:'500 kereste bağışla',exact:true}).tap()
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).cities[0].game.stats.donated===600,SAVE_KEY)
    await weekly()
    const weeklyCard=page.locator('.goal-card').filter({hasText:'Ada ormanlarına toplam 600 kereste bağışla'})
    const claimWeekly=weeklyCard.getByRole('button',{name:'Ödülü al',exact:true})
    if(width===390&&process.env.WEEKLY_SCREENSHOT){
      await claimWeekly.scrollIntoViewIfNeeded(); await page.screenshot({path:process.env.WEEKLY_SCREENSHOT})
    }
    await claimWeekly.tap()
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).world.pact.goals.claimed.includes('forest600'),SAVE_KEY)
    await weeklyCard.getByRole('button',{name:'Alındı',exact:true}).waitFor()
    await daily()
    const dailyCard=page.locator('.quest-daily-card').filter({hasText:'Ada ormanına 100 kereste bağışla'})
    const claimDaily=dailyCard.getByRole('button',{name:'Ödülü al',exact:true})
    const before=await state()
    if(width===390&&process.env.DAILY_SCREENSHOT){
      await claimDaily.scrollIntoViewIfNeeded(); await page.screenshot({path:process.env.DAILY_SCREENSHOT})
    }
    await claimDaily.tap()
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).daily.claimed.includes('forest100'),SAVE_KEY)
    const after=await state()
    assert.ok(Math.abs(after.cities[0].game.resources.gold-before.cities[0].game.resources.gold-150)<2)
    await page.reload({waitUntil:'domcontentloaded'})
    await enterGame(page)
    await page.waitForFunction(()=>!!document.documentElement.dataset.cityReady)
    await daily()
    assert.equal(await claimDaily.count(),0)
    assert.deepEqual((await state()).world.pact.goals.claimed,['forest600'])
    assert.deepEqual(errors,[])
    console.log(width,'1×: two early dailies and three reachable pact goals; 100+500 actual wood donation; both claims persist once.')
  }finally{await context.close()}
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{for(const width of [360,390,430])await check(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
