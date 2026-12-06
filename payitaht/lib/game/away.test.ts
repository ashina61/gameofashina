import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advanceEmpire, initialEmpire } from './empire'
import { execute, offlineCapHours } from './engine'
import { awayLength, awaySummary } from './away'

const now = 30_000_000

test('a short break gives no summary; a long one lists finished work and gains', () => {
  const start = advanceEmpire(initialEmpire(now), now)
  const c = start.cities[0]
  const res = execute(c.game, { type: 'build', id: 'divan' }, now)
  assert.equal(res.error, undefined)
  c.game = res.game
  assert.equal(awaySummary(start, advanceEmpire(start, now + 5 * 60_000)), null)
  const later = advanceEmpire(start, now + 3 * 3600_000)
  const s = awaySummary(start, later)!
  assert.ok(s)
  assert.equal(s.minutes, 180)
  assert.ok(s.built.some(b => b.startsWith('Divanhane 2')), s.built.join())
  assert.ok(s.gained.gold > 0)
  assert.equal(awayLength(s.minutes), '3 saat')
  assert.equal(awayLength(26 * 60 + 5), '1 gün 2 saat')
})

test('a 30-day absence: the summary carries world events and says production stopped at the offline cap', () => {
  const t0 = 10_000_000
  const before = advanceEmpire(initialEmpire(t0), t0)
  const after = advanceEmpire(before, t0 + 30 * 24 * 3600_000)
  const s = awaySummary(before, after)!
  assert.ok(s, 'summary exists')
  assert.deepEqual(s.cappedCities, [{ name: before.cities[0].name, hours: offlineCapHours(before.cities[0].game) }])
  assert.ok(s.news.length + s.reports.length > 0, 'rival news or reports happened while away')
})

test('offline return card uses each city’s opening warehouse and reports only clipped cities', () => {
  const before = advanceEmpire(initialEmpire(now), now)
  const capital = before.cities[0]
  const colony = structuredClone(capital)
  colony.id = 'city-2'
  colony.islandId = 'akcam'
  colony.name = 'İkincikent'
  colony.game.buildings.ambar = 4
  before.cities.push(colony)
  capital.game.buildings.ambar = 1
  const hour = 3600_000
  capital.game.queue.push({ kind: 'build', id: 'ambar', start: now, end: now + hour })
  assert.deepEqual(awaySummary(before, advanceEmpire(before, now + 9 * hour))?.cappedCities, [])
  const after = advanceEmpire(before, now + 9 * hour + 1)
  assert.equal(after.cities[0].game.buildings.ambar, 2)
  assert.deepEqual(awaySummary(before, after)?.cappedCities, [{ name: capital.name, hours: 9 }])
  const late = advanceEmpire(before, now + 13 * hour)
  assert.deepEqual(awaySummary(before, late)?.cappedCities, [
    { name: capital.name, hours: 9 }, { name: colony.name, hours: 12 },
  ])
})
