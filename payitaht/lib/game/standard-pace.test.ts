import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, capacity, cost, duration, execute, freePlotsFor, initialGame, luxuryCost, luxuryProduction, offlineProductionWindow, parseSave, rates } from './engine'
import { foundColony, initialEmpire, ISLANDS, MAX_CITIES, parseEmpire } from './empire'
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

test('standard forest donation uses published thresholds and a persistent independent upgrade', async () => {
  const { forestCapacity, forestUpgradeCost } = await import('./engine')
  const g = initialGame(start, 'standard-1x')
  g.resources.wood = 3000
  assert.equal(forestCapacity(g), 30)
  assert.equal(forestUpgradeCost(1, g), 499)
  const r = execute(g, {type:'forestDonate', amount:1405}, start)
  assert.equal(r.error, undefined)
  assert.equal(r.game.forest.level, 1)
  assert.equal(r.game.forest.wood, 906)
  assert.equal(r.game.resources.wood, 1595)
  assert.equal(r.game.forest.upgradeEnd, start + 1_457_000)
  assert.equal(r.game.queue.length, 0)
  const saved = parseSave(JSON.stringify(r.game))
  assert.equal(saved.forest.upgradeEnd, start + 1_457_000)
  assert.equal(advance(saved, start + 1_456_999).forest.level, 1)
  const next = advance(saved,start + 1_457_000)
  assert.equal(next.forest.level, 2)
  assert.equal(forestCapacity(next), 40)
  assert.equal(next.forest.upgradeEnd, start + (1457 + 2056) * 1000)
  const end = advance(saved,start + (1457 + 2056) * 1000)
  assert.equal(end.forest.level, 3)
  assert.equal(end.forest.upgradeEnd, undefined)
  assert.equal(end.forest.wood, 0)
  assert.equal(end.stats.donated, 1405)
  assert.equal(advance(end,end.updatedAt + H).forest.level, 3)
  const legacy = initialGame(start)
  const oldResult = execute(legacy, {type:'forestDonate', amount:400}, start).game
  assert.equal(oldResult.forest.level,2)
  assert.equal(oldResult.forest.upgradeEnd,undefined)
})

test('last standard forest level does not charge unneeded timber', async () => {
  const { forestUpgradeCost, forestCapacity } = await import('./engine')
  const g = initialGame(start,'standard-1x')
  g.forest.level = 24
  const last = forestUpgradeCost(24,g)
  g.forest.wood = last - 100
  assert.equal(last,511_358)
  const a = execute(g,{type:'forestDonate', amount:250},start)
  assert.equal(a.game.resources.wood, g.resources.wood-100)
  assert.equal(a.game.stats.donated,100)
  assert.equal(a.game.forest.wood,0)
  assert.equal(a.game.forest.upgradeEnd,start + 67_328_000)
  const b = execute(a.game,{type:'forestDonate', amount:250},start)
  assert.match(b.error ?? '', /karşılandı/)
  assert.equal(b.game.resources.wood, a.game.resources.wood)
  const done = advance(a.game,start + 67_328_000)
  assert.equal(done.forest.level,25)
  assert.equal(forestCapacity(done),566)
})

test('a new standard Palace requires Expansion but old worlds and started projects stay valid', async () => {
  const { buildReason } = await import('./engine')
  const g = initialGame(start,'standard-1x')
  g.buildings.divan = 3
  g.resources = {gold:4000,wood:4000,knowledge:500}
  const plot = freePlotsFor(g,'saray')[0]
  assert.match(buildReason(g,'saray') ?? '', /Genişleme/)
  const rejected = execute(g, {type:'build',id:'saray',plot},start)
  assert.match(rejected.error ?? '', /Genişleme/)
  assert.deepEqual(rejected.game.resources,g.resources)
  delete g.progressionPace
  const previous = execute(g,{type:'build',id:'saray',plot},start).game
  assert.equal(previous.queue.length,1)
  previous.progressionPace = 'standard-1x'
  assert.equal(advance(previous, previous.queue[0].end).buildings.saray,1)
  g.progressionPace = 'standard-1x'
  g.research.push('pusula','genisleme')
  assert.equal(execute(g, {type:'build',id:'saray',plot},start).error,undefined)
})

test('an empire cannot plant a 13th city even with resources and a vacant island', () => {
  for (const pace of ['standard-1x', undefined] as const) {
    const empire = initialEmpire(start, pace), capital = empire.cities[0]
    capital.game.buildings.divan = 20
    capital.game.buildings.saray = 15
    capital.game.buildings.liman = 8
    capital.game.buildings.ambar = 15
    capital.game.army.nakliye = 12
    capital.game.research.push('pusula','genisleme')
    capital.game.resources.gold = 100_000
    capital.game.resources.wood = 100_000
    const coastalIslands = ISLANDS.filter(i => i.id !== capital.islandId)
    empire.cities.push(...coastalIslands.slice(0, MAX_CITIES - 1).map((island, i) =>
      ({ ...structuredClone(capital), id: `city-${i + 2}`, islandId: island.id })))
    assert.equal(MAX_CITIES, 12)
    const result = foundColony(empire, coastalIslands[MAX_CITIES - 1].id, start)
    assert.match(result.error ?? '', /Şehir sınırına ulaştın/)
    assert.equal(result.empire.cities.length, 12)
    assert.equal(result.empire.colonyVoyage, undefined)
    assert.equal(result.empire.cities[0].game.resources.gold, 100_000)
    assert.equal(result.empire.cities[0].game.resources.wood, 100_000)
  }
})
