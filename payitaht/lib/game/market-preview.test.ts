import test from 'node:test'
import assert from 'node:assert/strict'
import { activeCity, initialEmpire } from './empire'
import { acceptOffer, compareOfferPrices, marketOffers, offerReason, type MarketOffer } from './rivals'
const now = Date.UTC(2026, 10, 27, 18)

test('market orders player purchases cheapest first and sales highest first', () => {
  const make = (side: MarketOffer['side']) => [4, 2, 6].map(price => ({ id: String(price), rivalId: 'r-sakiz', side, good: 'wood' as const, amount: 100, price }))
  assert.deepEqual(make('sell').sort(compareOfferPrices).map(o => o.price), [2, 4, 6])
  assert.deepEqual(make('buy').sort(compareOfferPrices).map(o => o.price), [6, 4, 2])
})
test('purchase preview agrees with command and never spends resources', () => {
  const empire = initialEmpire(now), game = activeCity(empire).game
  const offer = marketOffers(empire, now).find(o => o.side === 'sell')!
  game.resources.gold = 0
  const before = JSON.stringify(empire), reason = offerReason(empire, offer)
  assert.match(reason!, /akçe gerekli/)
  assert.equal(acceptOffer(empire, offer.id, now).error, reason)
  assert.equal(JSON.stringify(empire), before)
  game.resources.gold = Math.round(offer.amount * offer.price)
  assert.equal(offerReason(empire, offer), undefined)
  const result = acceptOffer(empire, offer.id, now)
  assert.equal(result.error, undefined)
  assert.equal(activeCity(result.empire).game.resources.gold, 0)
  assert.ok(result.empire.world?.deliveries.some(d => d.id === `d-${offer.id}`))
})
test('sale preview explains port, fleet and stock failures in command order', () => {
  const e = initialEmpire(now), g = activeCity(e).game
  const o: MarketOffer = { id: 'preview', rivalId: 'r-sakiz', side: 'buy', good: 'wood', amount: 100, price: 2 }
  g.buildings.liman = 0
  assert.match(offerReason(e, o)!, /Limanı gerekli/)
  g.buildings.liman = 1; g.army.nakliye = 0
  assert.match(offerReason(e, o)!, /boş ticaret gemileri/)
  g.army.nakliye = 10; g.resources.wood = 99
  assert.equal(offerReason(e, o), 'Bu kadar malın yok.')
  g.resources.wood = 100
  assert.equal(offerReason(e, o), undefined)
})

test('standard market purchase matches its quote and preserves the ETA through saves', async () => {
  const { advanceEmpire, parseEmpire } = await import('./empire')
  const { atlasActivities } = await import('./atlas-activity')
  const { idleMerchants } = await import('./expeditions')
  const { marketDeliveryTiming, rivalById } = await import('./rivals')
  const e = initialEmpire(now, 'standard-1x'), city = activeCity(e), g = city.game
  g.resources.gold = 4000; g.resources.wood = 100; g.workers.kereste = 0
  const offer = marketOffers(e, now).find(o => o.side === 'sell' && o.good === 'wood')!
  const from = rivalById(offer.rivalId)!.islandId
  const quote = marketDeliveryTiming(g, from, city.islandId, offer.amount)
  const { empire, error } = acceptOffer(e, offer.id, now)
  assert.equal(error, undefined)
  const d = empire.world!.deliveries[0]
  assert.equal(d.eta, now + quote.totalMs)
  assert.equal(d.loadedAt, now + quote.loadingMs)
  assert.equal(idleMerchants(empire), idleMerchants(e))
  assert.equal(atlasActivities(empire, now).find(a => a.id === 'delivery:' + d.id)?.progress, 0)
  const saved = parseEmpire(JSON.stringify(empire))
  assert.deepEqual(saved.world!.deliveries[0], d)
  const before = advanceEmpire(saved, d.eta - 1)
  assert.equal(activeCity(before).game.resources.wood, 100)
  const after = advanceEmpire(before, d.eta)
  assert.equal(activeCity(after).game.resources.wood, 100 + offer.amount)
  assert.equal(activeCity(advanceEmpire(after, d.eta + 1000)).game.resources.wood, 100 + offer.amount)
})

test('standard sale reserves actual merchant ships until the money returns, even across reload', async () => {
  const { advanceEmpire, parseEmpire } = await import('./empire')
  const { atlasActivities } = await import('./atlas-activity')
  const { freePlotsFor } = await import('./engine')
  const { idleMerchants, shipCargo } = await import('./expeditions')
  const { marketDeliveryTiming, rivalById } = await import('./rivals')
  const e = initialEmpire(now, 'standard-1x'), city = activeCity(e), g = city.game
  g.placement.liman = freePlotsFor(g, 'liman')[0]; g.buildings.liman = 1; g.resources.gold = 100
  const offers = marketOffers(e, now).filter(o => o.side === 'buy')
  const offer = offers.find(o => o.good === 'wood')!
  const other = offers.find(o => o.id !== offer.id)!
  const from = rivalById(offer.rivalId)!.islandId
  const quote = marketDeliveryTiming(g, from, city.islandId, offer.amount, true)
  g.workers.kereste = 0; g.resources.wood = 900; g.army.nakliye = Math.ceil(offer.amount / shipCargo(g))
  const { empire, error } = acceptOffer(e, offer.id, now)
  assert.equal(error, undefined)
  const d = empire.world!.deliveries[0]
  assert.equal(d.eta, now + quote.totalMs)
  assert.equal(d.turnAt, now + quote.loadingMs + quote.legMs)
  assert.equal(activeCity(empire).game.resources.wood, 900 - offer.amount)
  assert.equal(idleMerchants(empire), 0)
  assert.match(acceptOffer(empire, other.id, now).error!, /boş ticaret gemileri 0/)
  const loaded = parseEmpire(JSON.stringify(empire))
  const mark = atlasActivities(loaded, d.loadedAt!).find(a => a.id === 'delivery:' + d.id)
  assert.equal(mark?.from, city.islandId)
  assert.equal(atlasActivities(loaded, d.turnAt!).find(a => a.id === mark?.id)?.from, from)
  const pre = advanceEmpire(loaded, d.eta - 1)
  assert.equal(idleMerchants(pre), 0)
  const pay = Math.round(offer.amount * offer.price)
  for (const at of [d.eta, d.eta + 1000]) {
    const result = advanceEmpire(pre, at)
    const baseAt = activeCity(advanceEmpire(e, at)).game.resources.gold
    assert.ok(Math.abs(activeCity(result).game.resources.gold - baseAt - pay) < 1e-6)
    assert.deepEqual(result.world!.deliveries, [])
    assert.equal(idleMerchants(result), g.army.nakliye)
  }
})
