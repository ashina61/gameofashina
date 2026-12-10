import test from 'node:test'
import assert from 'node:assert/strict'
import { initialEmpire } from './empire'
import { setPace, type Pace } from './ai'
import { relate } from './rivals'
import { considerWar } from './rivals/diplomacy'
const start = 1_000_000, day = 24 * 3600_000
function trial(pace: Pace, age: number, hostile: boolean, colony: boolean) {
  const empire = setPace(initialEmpire(start), pace, start).empire
  empire.cities[0].game.buildings.divan = 8
  if (colony) empire.cities.push({ id: 'city-2', name: 'Koloni', islandId: 'zeytin', game: initialEmpire(start).cities[0].game })
  if (hostile) relate(empire, 'r-kemer', -50)
  for (let slot = 100; slot < 300 && !empire.threats?.length; slot++) considerWar(empire, start + age * day, slot)
  return empire.threats?.length ?? 0
}
test('the first week shields only an unprovoked one-city start on normal or calm', () => {
  assert.equal(trial('normal', 3, false, false), 0)
  assert.equal(trial('sakin', 5, false, false), 0)
  assert.ok(trial('normal', 7, false, false))
  assert.ok(trial('normal', 3, true, false))
  assert.ok(trial('normal', 3, false, true))
  assert.ok(trial('hareketli', 3, false, false))
})
