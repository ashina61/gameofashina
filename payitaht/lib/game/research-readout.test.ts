import test from 'node:test'
import assert from 'node:assert/strict'
import { capacity, futureCost, initialGame } from './engine'
import { researchPointReadout, researchReadout } from './research-readout'

const now = Date.UTC(2026,11,10)
test('research does not promise a time until requirements and a usable scholar rate are present', () => {
  const city = initialGame(now, 'standard-1x')
  city.resources.knowledge = 0
  assert.equal(researchReadout(city, 'genisleme'), null)
  city.buildings.medrese = 3
  city.research.push('pusula')
  assert.deepEqual(researchReadout(city, 'genisleme'), { kind: 'scholars' })
  city.workers.medrese = 4
  assert.deepEqual(researchReadout(city, 'genisleme'), { kind: 'estimate', minutes: 4500, limited: false })
  city.resources.knowledge = 300
  assert.equal(researchReadout(city, 'genisleme'), null)
})
test('legacy forecasts warn if production needs more than one absence', () => {
  const city = initialGame(now)
  city.buildings.medrese = 10
  city.buildings.ambar = 0
  city.resources.knowledge = 0
  city.workers.medrese = 1
  city.research.push('burokrasi')
  const before = structuredClone(city), expected = researchReadout(city, 'utopya')
  assert.equal(expected?.kind, 'estimate')
  assert.ok(expected?.kind === 'estimate' && expected.limited && expected.minutes > 8 * 60)
  assert.ok(capacity(city) > 2400)
  assert.deepEqual(city, before)
})

test('a future research above the warehouse capacity cannot get a false countdown', () => {
  const city = initialGame(now, 'standard-1x')
  city.buildings.medrese = 4
  city.workers.medrese = 25
  const cost = futureCost(4)
  assert.ok(cost > capacity(city))
  assert.deepEqual(researchPointReadout(city, cost), { kind: 'storage', limit: capacity(city) })
  city.buildings.ambar = 3
  assert.equal(researchPointReadout(city, cost)?.kind, 'estimate')
})
