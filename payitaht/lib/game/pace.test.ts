import { test } from 'node:test'
import assert from 'node:assert/strict'
import { botTurn, dayReached, loginTimes, paceCurve, paceStudy } from './pace'
import { advance, initialGame, offlineProductionWindow } from './engine'

test('the pace bot keeps growing the city: curves never fall and more logins mean faster growth', () => {
  const active = paceCurve('aktif', 7), thrice = paceCurve('gunde3', 7), once = paceCurve('gunde1', 7)
  for (const c of [active, thrice, once]) for (let i = 1; i < c.length; i++) assert.ok(c[i] >= c[i - 1])
  assert.ok(active[6] >= thrice[6] && thrice[6] >= once[6], `${active[6]} ≥ ${thrice[6]} ≥ ${once[6]}`)
  assert.ok((dayReached(thrice, 10) ?? 99) <= 5, 'three logins a day reach Divanhane 10 within five days')
})

test('day-end reporting does not turn midnight into a logged-in production window', () => {
  const H = 3_600_000
  let played = initialGame(0), lost = 0
  for (const login of [...loginTimes('gunde1', 0), ...loginTimes('gunde1', 1)]) {
    lost += login - offlineProductionWindow(played, login).cutoff
    played = botTurn(played, login)
  }
  const through = 48 * H
  const expected = advance(played, through)
  const day = paceStudy('gunde1', 2)[1]
  assert.deepEqual([day.gold, day.wood, day.divan], [
    Math.floor(expected.resources.gold), Math.floor(expected.resources.wood), expected.buildings.divan,
  ])
  assert.equal(day.hoursUncredited, (lost + through - offlineProductionWindow(played, through).cutoff) / H)
  assert.ok(day.hoursUncredited > 0)
})

test('the audit observes actual merchant charges without changing the default tempo', () => {
  const started = initialGame(0)
  started.buildings.divan = 14
  started.buildings.carsi = 2
  started.resources.gold = 20_000
  started.luxury.mermer = 0
  const before = JSON.stringify(started)
  const charges: number[] = []
  const plain = botTurn(started, 0)
  const observed = botTurn(started, 0, { bought: (_order, paid) => charges.push(paid) })
  assert.deepEqual(observed, plain)
  assert.ok(charges.some(paid => paid > 0), 'the fixture exercises successful merchant purchases')
  let attempted = 0
  const limited = botTurn(started, 0, {
    limit: () => { attempted++; return 0 },
    bought: () => assert.fail('no merchant order should have been placed'),
  })
  assert.ok(attempted > 0)
  assert.ok(limited.resources.gold > plain.resources.gold)
  assert.equal(JSON.stringify(started), before)
})
