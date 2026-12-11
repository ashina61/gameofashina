import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, freePlotsFor, initialGame, parseSave, rates } from './engine'
import { researchPointReadout } from './research-readout'
const now = Date.UTC(2026,11,10), h = 3_600_000
const setup = () => {
  const g = initialGame(now,'standard-1x')
  g.buildings.medrese = 3
  g.placement.medrese = freePlotsFor(g,'medrese')[0]
  g.workers.medrese = 45
  g.workers.kereste = 10
  g.mine.miners = 0
  g.forest.workers = 0
  g.resources.gold = 30
  g.resources.knowledge = 0
  return g
}
test('the 1× treasury funds research for as long as it can, with no timing exploit', () => {
  const g = setup()
  assert.equal(rates(g).gold * 60,-75)
  assert.equal(rates(g).knowledge * 60,45)
  const one = advance(g,now+12*h)
  let many=g
  for (let s=1;s<=12;s++) many=advance(many,now+s*h)
  assert.equal(one.resources.gold,0)
  assert.ok(Math.abs(one.resources.knowledge-395)<1e-8)
  assert.ok(Math.abs(one.resources.knowledge-many.resources.knowledge)<1e-8)
  assert.ok(Math.abs(rates(one).knowledge*60-32.5)<1e-8)
  assert.equal(one.workers.medrese,g.workers.medrese)
  assert.equal(researchPointReadout(g,395)?.kind,'estimate')
  assert.ok(Math.abs(parseSave(JSON.stringify(one)).resources.knowledge-395)<1e-8)
})
test('full funding and legacy income work like before', () => {
  const g = setup()
  g.resources.gold = 1200
  const end=advance(g,now+12*h)
  assert.equal(end.resources.gold,300)
  assert.equal(end.resources.knowledge,540)
  const legacy = {...g,progressionPace:undefined}
  legacy.resources={...legacy.resources,gold:0}
  assert.equal(advance(legacy,now+h).resources.knowledge, rates(legacy).knowledge*60)
})
test('reassigning scholars at an empty treasury can improve science and savings', () => {
  const g = setup()
  g.resources.gold = 0
  assert.equal(rates(g).knowledge*60,32.5)
  g.workers.medrese=36
  assert.ok(rates(g).knowledge*60>32.5)
  assert.ok(rates(g).gold>0)
})

test('when no wages can be paid, the treasury cannot generate free research', () => {
  const g = setup()
  g.resources.gold = 0
  g.mine.miners = 30
  g.forest.workers = 30
  g.army.mizrakci = 20
  assert.equal(rates(g).knowledge,0)
  assert.deepEqual(researchPointReadout(g,300),{kind:'funding'})
  const next = advance(g,now+12*h)
  assert.equal(next.resources.knowledge,0)
  assert.equal(next.workers.medrese,45)
  // Recovering the treasury resumes output without assigning scholars again.
  next.resources.gold = 500
  assert.equal(rates(next).knowledge*60,45)
  assert.ok(advance(next,now+13*h).resources.knowledge > 0)
})
