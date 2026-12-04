import test from 'node:test'
import assert from 'node:assert/strict'
import { initialEmpire, activeCity } from './empire'
import { capacity } from './engine'
import { postOffer, cancelOffer, cancelOfferReason } from './rivals'
const now = Date.UTC(2026, 11, 4)
function prepared(good: 'wood' | 'mermer' = 'wood') {
  const e = initialEmpire(now), g = activeCity(e).game
  g.buildings.ticaret_merkezi = 1
  g.resources.wood = 500; g.luxury.mermer = 500
  const posted = postOffer(e, good, 200, 100, now)
  assert.equal(posted.error, undefined)
  return posted.empire
}
for (const good of ['wood', 'mermer'] as const) {
  test(`${good}: withdrawal preserves full and partially fitting goods until all fit`, () => {
    const e = prepared(good), g = activeCity(e).game, id = e.world!.offers[0].id
    const setStock = (n: number) => { if (good === 'wood') g.resources.wood = n; else g.luxury.mermer = n }
    for (const room of [0, 100, 199.5]) {
      setStock(capacity(g) - room)
      const before = JSON.stringify(e), reason = cancelOfferReason(e, id)
      assert.ok(reason)
      const result = cancelOffer(e, id, now)
      assert.equal(result.error, reason)
      assert.equal(result.empire.world!.offers[0].left, 200)
      assert.equal(JSON.stringify(e), before)
      assert.equal(good === 'wood' ? activeCity(result.empire).game.resources.wood : activeCity(result.empire).game.luxury.mermer, capacity(g) - room)
    }
    setStock(capacity(g) - 200)
    assert.equal(cancelOfferReason(e, id), undefined)
    const result = cancelOffer(e, id, now)
    assert.equal(result.error, undefined)
    assert.equal(result.empire.world!.offers.length, 0)
    assert.equal(good === 'wood' ? activeCity(result.empire).game.resources.wood : activeCity(result.empire).game.luxury.mermer, capacity(g))
    assert.equal(cancelOffer(result.empire, id, now).error, 'Teklif bulunamadı.')
  })
}
