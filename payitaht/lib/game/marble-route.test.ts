import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, cost, execute, freePlots, freePlotsFor, luxuryCost } from './engine'
import { advanceEmpire, foundColony, initialEmpire, parseEmpire, shipmentDuration, shipmentReason, shipResources } from './empire'
import { materialForecast } from './material-forecast'

test('mermer: a partial purchase preserves upgrade money; proven alternatives are mining and colony transport', () => {
  const now = 1_000_000
  const start = initialEmpire(now), home = start.cities[0].game
  home.buildings.saray = 2; home.placement.saray = freePlots(home, 'sehir')[0]
  home.buildings.liman = 1; home.placement.liman = freePlots(home, 'liman')[0]
  home.army.nakliye = 4; home.resources = { gold: 3000, wood: 3000, knowledge: 700 }
  home.buildings.divan = 18; home.buildings.ambar = 15; home.buildings.carsi = 4; home.mine.miners = 6
  for (const id of ['ambar','carsi'] as const) home.placement[id] ??= freePlotsFor(home,id)[0]
  home.luxury.mermer = (luxuryCost(home, 'divan').mermer ?? 0) - 160
  const mine = materialForecast(home, 'divan', 'mermer')
  assert.equal(mine.minutes, 9)
  assert.equal(materialForecast(advance(home, now + mine.minutes * 60_000), 'divan', 'mermer').missing, 0)

  home.research.push('pusula', 'genisleme')
  const founding = foundColony(start, 'zeytin', now)
  assert.equal(founding.error, undefined)
  const e = founding.empire, dest = e.cities[1].game
  dest.buildings.divan = 18; dest.buildings.ambar = 15; dest.buildings.carsi = 4
  for (const id of ['ambar','carsi'] as const) dest.placement[id] ??= freePlotsFor(dest,id)[0]
  dest.luxury.mermer = (luxuryCost(dest, 'divan').mermer ?? 0) - 160
  dest.resources.gold = cost(dest, 'divan').gold + 600
  const quote = materialForecast(dest, 'divan', 'mermer')
  assert.equal(quote.minutes, null)
  const bought = execute(dest, { type: 'trade', id: 'mermer', side: 'buy', amount: quote.affordable, reserveDivan: true }, now)
  assert.equal(bought.error, undefined)
  assert.equal(quote.affordable, 100)
  assert.equal(bought.game.resources.gold, cost(dest, 'divan').gold)
  assert.equal(materialForecast(bought.game, 'divan', 'mermer').missing, 60)

  e.activeCityId = e.cities[0].id
  const to = e.cities[1].id
  const travel = shipmentDuration(e, to, 160)
  assert.equal(travel, 212_000)
  const send = shipResources(e, to, 'mermer', 160, now)
  assert.equal(send.error, undefined)
  assert.match(shipmentReason(send.empire, to, 'mermer', 160) ?? '', /seferde/)
  const reopened = parseEmpire(JSON.stringify(send.empire))
  const arrived = advanceEmpire(reopened, now + travel)
  assert.equal(materialForecast(arrived.cities[1].game, 'divan', 'mermer').missing, 0)
  assert.equal(advanceEmpire(arrived, now + travel + 1).cities[1].game.luxury.mermer, arrived.cities[1].game.luxury.mermer)
})
