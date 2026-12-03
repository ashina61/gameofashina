import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  advance, buildReason, execute, freePlotsFor, initialGame, LOCAL_PRODUCTION_RESOURCE,
  localProductionReason, LUXURY_IDS, LUXURY_NAMES, parseSave,
  type BuildingId, type Luxury,
} from './engine'

const now = 1_000_000
const licenses = Object.entries(LOCAL_PRODUCTION_RESOURCE) as [BuildingId, Luxury][]
function richCity(specialty: Luxury) {
  const g = initialGame(now)
  g.mine.specialty = specialty
  g.buildings.divan = 20
  g.buildings.kereste = 4
  g.resources = { gold: 60_000, wood: 60_000, knowledge: 60_000 }
  g.luxury = { mermer: 10_000, kahve: 10_000, kristal: 10_000, kukurt: 10_000 }
  g.research = ['bagcilik', 'camcilik', 'simya', 'optik', 'barut']
  return g
}

test('each luxury producer requires a matching local source, even with imports and no miners', () => {
  for (const [id, required] of licenses) for (const specialty of LUXURY_IDS) {
    const g = richCity(specialty)
    const plot = freePlotsFor(g, id)[0]
    assert.equal(g.mine.miners, 0)
    const result = execute(g, { type: 'build', id, plot }, now)
    if (specialty === required) {
      assert.equal(result.error, undefined)
      assert.equal(result.game.placement[id], plot)
      assert.equal(result.game.queue[0]?.id, id)
    } else {
      assert.equal(result.error, localProductionReason(g, id))
      assert.ok(result.error?.includes(LUXURY_NAMES[required].toLocaleLowerCase('tr')))
      assert.deepEqual(result.game.resources, g.resources)
      assert.deepEqual(result.game.luxury, g.luxury)
      assert.deepEqual(result.game.placement, g.placement)
      assert.deepEqual(result.game.queue, [])
    }
  }
})

test('import-using buildings and universal wood production remain available in every city', () => {
  for (const specialty of LUXURY_IDS) {
    const g = richCity(specialty)
    for (const id of ['kahvehane', 'ormanci', 'mahzen', 'gozlukcu', 'barutane', 'mimar'] as const)
      assert.equal(buildReason(g, id), null, `${id} on ${specialty}`)
  }
})

test('existing wrong-island workshops are grandfathered and old queued builds still finish', () => {
  const g = richCity('mermer')
  g.placement.camci = freePlotsFor(g, 'camci')[0]
  g.queue = [{ id: 'camci', kind: 'build', start: now, end: now + 45_000 }]
  const saved = parseSave(JSON.stringify(g))
  assert.ok(saved)
  assert.equal(saved.queue[0]?.id, 'camci')
  const completed = advance(saved, now + 45_000)
  assert.equal(completed.buildings.camci, 1)
  assert.equal(completed.placement.camci, g.placement.camci)
  assert.equal(buildReason(completed, 'camci'), null)
  assert.equal(execute(completed, { type: 'build', id: 'camci' }, now + 45_000).game.queue[0]?.id, 'camci')
})
