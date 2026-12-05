import assert from 'node:assert/strict'
import test from 'node:test'
import { capacity, execute, initialGame } from './engine'
import { exchangeQuote } from './exchange-preview'

test('exchange preview matches actual debit and floored credit at multiple levels', () => {
  for (const level of [1,2,12,32]) {
    const g = initialGame(Date.now());g.buildings.kara_pazar = level;g.resources.wood = 1000
    const q = exchangeQuote(g, 'wood', 'kristal', 301)
    const result = execute(g, { type: 'exchange', from: 'wood', to: 'kristal', amount: q.amount }, g.updatedAt)
    assert.equal(q.reason, null);assert.equal(result.error, undefined)
    assert.equal(g.resources.wood - result.game.resources.wood, q.amount)
    assert.equal(result.game.luxury.kristal - g.luxury.kristal, q.received)
  }
})
test('exchange preview blocks shortage, party limit and target storage before spending', () => {
  const g = initialGame(Date.now());g.buildings.kara_pazar = 1;g.resources.wood = 1000
  assert.match(exchangeQuote(g,'wood','kristal',401).reason!, /Parti/)
  g.resources.wood = 5;assert.match(exchangeQuote(g,'wood','kristal',100).reason!, /stoğu/)
  g.resources.wood = 1000;g.luxury.kristal = capacity(g)
  assert.match(exchangeQuote(g,'wood','kristal',100).reason!, /ambarda/)
  const result = execute(g, { type:'exchange',from:'wood',to:'kristal',amount:100 }, g.updatedAt)
  assert.ok(result.error);assert.equal(result.game.resources.wood, 1000)
})
test('exchange preview covers unbuilt, invalid and zero-output requests', () => {
  const g = initialGame(Date.now());g.buildings.kara_pazar = 0
  assert.match(exchangeQuote(g,'wood','kristal',100).reason!, /Kara Pazar/)
  g.buildings.kara_pazar = 1
  for(const n of [0,-1,NaN,Infinity])assert.ok(exchangeQuote(g,'wood','kristal',n).reason)
  assert.match(exchangeQuote(g,'wood','wood',100).reason!, /farklı/)
  assert.match(exchangeQuote(g,'wood','kristal',1).reason!, /hiç mal/)
})

test('max fills partial storage without donating rounded-off goods', () => {
  const g = initialGame(Date.now());g.buildings.kara_pazar = 1;g.resources.wood = 1000
  g.luxury.kristal = capacity(g) - 10
  const oversized = exchangeQuote(g, 'wood', 'kristal', 400)
  assert.match(oversized.reason!, /ambarda/)
  assert.equal(oversized.max, 31)
  const q = exchangeQuote(g, 'wood', 'kristal', oversized.max)
  assert.equal(q.received, 10)
  assert.equal(q.reason, null)
  assert.equal(exchangeQuote(g, 'wood', 'kristal', q.max - 1).received, 9)
  const actual = execute(g, { type: 'exchange', from: 'wood', to: 'kristal', amount: q.max }, g.updatedAt)
  assert.equal(actual.error, undefined)
  assert.equal(actual.game.resources.wood, 969)
  assert.equal(actual.game.luxury.kristal, capacity(g))
  assert.equal(exchangeQuote(actual.game, 'wood', 'kristal', q.max).max, 0)
})

test('max respects stock and batch at decimal rates and disables empty or identical goods', () => {
  for (const level of [1, 2, 7, 12, 32]) {
    const g = initialGame(Date.now());g.buildings.kara_pazar = level;g.buildings.ambar = 32
    for (const stock of [0, 1, 34.8, 77, 35000]) {
      g.resources.wood = stock
      for (const room of [0, 0.5, 1, 10, 20000]) {
        g.luxury.kristal = Math.max(0, capacity(g) - room)
        const q = exchangeQuote(g, 'wood', 'kristal', 1)
        const payout = Math.min(Math.floor(q.room), Math.floor(Math.min(Math.floor(stock), q.limit) / q.rate))
        const max = exchangeQuote(g, 'wood', 'kristal', q.max)
        assert.equal(max.received, payout, [level, stock, room].join('/'))
        assert.equal(q.max === 0, payout === 0)
        if (q.max > 0) {
          assert.equal(max.reason, null)
          assert.ok(exchangeQuote(g, 'wood', 'kristal', q.max - 1).received < payout)
        }
      }
    }
    assert.equal(exchangeQuote(g, 'wood', 'wood', 100).max, 0)
    g.buildings.kara_pazar = 0
    assert.equal(exchangeQuote(g, 'wood', 'kristal', 100).max, 0)
  }
})
