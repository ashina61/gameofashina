import assert from 'node:assert/strict'
import test from 'node:test'
import { cargoPlan } from './cargo-plan'
import { advanceEmpire, initialEmpire, shipResources } from './empire'
import { capacity, cost, initialGame, luxuryCost } from './engine'
import type { ProgressionPace } from './core/standard-pace'

const now = Date.UTC(2026, 11, 11)
function fixture(pace?: ProgressionPace) {
  const e = initialEmpire(now, pace), a = e.cities[0].game
  a.army.nakliye = 8
  a.buildings.liman = 2
  a.workers.kereste = 0; a.forest.workers = 0
  a.buildings.divan = 5; a.luxury.mermer = 1200
  const b = initialGame(now, pace)
  b.workers.kereste = 0; b.forest.workers = 0
  b.buildings.divan = 5; b.luxury.mermer = 10
  const c = initialGame(now, pace)
  e.cities.push({ id:'b', islandId:'zeytin', name:'Zeytin', game:b }, { id:'c', islandId:'akcam', name:'Akçam', game:c })
  return { e, a, b, c }
}

test('estimates are per city and resource; only the explicit send debits cargo in either pace', () => {
  for (const pace of [undefined, 'standard-1x'] as const) {
    const { e, a, b } = fixture(pace)
    e.shipments.push({ id:'existing', from:'c', to:'b', resource:'mermer', ships:1, amount:35, eta:now+3600_000 })
    e.shipments.push({ id:'wood', from:'c', to:'b', resource:'wood', ships:1, amount:40, eta:now+3600_000 })
    const prior = structuredClone(e)
    const plan = cargoPlan(e, 'b', 'mermer')!
    const need = luxuryCost(b, 'divan').mermer!
    assert.equal(plan.incoming, 35)
    assert.equal(plan.room, capacity(b)-10)
    assert.equal(plan.uncommittedRoom, capacity(b)-45)
    assert.equal(plan.missing, need-45)
    assert.equal(plan.keep, luxuryCost(a, 'divan').mermer)
    assert.ok(plan.suggested > 0)
    assert.ok(a.luxury.mermer - plan.suggested >= plan.keep)
    assert.equal(cargoPlan(e, 'b', 'wood')?.incoming, 40)
    assert.equal(cargoPlan(e, 'c', 'mermer')?.incoming, 0)
    assert.equal(cargoPlan(e, e.cities[0].id, 'mermer'), null)
    assert.deepEqual(e, prior)
    const send = shipResources(e, 'b', 'mermer', plan.suggested, now)
    assert.equal(send.error, undefined)
    const sent = send.empire.shipments.find(s => s.from === e.cities[0].id)!
    assert.equal(send.empire.cities[0].game.luxury.mermer, a.luxury.mermer - plan.suggested)
    const time = Math.max(sent.eta, now+3600_000) + 1000
    const end = advanceEmpire(send.empire, time)
    assert.equal(end.cities[1].game.luxury.mermer, b.luxury.mermer+35+plan.suggested)
    assert.equal(advanceEmpire(end, time+1000).cities[1].game.luxury.mermer, end.cities[1].game.luxury.mermer)
  }
})

test('full and already-promised storage never auto-fills an oversize load; manual waiting remains supported', () => {
  const { e, a, b } = fixture()
  b.resources.wood = capacity(b)-30
  a.resources.wood = cost(a,'divan').wood + 300
  e.shipments.push({ id:'incoming', from:'c', to:'b', resource:'wood', ships:1, amount:50, eta:now+60000 })
  let plan = cargoPlan(e, 'b', 'wood')!
  assert.equal(plan.room,30)
  assert.equal(plan.uncommittedRoom,0)
  assert.equal(plan.fit,0)
  assert.equal(plan.suggested,0)
  const send = shipResources(e,'b','wood',120,now)
  assert.equal(send.error,undefined)
  const ended = advanceEmpire(send.empire, now+3600_000)
  assert.equal(ended.cities[1].game.resources.wood,capacity(b))
  assert.equal(ended.shipments.reduce((total,s)=>total+s.amount,0),140)
  a.resources.wood=1
  b.resources.wood=0
  plan=cargoPlan(e,'b','wood')!
  assert.ok(plan.missing>0)
  assert.equal(plan.suggested,0)
  assert.equal(cargoPlan(e,'invalid','wood'),null)
})
