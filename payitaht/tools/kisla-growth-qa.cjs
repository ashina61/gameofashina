/* Staged city screenshots and actual queue completion, on the static export. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { OBJECTIVES } = require('../lib/game/engine.ts')
const { SAVE_KEY, qaOrigin, seedSave, skipGuide, enterGame } = require('./lib/qa.cjs')

const assetName = level => level >= 20 ? '/parcel-v4/kisla-sm.webp' : `/parcel-growth/kisla-${[15,10,5,1].find(n => n <= level)}-sm.webp`

async function check(browser, width, level) {
  const start = Date.now()
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  const seed = initialEmpire(start)
  const g = seed.cities[0].game
  g.buildings.kisla = level - 1
  g.buildings.divan = 22
  g.placement.kisla = 7
  g.claimed = OBJECTIVES.map(o => o.id)
  g.queue = [{ id: 'kisla', kind: 'build', start: start - 2000, end: start + 90000 }]
  await skipGuide(context)
  await seedSave(context, seed)
  await context.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
  const page = await context.newPage()
  const errors = [], files = new Set()
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', r => { if (r.ok()) files.add(new URL(r.url()).pathname) })
  const seen = filename => [...files].some(p => p.endsWith(filename))
  try {
    await page.clock.install({ time: start })
    await page.goto(qaOrigin(), { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await enterGame(page)
    await page.waitForFunction(() => !!document.documentElement.dataset.parcelReview)
    const review = () => page.evaluate(() => JSON.parse(document.documentElement.dataset.parcelReview ?? '[]').find(x => x.id === 'kisla'))
    const before = await review()
    assert.equal(before.index, 7)
    assert.ok(seen(assetName(level - 1)), 'initial stage loaded')
    await page.clock.fastForward(91_000)
    await page.waitForFunction(([key,lv]) => JSON.parse(localStorage.getItem(key)).cities[0].game.buildings.kisla === lv, [SAVE_KEY,level])
    await page.waitForFunction(outline => {
      const k=JSON.parse(document.documentElement.dataset.parcelReview ?? '[]').find(x => x.id === 'kisla')
      return k && JSON.stringify(k.outline) !== outline
    }, JSON.stringify(before.outline))
    const after = await review()
    assert.equal(after.index, before.index)
    assert.ok(seen(assetName(level)), 'new stage loaded into city')
    assert.equal(await page.locator('canvas').count(), 1)
    if(process.env.KISLA_QA_OUT) await page.screenshot({path:`${process.env.KISLA_QA_OUT}/kisla-city-${level}-${width}.png`})
    if(width === 390){
      await page.evaluate(() => window.__payitahtQa.building('kisla'))
      await page.getByRole('tab', {name:'Gelişim',exact:true}).click()
      await page.getByText(/^Görsel gelişim/).click()
      const stages = page.getByRole('list', {name:'Binanın beş görünümü'})
      assert.equal(await stages.locator('img').count(), 5)
      assert.match(await stages.locator('[aria-current=step]').innerText(),new RegExp(`Seviye ${level}`))
      await stages.locator('[aria-current=step] img').scrollIntoViewIfNeeded()
      await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Binanın beş görünümü"] img')].every(e => e.complete && e.naturalWidth > 0))
      if(process.env.KISLA_QA_OUT) await page.screenshot({path:`${process.env.KISLA_QA_OUT}/kisla-panel-${level}.png`})
    }
    assert.deepEqual(errors, [])
    console.log(`${width}px | Kışla ${level - 1} → ${level}, same plot, different sprite`)
  } finally { await context.close() }
}
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try { for(const [width,level] of [[360,5],[390,10],[390,15],[430,20]]) await check(browser,width,level) }
  finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})
