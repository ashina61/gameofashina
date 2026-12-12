/* Mobile-width QA for real queue completion and an unchanged city canvas. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { SAVE_KEY, qaOrigin, seedSave, skipGuide, enterGame } = require('./lib/qa.cjs')
const { WALL_GROWTH } = require("../lib/game/city-map/parcel-wall-ring.ts")
const cases = WALL_GROWTH.map(({level,towerCount},i)=>[ [360,360,390,390,430][i],level,WALL_GROWTH[i-1]?.level??0,towerCount ])
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{
    for (const [width,level,previous,towers] of cases){
      const start=Date.UTC(2026,11,3,10), seed=initialEmpire(start),g=seed.cities[0].game
      g.buildings.surlar=level-1
      g.buildings.divan=25
      g.claimed=OBJECTIVES.map(o=>o.id)
      g.queue=[{id:'surlar',kind:'build',start:start-2000,end:start+90000}]
      const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'})
      try{
        await skipGuide(ctx);await seedSave(ctx,seed);await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
        const page=await ctx.newPage(),errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        await page.clock.install({time:start});await page.goto(qaOrigin());await enterGame(page)
        const review=()=>page.evaluate(()=>JSON.parse(document.documentElement.dataset.wallReview??'null'))
        await page.waitForFunction(()=>!!document.documentElement.dataset.wallReview)
        const before=await review()
        assert.equal(before.stage,level===1?0:previous)
        await page.evaluate(()=>{window.__testCanvas=document.querySelector('canvas')})
        await page.clock.fastForward(91000)
        await page.waitForFunction(([key,lv])=>JSON.parse(localStorage.getItem(key)).cities[0].game.buildings.surlar===lv,[SAVE_KEY,level])
        await page.waitForFunction(lv=>JSON.parse(document.documentElement.dataset.wallReview??'null')?.stage===lv,level)
        const after=await review()
        assert.equal(after.towers,towers)
        assert.ok(after.towers>before.towers,"upgrade must add visible towers")
        assert.deepEqual(after.gate,before.gate)
        assert.equal(await page.evaluate(()=>document.querySelector('canvas')===window.__testCanvas),true)
        assert.deepEqual(errors,[])
        console.log(width,level-1,'→',level,'|',after.towers,'burç')
      } finally {await ctx.close()}
    }
  } finally { await browser.close() }
}
run().catch(error=>{console.error(error);process.exitCode=1})
