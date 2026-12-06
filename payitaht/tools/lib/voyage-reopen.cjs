const assert = require('node:assert/strict')
const { SAVE_KEY, qaOrigin } = require('./qa.cjs')

const snapshot = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)

async function closeGamePage(page) {
  await Promise.all([page.waitForEvent('close', { timeout: 15_000 }), page.close({ runBeforeUnload: true })])
}

async function reopen(context, at, errors) {
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  // A new document uses the same storage; no fixture is installed on reopen.
  await page.addInitScript(t => { Date.now = () => t }, at)
  await page.goto(qaOrigin())
  await page.getByRole('button', { name: 'Devam et', exact: true }).click()
  await page.waitForFunction(() => window.__payitahtQa)
  return page
}

async function assertVoyageReopens(page, errors, kind) {
  const context = page.context()
  const before = await snapshot(page)
  const cargo = kind === 'cargo'
  const trips = e => cargo ? e.shipments : e.missions.filter(m => m.kind === 'deploy')
  const stock = (e, id) => {
    const city = e.cities.find(c => c.id === id).game
    return cargo ? city.resources.wood : city.army.mizrakci
  }
  const [trip] = trips(before)
  assert.equal(trips(before).length, 1)
  const [from, to, firstArrival, completion, amount] = cargo
    ? [trip.from, trip.to, trip.eta, trip.eta, trip.amount]
    : [trip.cityId, trip.npcId, trip.arriveAt, trip.returnAt, trip.units.mizrakci]
  assert.equal(amount, cargo ? 100 : 3)
  await closeGamePage(page)

  const underway = await reopen(context, firstArrival - 15_000, errors)
  const inTransit = await snapshot(underway)
  assert.deepEqual(trips(inTransit), [trip], 'the original voyage must remain in progress')
  assert.equal(stock(inTransit, to), stock(before, to), 'no early delivery')
  assert.equal(stock(inTransit, from), stock(before, from), 'no repeated origin debit')
  await closeGamePage(underway)

  const arrived = await reopen(context, completion + 5_000, errors)
  const settled = await snapshot(arrived)
  assert.deepEqual(trips(settled), [], 'arrived voyage must clear')
  assert.equal(stock(settled, to), stock(before, to) + amount, 'exactly one delivery')
  assert.equal(stock(settled, from), stock(before, from) - (cargo ? 0 : amount))
  await closeGamePage(arrived)

  const again = await reopen(context, completion + 15_000, errors)
  const reopened = await snapshot(again)
  assert.deepEqual(trips(reopened), [], 'settled voyage must not reappear')
  assert.equal(stock(reopened, to), stock(settled, to), 'delivery must not duplicate')
  assert.equal(stock(reopened, from), stock(settled, from))
  assert.equal(reopened.activeCityId, before.activeCityId)
  assert.equal(reopened.cities.length, before.cities.length)
  await closeGamePage(again)
}

module.exports = { assertVoyageReopens }
