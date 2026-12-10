const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
require('tsx/cjs')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES, cost, freePlotsFor } = require('../lib/game/engine.ts')
const { materialForecast } = require('../lib/game/material-forecast.ts')
const { skipGuide, seedSave, enterGame, qaOrigin, SAVE_KEY } = require('./lib/qa.cjs')
const num = n => n.toLocaleString('tr-TR')
async function main() {
  const now = Date.UTC(2026, 11, 10, 13)
  const base = initialEmpire(now)
  const g = base.cities[0].game
  g.buildings.divan = 18
  for (const [id, level] of [['ambar', 15], ['carsi', 4]]) {
    g.placement[id] = freePlotsFor(g, id)[0]
    g.buildings[id] = level
  }
  g.claimed = OBJECTIVES.map(o => o.id)
  g.luxury.mermer = 1950
  g.mine.miners = 6
  g.resources.gold = cost(g, 'divan').gold + 600
  g.resources.wood = cost(g, 'divan').wood
  const out = path.resolve('visual-review/material-supply')
  await fs.mkdir(out, { recursive: true })
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH, args: ['--no-sandbox','--enable-unsafe-swiftshader'] })
  try {
    for (const width of [360,390,430]) {
      const c = await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'})
      await skipGuide(c); await seedSave(c,base); await c.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
      const page = await c.newPage()
      await page.clock.setFixedTime(now); await page.goto(qaOrigin('MATERIAL_SUPPLY_QA_URL')); await enterGame(page)
      await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
      await page.evaluate(() => window.__payitahtQa.building('divan'))
      if (await page.locator('.building-inspector-details').isVisible()) await page.locator('.building-inspector-details').click()
      const panel = page.getByRole('dialog',{name:'Divanhane sayfası'})
      await panel.waitFor()
      const stock = () => page.evaluate(k => { const x=JSON.parse(localStorage.getItem(k)).cities[0].game; return [x.resources.gold,x.luxury.mermer,x.queue] },SAVE_KEY)
      const snapshot = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).cities[0].game,SAVE_KEY)
      const before = await stock()
      const f=materialForecast(snapshot,'divan','mermer')
      const details=panel.locator('.bp-marble-supply:visible')
      assert.equal(await details.count(),1)
      assert.match(await details.locator('summary').innerText(),new RegExp(num(f.missing).replaceAll('.','\\.')+' mermer eksik'))
      await details.locator('summary').click()
      assert.match(await details.innerText(),/Ada madeni: Mevcut üretimle/)
      assert.ok((await details.innerText()).includes(num(f.totalCost)+' akçe'))
      assert.ok((await details.innerText()).includes(num(f.affordable)+' mermer alabilirsin'), JSON.stringify({quote:f, text:await details.innerText()}))
      assert.equal(await panel.locator('.bp-action-footer button').isDisabled(),true)
      const check=()=>details.evaluate(el=>{ const s=el.closest('.bp-scroll'); const r=el.getBoundingClientRect(); return r.left>=-1 && r.right<=innerWidth+1 && s.scrollWidth<=s.clientWidth+1 })
      assert.equal(await check(),true)
      if (width===390) {
        await details.scrollIntoViewIfNeeded()
        await page.screenshot({animations:'disabled',path:path.join(out,'divanhane-mermer-390.png')})
      }
      await details.evaluate(el=>{const all=[el,...el.querySelectorAll('*')], sizes=all.map(x=>parseFloat(getComputedStyle(x).fontSize));all.forEach((x,i)=>x.style.setProperty('font-size',sizes[i]*1.5+'px','important'))})
      assert.equal(await check(),true,'large text remains within the scroll region')
      assert.deepEqual(await stock(),before,'reading an offer or mine estimate does not buy or start a build')
      await c.close()
      console.log('Divanhane material supply passed:',width)
    }
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
