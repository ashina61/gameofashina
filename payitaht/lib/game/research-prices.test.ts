import test from 'node:test'
import assert from 'node:assert/strict'
import { RESEARCH, execute, freePlotsFor, initialGame, researchCost, researchReason } from './engine'
import { researchReadout } from './research-readout'
const now = Date.UTC(2026,11,10)
function medrese(standard = true) {
  const g = initialGame(now,standard ? 'standard-1x' : undefined)
  g.buildings.medrese = 8
  g.placement.medrese = freePlotsFor(g,'medrese')[0]
  g.workers.medrese = 10
  g.research.push('celik')
  return g
}

test('1× advanced prices are separate from legacy and early progression', () => {
  const standard = medrese(), old = medrese(false)
  for (const id of ['tools','pusula','genisleme','kagit','camcilik'] as const) {
    assert.equal(researchCost(standard,id), RESEARCH[id].cost)
    assert.equal(researchCost(old,id), RESEARCH[id].cost)
  }
  assert.equal(researchCost(standard,'barut'),2800)
  assert.equal(researchCost(standard,'top_dokum'),7520)
  assert.equal(researchCost(standard,'dalgic'),7700)
  assert.equal(researchCost(old,'barut'),490)
  old.resources.knowledge=490
  const legacy=execute(old,{type:'research',id:'barut'},now)
  assert.ok(!legacy.error && legacy.game.study)
  assert.equal(legacy.game.study.end-now,90_000)
  assert.equal(legacy.game.resources.knowledge,0)
})
test('late study cost, countdown, gate and single debit agree', () => {
  const g=medrese()
  g.resources.knowledge=1000
  assert.deepEqual(researchReadout(g,'barut'),{kind:'estimate',minutes:10800,limited:false})
  g.resources.knowledge=2799
  assert.match(researchReason(g,'barut')!,/Yeterli ilim/)
  const blocked=execute(g,{type:'research',id:'barut'},now)
  assert.ok(blocked.error);assert.equal(blocked.game.resources.knowledge,2799)
  g.resources.knowledge=2801
  const r=execute(g,{type:'research',id:'barut'},now)
  assert.equal(r.error,undefined);assert.equal(r.game.resources.knowledge,1);assert.equal(r.game.study,null)
  const duplicate=execute(r.game,{type:'research',id:'barut'},now)
  assert.ok(duplicate.error);assert.equal(duplicate.game.resources.knowledge,1)
})
test('advanced science above the warehouse limit explains the capacity instead of fake time', () => {
  const g=medrese()
  g.research.push('barut')
  assert.deepEqual(researchReadout(g,'top_dokum'),{kind:'storage',limit:4500})
  g.buildings.ambar=4
  assert.equal(researchReadout(g,'top_dokum')?.kind,'estimate')
})

test('advisor does not recommend more scholars while their wages are unpaid', async () => {
  const { researchAdvice } = await import('./research-advice')
  const g = medrese()
  g.workers.medrese=45;g.workers.kereste=10;g.mine.miners=30;g.forest.workers=30;g.army.mizrakci=20
  g.resources.gold=0;g.resources.knowledge=0
  const note = researchAdvice(g)
  assert.match(note,/âlim maaşlarını karşılayacak akçe/)
  assert.doesNotMatch(note,/âlim sayısını artırabilirsiniz/)
})
