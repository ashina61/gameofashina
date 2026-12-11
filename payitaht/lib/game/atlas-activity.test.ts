import test from 'node:test'
import assert from 'node:assert/strict'
import { atlasActivities, atlasBadgePosition, atlasRoute, groupAtlasMarkers } from './atlas-activity'
import { initialEmpire, shipmentDuration } from './empire'
import { NPC_SETTLEMENTS } from './expeditions'

const now = 1_800_000_000_000
function fixture() {
  const e = initialEmpire(now)
  e.cities.push({ ...structuredClone(e.cities[0]), id: 'colony', islandId: 'zeytin', name: 'İkinci şehir' })
  return e
}
test('atlas cargo uses its source city loading duration even when another city is active', () => {
  const e = fixture(), from = e.cities[0]
  const duration = shipmentDuration(e, 'colony', 100)
  e.shipments.push({ id: 'load', from: from.id, to: 'colony', resource: 'wood', amount: 100, eta: now + duration / 2, ships: 2 })
  e.activeCityId = 'colony'
  const before = structuredClone(e)
  const [a] = atlasActivities(e, now)
  assert.equal(a.progress, .5)
  assert.equal(a.kind, 'cargo')
  assert.match(a.detail, /100.*2 ticaret/)
  assert.deepEqual(e, before)
  assert.equal(atlasActivities(e, now + duration).length, 0)
})
test('atlas includes outbound, stationed and returning armies with correct destinations', () => {
  const e = fixture(), npc = NPC_SETTLEMENTS.find(n => n.islandId === 'zeytin')!
  e.missions = [{ id: 'army', cityId: e.cities[0].id, npcId: npc.id, kind: 'raid', units: { mizrakci: 5 }, departAt: now - 100, arriveAt: now + 100, returnAt: now + 300, resolved: false, loot: { gold: 0, wood: 0 } }]
  let a = atlasActivities(e, now)[0]
  assert.equal(a.progress, .5)
  assert.equal(a.to, 'zeytin')
  e.missions[0].stationed = true
  a = atlasActivities(e, now)[0]
  assert.equal(a.eta, undefined)
  assert.equal(a.progress, 1)
  e.missions[0].stationed = false
  e.missions[0].resolved = true
  a = atlasActivities(e, now + 200)[0]
  assert.equal(a.to, e.cities[0].islandId)
  assert.equal(a.progress, .5)
})
test('atlas curve endpoints and midpoint match the rendered route; invalid references are skipped', () => {
  const start = atlasRoute('sahil', 'zeytin', 0), end = atlasRoute('sahil', 'zeytin', 1), middle = atlasRoute('sahil', 'zeytin', .5)
  assert.equal(start.x, 4.75 * 44)
  assert.equal(end.x, 8.75 * 44)
  assert.notEqual(middle.y, (start.y + end.y) / 2)
  assert.equal(start.path, middle.path)
  const e = fixture()
  e.shipments.push({ id: 'missing', from: 'gone', to: 'colony', resource: 'wood', amount: 10, eta: now + 1000 })
  assert.deepEqual(atlasActivities(e, now), [])
})

test('dense trade and expedition markers cluster at departure and arrival, while a spare marker remains separate', () => {
  for (const progress of [.1, .9]) {
    const cargo = atlasRoute('sahil', 'zeytin', progress, 44, .31)
    const army = atlasRoute('sahil', 'zeytin', progress, 44, -.27)
    const markers = [{ id: 'cargo-1', ...cargo }, { id: 'cargo-2', ...cargo }, { id: 'mission', ...army }, { id: 'spare', x: 50, y: 700 }]
    const groups = groupAtlasMarkers(markers)
    assert.deepEqual(groups.map(g => g.length), [3, 1])
    assert.deepEqual(groupAtlasMarkers([...markers].reverse()), groups)
    assert.deepEqual(new Set(groups[0].map(m => m.id)), new Set(['cargo-1', 'cargo-2', 'mission']))
    const point = atlasBadgePosition(cargo, [cargo], 900, 900)
    assert.ok(Math.hypot(point.x - cargo.x, point.y - cargo.y) >= 54)
  }
  assert.deepEqual(groupAtlasMarkers([]), [])
})
