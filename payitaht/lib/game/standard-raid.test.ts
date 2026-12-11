import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceEmpire, initialEmpire, parseEmpire } from './empire'
import { dispatchRaid, targetInfo } from './expeditions'
import { freePlotsFor } from './engine'
const H=3_600_000, at=Date.UTC(2026,11,11,8)
function city(standard = true) {
  const e=initialEmpire(at, standard?'standard-1x':undefined), g=e.cities[0].game
  g.buildings.divan=3; g.buildings.kisla=1; g.placement.kisla=freePlotsFor(g,'kisla')[0]
  g.army.mizrakci=25; g.workers.kereste=0; g.forest.workers=0
  return e
}
test('the teaching raid keeps its original loot and credits it once in 1×', () => {
  const e=city(), base=e.cities[0].game.resources.wood
  const r=dispatchRaid(e,'sahil-koy',{mizrakci:25},at)
  assert.equal(r.error,undefined)
  const home=advanceEmpire(parseEmpire(JSON.stringify(r.empire)),at+H/2)
  assert.equal(home.cities[0].game.army.mizrakci,23)
  assert.equal(home.cities[0].game.resources.wood,base+414)
  assert.equal(home.npcs?.['sahil-koy'].level,2)
  assert.equal(advanceEmpire(home,at+H).cities[0].game.resources.wood,base+414)
})
test('repeat and other independent targets use the 1× loot pool, not the accelerated refill', () => {
  const e=city(), legacy=city(false), npc='sahil-koy'
  const first=targetInfo(e,npc,at)!
  assert.deepEqual(first.loot,targetInfo(legacy,npc,at)!.loot)
  const other=targetInfo(e,'zeytin-koy',at)!
  assert.ok(other.loot.wood<targetInfo(legacy,'zeytin-koy',at)!.loot.wood)
  e.npcs={[npc]:{level:2,raidedAt:at}}
  legacy.npcs=structuredClone(e.npcs)
  const full=targetInfo(e,npc,at+8*H)!
  const half=targetInfo(e,npc,at+4*H)!
  const early=targetInfo(e,npc,at+H)!
  assert.equal(first.lootRefill,'8 saatte')
  assert.equal(full.lootRefill,'8 saatte')
  assert.equal(targetInfo(legacy,npc,at+H)!.lootRefill,'45 dakikada')
  assert.deepEqual(targetInfo(e,npc,at)!.loot,{gold:0,wood:0})
  assert.equal(half.loot.wood,Math.floor(full.loot.wood/2))
  assert.ok(early.loot.wood <= full.loot.wood/8)
  assert.ok(full.loot.wood<targetInfo(legacy,npc,at+H)!.loot.wood)
  assert.equal(targetInfo(e,npc,at+12*H)!.loot.wood,full.loot.wood)
})
