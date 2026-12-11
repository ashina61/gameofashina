const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { SAVE_KEY, skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { execute } = require('../lib/game/engine.ts')
const { world } = require('../lib/game/rivals.ts')

const START = Date.UTC(2026, 11, 11, 9)
async function check(browser, {width, osReduce, gameReduce}) {
  const fixture=initialEmpire(START,'standard-1x')
  world(fixture).lighthouseRestored=true
  const order=execute(fixture.cities[0].game,{type:'build',id:'divan'},START)
  assert.equal(order.error,undefined)
  fixture.cities[0].game=order.game
  const build=order.game.queue[0]
  assert.equal(build.end-build.start,458_000)
  parseEmpire(JSON.stringify(fixture))

  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:osReduce?'reduce':'no-preference'})
  try {
    await skipGuide(ctx)
    await ctx.addInitScript(([key,save,quiet])=>{
      if(!localStorage.getItem(key)) localStorage.setItem(key,save)
      if(quiet)localStorage.setItem('payitaht-hareket','az')
    },[SAVE_KEY,JSON.stringify(fixture),gameReduce])
    const page=await ctx.newPage(), errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.clock.install({time:START})
    async function enter() {
      await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'})
      await enterGame(page)
      await page.waitForFunction(()=>!!document.documentElement.dataset.cityReady)
      await page.addStyleTag({content:'html{font-size:130%!important}'})
    }
    await enter()
    const stash=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY)
    const buildMark=page.locator('.game-progress-seal[data-progress="build"]')
    const medal=page.locator('.game-progress-seal[data-progress="achievement"]')
    const expectedAnimation=osReduce||gameReduce?'none':'game-progress-seal-in'
    async function snap(toast, path) {
      if(width!==390||!path)return
      await toast.evaluate(async el=>{
        await Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{})))
        await Promise.all([...el.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})))
      })
      await page.screenshot({path})
    }
    assert.equal(await buildMark.count(),0)
    const delta=await page.evaluate(end=>end-Date.now(),build.end)
    await page.clock.fastForward(Math.max(0,delta)+1100)
    await buildMark.waitFor()
    const afterBuild=await stash()
    assert.equal(afterBuild.cities[0].game.buildings.divan,2)
    assert.equal(afterBuild.cities[0].game.stats.builds,1)
    const toast=page.locator('.game-progress-toast').filter({has:buildMark})
    await toast.getByText('Divanhane tamamlandı · Seviye 2',{exact:true}).waitFor()
    assert.equal(await buildMark.evaluate(el=>getComputedStyle(el).animationName),expectedAnimation)
    assert.equal(await buildMark.count(),1)
    await snap(toast,process.env.BUILD_SEAL_SCREENSHOT)
    await page.clock.runFor(3200)
    await page.getByRole('navigation',{name:'Oyun menüsü'}).getByRole('button',{name:/^Görevler/}).tap()
    await page.getByRole('tab',{name:/^Başarımlar/}).tap()
    const filter=page.getByRole('button',{name:/^Ödül hazır ·/})
    if(width===360)await filter.tap()
    const card=page.locator('details[data-milestone="lighthouse"]')
    const claim=card.getByRole('button',{name:'Ödülü al',exact:true})
    assert.equal(await medal.count(),0)
    await claim.press('Enter')
    await medal.waitFor()
    const afterClaim=await stash()
    assert.deepEqual(afterClaim.milestones,['lighthouse'])
    assert.ok(Math.abs(afterClaim.cities[0].game.resources.knowledge-afterBuild.cities[0].game.resources.knowledge-60)<.1)
    const minted=page.locator('.game-progress-toast').filter({has:medal})
    await minted.getByText('Nişan kazanıldı · Denizin ışığı',{exact:true}).waitFor()
    assert.equal(await medal.evaluate(el=>getComputedStyle(el).animationName),expectedAnimation)
    const focused=width===360?filter:card.locator('summary')
    await page.waitForFunction(sel=>document.activeElement===document.querySelector(sel),
      width===360?'.quest-achievement-filter button:nth-child(2)':'details[data-milestone="lighthouse"] > summary')
    assert.equal(await focused.count(),1)
    if(width!==360)assert.equal(await page.locator('.quest-achievement').first().getAttribute('data-milestone'),'lighthouse')
    await snap(minted,process.env.MEDAL_SEAL_SCREENSHOT)
    await enter()
    assert.equal(await buildMark.count(),0)
    assert.equal(await medal.count(),0)
    const reloaded=await stash()
    assert.equal(reloaded.cities[0].game.buildings.divan,2)
    assert.equal(reloaded.cities[0].game.stats.builds,1)
    assert.deepEqual(reloaded.milestones,['lighthouse'])
    assert.deepEqual(errors,[])
    console.log(width,expectedAnimation,'exact 1× completion, successful medal, focus restored, no replay on reload')
  }finally{await ctx.close()}
}
;(async()=>{
  const b=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try {
    for(const params of [{width:390},{width:360,osReduce:true},{width:430,gameReduce:true}])await check(b,params)
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
