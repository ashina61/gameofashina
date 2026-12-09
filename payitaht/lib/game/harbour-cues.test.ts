import test from 'node:test'
import assert from 'node:assert/strict'
import { harbourCues, landArmyReturned } from './harbour-cues'
import type { Mission } from './expeditions'
import type { Shipment } from './empire'

const shipment: Shipment = { id: 'cargo', from: 'port', to: 'island', resource: 'wood', amount: 100, eta: 40_000, ships: 1 }
const fleet: Mission = {
  id: 'fleet', kind: 'raid', cityId: 'port', npcId: 'r-kemer', units: { kadirga: 2, nakliye: 1 },
  departAt: 30_000, arriveAt: 35_000, returnAt: 40_000, resolved: false, loot: { gold: 0, wood: 0 },
}
const state = (activeCityId: string, shipments: Shipment[] = [], missions: Mission[] = []) => ({ activeCityId, shipments, missions })

test('a committed cargo sails once from its own port and is never replayed on restoration', () => {
  const empty = state('port'), departure = state('port', [shipment])
  assert.deepEqual(harbourCues(empty, departure, 30_000, 30_100), [{ direction: 'out', kind: 'merchant', id: 'cargo' }])
  assert.deepEqual(harbourCues(null, departure, 30_000, 30_100), [])
  assert.deepEqual(harbourCues(state('island'), departure, 30_000, 30_100), [])
  assert.deepEqual(harbourCues(departure, departure, 30_100, 30_500), [])
  assert.deepEqual(harbourCues(state('elsewhere'), state('elsewhere', [shipment]), 30_000, 30_100), [])
  assert.deepEqual(harbourCues(departure, empty, 39_900, 40_100), [])
})

test('arrival is shown at the receiving port only once, including cargo waiting to unload', () => {
  const inbound = state('island', [shipment])
  const waiting = state('island', [{ ...shipment, amount: 75 }])
  assert.deepEqual(harbourCues(inbound, waiting, 39_900, 40_100), [{ direction: 'in', kind: 'merchant', id: 'cargo' }])
  assert.deepEqual(harbourCues(waiting, state('island'), 40_100, 40_900), [])
  assert.deepEqual(harbourCues(inbound, state('island'), 24_000, 40_100), [])
})

test('ship departure and surviving homebound fleet are distinct from spy and land orders', () => {
  const town = state('port')
  const orders = [fleet,
    { ...fleet, id: 'spy', kind: 'spy' as const, units: { casus: 1 } },
    { ...fleet, id: 'walk', units: { mizrakci: 1 } },
    { ...fleet, id: 'islet', kind: 'piracy' as const },
    { ...fleet, id: 'foreign', cityId: 'island' },
  ]
  assert.deepEqual(harbourCues(town, state('port', [], orders), 29_900, 30_100),
    [{ direction: 'out', kind: 'warship', id: 'fleet' }])
  const finished = { ...fleet, resolved: true }
  assert.deepEqual(harbourCues(state('port', [], [finished]), town, 39_900, 40_100),
    [{ direction: 'in', kind: 'warship', id: 'fleet' }])
  for (const m of [fleet, { ...finished, stationed: true }, { ...finished, units: {} }]) {
    assert.deepEqual(harbourCues(state('port', [], [m]), town, 39_900, 40_100), [])
  }
  assert.deepEqual(harbourCues(town, state('port', [shipment], [fleet]), 30_000, 30_100).map(c => c.id), ['cargo','fleet'])
})

test('only a returning local land army keeps the old march cue', () => {
  const walking = { ...fleet, units: { mizrakci: 2 }, resolved: true }
  assert.equal(landArmyReturned(state('port', [], [walking]), state('port'), 39_900, 40_100), true)
  assert.equal(landArmyReturned(state('port', [], [walking]), state('island'), 39_900, 40_100), false)
  assert.equal(landArmyReturned(state('port', [], [{ ...walking, kind:'spy' }]), state('port'), 39_900, 40_100), false)
})
