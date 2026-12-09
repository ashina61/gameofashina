/* A real Nakliye order across reload, city change, and a warehouse-limited arrival. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { chromium } = require('playwright')
require('tsx/cjs')
const { SAVE_KEY, seedSave, skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire, foundColony, advanceEmpire } = require('../lib/game/empire.ts')
const { availableUnits, dispatchRaid, retreatMission } = require('../lib/game/expeditions.ts')
const { OBJECTIVES, capacity, freePlotsFor } = require('../lib/game/engine.ts')

const at = Date.UTC(2026, 11, 9, 12)
function fixture() {
  const initial = initialEmpire(at), origin = initial.cities[0].game
  for (const [id, level] of [['divan', 4], ['saray', 2], ['liman', 2]]) {
    origin.buildings[id] = level
    if (origin.placement[id] === null) origin.placement[id] = freePlotsFor(origin, id)[0]
  }
  origin.resources.gold = 3000; origin.resources.wood = 3000; origin.army.nakliye = 4
  origin.claimed = OBJECTIVES.map(o => o.id)
  const result = foundColony(initial, 'zeytin', at)
  assert.equal(result.error, undefined)
  const empire = result.empire
  for (const c of empire.cities) { c.game.workers.kereste = 0; c.game.forest.workers = 0 }
  empire.activeCityId = 'city-1'
  const receiving = empire.cities[1].game
  receiving.buildings.liman = 1
  receiving.placement.liman = 26
  receiving.resources.wood = capacity(receiving) - 25
  return empire
}
const save = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
const marker = page => page.evaluate(() => JSON.parse(document.documentElement.dataset.harbourCue ?? 'null'))
const measure = (page, id, direction) => page.waitForFunction(([id, direction]) => {
  const m = JSON.parse(document.documentElement.dataset.harbourCue ?? 'null')
  return m?.id === id && m.direction === direction
}, [id, direction])
async function enter(context, errors, time, initial) {
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', e => errors.push(e.message))
  if (initial) await seedSave(page, initial)
  await page.addInitScript(t => {
    window.qaVoyageNow = t
    Date.now = () => window.qaVoyageNow
    localStorage.setItem('payitaht-qa','1')
    localStorage.setItem('payitaht-hafif','kapali')
    localStorage.setItem('payitaht-gece','kapali')
  }, time)
  await page.goto(qaOrigin('HARBOUR_CUES_QA_URL'))
  await enterGame(page)
  await page.waitForFunction(() => window.__payitahtQa && document.documentElement.dataset.cityReady)
  return page
}
async function sendForm(page) {
  await page.evaluate(() => window.__payitahtQa.panel('cities'))
  await page.getByRole('tab', { name:'Nakliye', exact:true }).tap()
  await page.getByLabel('Varış şehri').selectOption('city-2')
  await page.getByLabel('Taşınacak kaynak').selectOption('wood')
  return page.getByRole('button', { name:'Gemileri gönder', exact:true })
}
async function coast(page, plot) {
  const x = plot === 25 ? 950 : plot === 26 ? 2370 : 1253
  await page.evaluate(x => document.dispatchEvent(new CustomEvent('payitaht-qa-camera', { detail: { x, y: 1740, zoom: .87 } })), x)
}
async function scenario(browser, width) {
  const ctx = await browser.newContext({ viewport:{width,height:800}, deviceScaleFactor:1, isMobile:true, hasTouch:true, reducedMotion:'no-preference', serviceWorkers:'block' })
  const errors = []
  try {
    await skipGuide(ctx)
    const initial = fixture()
    const first = await enter(ctx, errors, at, initial)
    const send = await sendForm(first)
    await first.getByLabel('Yük miktarı').fill('999999')
    assert.equal(await send.isDisabled(),true)
    assert.equal(await marker(first),null)
    await first.getByLabel('Yük miktarı').fill('100')
    await send.tap()
    await first.waitForFunction(key => JSON.parse(localStorage.getItem(key)).shipments.length === 1, SAVE_KEY)
    const [trip] = (await save(first)).shipments
    const afterDebit = (await save(first)).cities[0].game.resources.wood
    await first.getByRole('dialog', { name:'Şehirlerin', exact:true }).getByRole('button',{name:'Geri',exact:true}).tap()
    await measure(first, trip.id, 'out')
    const outbound = await marker(first)
    assert.ok(outbound.start.y < outbound.end.y)
    assert.equal(outbound.plot, initial.cities[0].game.placement.liman)
    assert.equal(outbound.kind,'merchant')
    if (width === 390) {
      await coast(first, outbound.plot)
      await first.waitForTimeout(350)
      await first.screenshot({path:'visual-review/harbour-cues/departure-390.png',animations:'disabled'})
    }
    await first.evaluate(() => window.__payitahtQa.panel('cities'))
    await first.locator('.civic-settlement').filter({ hasText: initial.cities[1].name }).tap()
    await first.waitForFunction(key => JSON.parse(localStorage.getItem(key)).activeCityId === 'city-2', SAVE_KEY)
    await first.waitForFunction(() => document.documentElement.dataset.cityReady)
    assert.equal(await marker(first),null,'wrong city replayed the departure')
    await first.close()

    const arrival = await enter(ctx, errors, trip.eta - 7000)
    assert.equal(await marker(arrival),null,'reopen replayed the departure')
    assert.equal((await save(arrival)).shipments[0].amount,100)
    if (width === 390) await coast(arrival,26)
    await arrival.evaluate(time => { window.qaVoyageNow = time }, trip.eta + 1000)
    await measure(arrival, trip.id, 'in')
    const inbound = await marker(arrival)
    assert.equal(inbound.plot,26)
    assert.ok(inbound.via && inbound.start.y > inbound.end.y,'the east dock approach must keep its sea bend')
    if (width === 390) {
      await arrival.waitForTimeout(2100)
      await arrival.screenshot({path:'visual-review/harbour-cues/arrival-390.png',animations:'disabled'})
    }
    await arrival.evaluate(time => { window.qaVoyageNow = time }, trip.eta + 6100)
    await arrival.waitForFunction(key => JSON.parse(localStorage.getItem(key)).shipments[0]?.amount === 75, SAVE_KEY)
    const after = await save(arrival)
    assert.equal(after.cities[0].game.resources.wood, afterDebit)
    assert.equal(after.cities[1].game.resources.wood, capacity(after.cities[1].game))
    await arrival.close()

    const waiting = await enter(ctx, errors, trip.eta + 12_000)
    assert.equal((await save(waiting)).shipments[0].amount,75)
    assert.equal(await marker(waiting),null,'unloading wait replayed the ship')
    assert.deepEqual(errors,[])
    console.log('Departure, city switch, reopen and partial cargo arrival passed at ' + width)
  } finally { await ctx.close() }
}

async function reducedScenario(browser) {
  const context = await browser.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'})
  try {
    await skipGuide(context)
    const page = await enter(context, [], at, fixture())
    const send = await sendForm(page)
    await page.getByLabel('Yük miktarı').fill('100')
    await send.tap()
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).shipments.length === 1, SAVE_KEY)
    await page.getByRole('dialog', { name:'Şehirlerin', exact:true }).getByRole('button',{name:'Geri',exact:true}).tap()
    await page.waitForTimeout(400)
    assert.equal(await marker(page),null)
    console.log('Reduced motion: real cargo still sails, cosmetic effect suppressed')
  } finally { await context.close() }
}

async function navalReturn(browser) {
  const context = await browser.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true,reducedMotion:'no-preference',serviceWorkers:'block'})
  try {
    const time = Date.UTC(2026, 10, 27, 18), initial = initialEmpire(time), game = initial.cities[0].game
    for (const [id, level] of Object.entries({divan:3,kisla:3,konut:4,hamam:1,liman:2,tersane:2})) {
      game.buildings[id] = level
      game.placement[id] ??= freePlotsFor(game,id)[0]
    }
    Object.assign(game.army, {yeniceri:60,okcu:20,kadirga:3,nakliye:2})
    game.claimed = OBJECTIVES.map(o=>o.id)
    const sent = dispatchRaid(initial,'zeytin-korsan',{yeniceri:60,okcu:20,kadirga:3},time)
    assert.equal(sent.error, undefined)
    const [raid] = sent.empire.missions
    const fight = advanceEmpire(sent.empire,raid.arriveAt+5000)
    assert.equal(fight.missions[0].battle.stage,'naval')
    const withdrawing = retreatMission(fight, raid.id, raid.arriveAt+5000)
    assert.equal(withdrawing.error,undefined)
    const [voyage] = withdrawing.empire.missions
    await skipGuide(context)
    const page = await enter(context,[],voyage.returnAt-7000,withdrawing.empire)
    assert.equal(await marker(page),null)
    assert.equal(availableUnits(await save(page),voyage.cityId).kadirga,0)
    await coast(page,game.placement.liman)
    await page.evaluate(t => { window.qaVoyageNow = t },voyage.returnAt+1000)
    await measure(page,voyage.id,'in')
    assert.equal((await marker(page)).kind,'warship')
    await page.evaluate(t => { window.qaVoyageNow = t },voyage.returnAt+6100)
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).missions.length === 0,SAVE_KEY)
    assert.equal(availableUnits(await save(page),voyage.cityId).kadirga,3)
    console.log('Real expedition withdrawal: warship approaches home and returns to free fleet once')
  } finally { await context.close() }
}

async function main() {
  await fs.mkdir('visual-review/harbour-cues',{recursive:true})
  const browser=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try {
    for (const width of [360,390,430]) await scenario(browser,width)
    await reducedScenario(browser)
    await navalReturn(browser)
  } finally { await browser.close() }
}
if (require.main === module) main().catch(e=>{console.error(e);process.exitCode=1})
module.exports = { checkHarbourCues: main }
