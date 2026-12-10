import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, cost, execute, initialGame, luxuryCost, merchantLimit } from './engine'
import { materialForecast } from './material-forecast'

test('reports actual missing marble and each rounded batch without spending the upgrade budget', () => {
  const g = initialGame(0)
  g.buildings.divan = 18
  g.buildings.ambar = 15
  g.buildings.carsi = 2
  g.buildings.ticaret_merkezi = 1
  g.luxury.mermer = 93.25
  const reserved = cost(g, 'divan').gold
  g.resources.gold = reserved + 1000
  const original = structuredClone(g)
  const f = materialForecast(g, 'divan', 'mermer')
  assert.equal(f.missing, Math.ceil(luxuryCost(g, 'divan').mermer! - 93.25))
  assert.ok(f.affordable > 0 && f.affordable < merchantLimit(g))
  assert.ok(f.batches > 1)
  assert.deepEqual(g, original)
  const trade = execute(g, { type: 'trade', id: 'mermer', side: 'buy', amount: f.affordable }, 0)
  assert.equal(trade.error, undefined)
  assert.equal(trade.game.resources.gold, g.resources.gold - f.batchCost)
  assert.ok(trade.game.resources.gold >= reserved)
  let balanced = { ...g, resources: { ...g.resources, gold: Math.min(100000, reserved + f.totalCost) } }
  const limit = merchantLimit(balanced)
  for (let left = f.missing; left > 0; left -= limit) {
    const quote = execute(balanced, { type: 'trade', id: 'mermer', side: 'buy', amount: Math.min(left, limit) }, 0)
    assert.equal(quote.error, undefined)
    balanced = quote.game
  }
  assert.equal(balanced.resources.gold, Math.min(100000, reserved + f.totalCost) - f.totalCost)
  assert.equal(materialForecast(balanced, 'divan', 'mermer').missing, 0)
})

test('only gives a local ETA with assigned miners and storage that can fit the requirement', () => {
  const g = initialGame(0)
  g.buildings.divan = 10
  g.buildings.ambar = 15
  assert.equal(materialForecast(g, 'divan', 'mermer').minutes, null)
  const a = execute(g, { type: 'miners', value: 3 }, 0).game
  const forecast = materialForecast(a, 'divan', 'mermer')
  assert.ok(forecast.minutes !== null && forecast.minutes > 0)
  assert.ok(advance(a, forecast.minutes * 60_000).luxury.mermer >= forecast.required)
  a.mine.specialty = 'kahve'
  assert.equal(materialForecast(a, 'divan', 'mermer').minutes, null)
  a.mine.specialty = 'mermer'
  a.buildings.divan = 31
  a.buildings.ambar = 1
  const full = materialForecast(a, 'divan', 'mermer')
  assert.equal(full.fits, false)
  assert.equal(full.minutes, null)
})

test('a confirmed Divanhane merchant order rechecks current stock and reserved akçe', () => {
  const g = initialGame(0)
  g.buildings.divan = 18
  g.buildings.ambar = 15
  g.buildings.carsi = 2
  const budget = cost(g, 'divan').gold
  g.resources.gold = budget + 600
  const before = structuredClone(g)
  const order = { type: 'trade', id: 'mermer', side: 'buy', amount: 100, reserveDivan: true } as const
  const bought = execute(g, order, 0)
  assert.equal(bought.error, undefined)
  assert.equal(bought.game.luxury.mermer, g.luxury.mermer + 100)
  assert.equal(bought.game.resources.gold, budget)
  assert.deepEqual(g, before)
  const repeated = execute(bought.game, order, 0)
  assert.match(repeated.error ?? '', /bütçe/)
  assert.deepEqual(repeated.game, bought.game)
  const almostFull = { ...g, luxury: { ...g.luxury, mermer: luxuryCost(g, 'divan').mermer! - 35 } }
  assert.match(execute(almostFull, order, 0).error ?? '', /ihtiyacı değişti/)
  assert.match(execute(g, { ...order, id:'kahve' }, 0).error ?? '', /ihtiyacı değişti/)
  assert.equal(execute(g, { ...order, id:'kahve', reserveDivan:false }, 0).error, undefined)
})

test('a stale protected quote cannot buy after Divanhane is queued or capped', () => {
  const g = initialGame(0)
  g.buildings.divan = 18
  g.buildings.ambar = 16
  g.buildings.carsi = 2
  const needed = cost(g, 'divan')
  g.resources.gold = 2 * needed.gold + 600
  g.resources.wood = needed.wood
  g.luxury.mermer = luxuryCost(g, 'divan').mermer!
  const queued = execute(g, { type: 'build', id: 'divan' }, 0)
  assert.equal(queued.error, undefined)
  const order = { type: 'trade', id: 'mermer', side: 'buy', amount: 100, reserveDivan: true } as const
  const stale = execute(queued.game, order, 0)
  assert.match(stale.error ?? '', /inşaat sırasında/)
  assert.deepEqual(stale.game, queued.game)
  assert.equal(execute(queued.game, { ...order, reserveDivan: false }, 0).error, undefined)

  const capped = initialGame(0)
  capped.buildings.divan = 32
  capped.buildings.ambar = 32
  capped.buildings.carsi = 2
  capped.resources.gold = cost(capped, 'divan').gold + 600
  assert.equal(materialForecast(capped, 'divan', 'mermer').affordable, 100)
  const max = execute(capped, order, 0)
  assert.match(max.error ?? '', /en yüksek seviyede/)
  assert.deepEqual(max.game, capped)
  assert.equal(execute(capped, { ...order, reserveDivan: false }, 0).error, undefined)
})
