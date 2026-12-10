import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, capacity, cost, duration, execute, freePlotsFor, initialGame, luxuryCost, luxuryProduction, offlineProductionWindow, parseSave, rates } from './engine'
import { initialEmpire, parseEmpire } from './empire'
const H = 3_600_000, start = Date.UTC(2026, 11, 10)

test('1× pays per citizen hour and the Town Hall uses Gameforge baseline costs and seconds', () => {
  const g = initialGame(start, 'standard-1x')
  g.buildings.medrese = 1
  g.workers.kereste = 10; g.workers.medrese = 4
  g.forest.workers = 5; g.mine.miners = 4
  const r = rates(g)
  assert.ok(Math.abs(r.wood * 60 - 15) < 1e-8)
  assert.ok(Math.abs(r.knowledge * 60 - 4) < 1e-8)
  assert.ok(Math.abs(luxuryProduction(g).mermer * 60 - 4) < 1e-8)
  assert.equal(cost(g, 'divan').wood, 119)
  assert.equal(duration(g, 'divan'), 458)
  g.buildings.divan = 19
  assert.equal(cost(g, 'divan').wood, 38_944)
  assert.equal(luxuryCost(g, 'divan').mermer, 40_916)
  assert.equal(duration(g, 'divan'), 35_833)
})

test('1× points unlock a study once without another timer, and preserve already scheduled work', () => {
  const g = initialGame(start, 'standard-1x')
  g.buildings.medrese = 1; g.placement.medrese = freePlotsFor(g, 'medrese')[0]
  const done = execute(g, { type: 'research', id: 'tools' }, start)
  assert.equal(done.error, undefined)
  assert.equal(done.game.study, null)
  assert.equal(done.game.resources.knowledge, 10)
  assert.ok(done.game.research.includes('tools'))
  const blocked = execute(done.game, { type: 'research', id: 'tools' }, start)
  assert.ok(blocked.error)
  assert.equal(blocked.game.resources.knowledge, 10)
  const stored = initialGame(start)
  stored.buildings.medrese = 1; stored.placement.medrese = freePlotsFor(stored, 'medrese')[0]
  const legacy = execute(stored, { type: 'research', id: 'tools' }, start).game
  legacy.progressionPace = 'standard-1x'
  const load = parseSave(JSON.stringify(legacy))
  assert.equal(load.study?.end, start + 30000)
  assert.ok(advance(load, start + 30000).research.includes('tools'))
})

test('a 1× city keeps producing beyond its old time limit but respects stock and zero treasury', () => {
  const g = initialGame(start, 'standard-1x')
  assert.equal(offlineProductionWindow(g, start + 48 * H).cutoff, start + 48 * H)
  const next = advance(g, start + 48 * H)
  assert.ok(next.resources.wood >= g.resources.wood + 48 * 20 - .001)
  assert.ok(next.resources.wood <= capacity(g))
  const loaded = parseEmpire(JSON.stringify(initialEmpire(start, 'standard-1x')))
  assert.equal(loaded.cities[0].game.progressionPace,'standard-1x')
  next.buildings.medrese = 4; next.workers.medrese = 80; next.workers.kereste = 20
  assert.ok(rates(next).gold < 0)
  assert.equal(advance(next, next.updatedAt + H * 48).resources.gold, 0)
  assert.equal(parseEmpire(JSON.stringify(initialEmpire(start))).cities[0].game.progressionPace, undefined)
})

test('slower city economy also tempers AI growth and siege dues without changing old worlds', async () => {
  const { RIVALS, world, rivalLevel } = await import('./rivals')
  const { siegeTribute } = await import('./expeditions')
  const fast = initialEmpire(start), classic = initialEmpire(start, 'standard-1x')
  world(fast); world(classic)
  assert.equal(rivalLevel(fast, RIVALS[0], start + 36*H), RIVALS[0].base + 7)
  assert.equal(rivalLevel(classic, RIVALS[0], start + 36*H), RIVALS[0].base + 1)
  const siege = { id:'s', rivalId:RIVALS[0].id, cityId:'city-1', kind:'occupy' as const, level:8, since:start, tick:start, troops:{} }
  assert.equal(siegeTribute(siege, fast.cities[0].game),720)
  assert.equal(siegeTribute(siege, classic.cities[0].game),40)
})
