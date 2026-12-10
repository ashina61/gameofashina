import test from 'node:test'
import assert from 'node:assert/strict'
import { initialEmpire } from './empire'
import { setPace, type Pace } from './ai'
import { relate, RIVALS } from './rivals'
import { considerWar } from './rivals/diplomacy'
const start = 1_000_000, hour = 3600_000, day = 24 * hour
function arrival(pace: Pace, age: number, hostile: boolean, count: number) {
  const e = setPace(initialEmpire(start), pace, start).empire
  e.cities[0].game.buildings.divan = 8
  for (let i = 2; i <= count; i++) e.cities.push({ id: `city-${i}`, name: 'Koloni', islandId: 'zeytin', game: initialEmpire(start).cities[0].game })
  if (hostile) for (const rival of RIVALS) relate(e, rival.id, -50)
  for (let s = 100; s < 300 && !e.threats?.length; s++) considerWar(e, start + age * day, s)
  assert.equal(e.threats?.length ?? 0, 1, 'deterministic declaration expected')
  const hours = (e.threats![0].arriveAt - start - age * day) / hour
  assert.ok(e.world?.messages.some(message => message.subject === 'Savaş ilanı' && message.body.includes(`${hours} saat`)))
  assert.ok(e.cities[0].game.log.some(entry => entry.text.includes(`${hours} saat`)))
  return hours
}
test('early unprovoked AI gives one real day to respond, not a free defense', () => {
  assert.equal(arrival('normal', 6, false, 2), 24)
  assert.equal(arrival('sakin', 6, false, 2), 24)
  assert.equal(arrival('normal', 6, true, 2), 2)
  assert.equal(arrival('hareketli', 6, false, 2), 2)
  assert.equal(arrival('normal', 14, false, 2), 2)
  assert.equal(arrival('normal', 6, false, 3), 2)
})
