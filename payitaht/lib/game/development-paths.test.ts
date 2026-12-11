import assert from 'node:assert/strict'
import test from 'node:test'
import { developmentStep } from './development-paths'
import { initialEmpire } from './empire'

const now = Date.UTC(2026,11,11)
test('development paths use real building prerequisites without modifying the save', () => {
  const e = initialEmpire(now,'standard-1x'), g = e.cities[0].game
  const before = structuredClone(e)
  assert.equal(developmentStep(g,e,'trade').destination,'carsi')
  assert.equal(developmentStep(g,e,'defense').destination,'divan')
  assert.equal(developmentStep(g,e,'science').destination,'divan')
  assert.equal(developmentStep(g,e,'architecture').destination,'divan')
  assert.deepEqual(e,before)
  g.buildings.divan=2
  assert.equal(developmentStep(g,e,'science').destination,'medrese')
  assert.equal(developmentStep(g,e,'defense').destination,'kisla')
  g.queue.push({id:'medrese',kind:'build',start:now+60_000,end:now+180_000})
  assert.match(developmentStep(g,e,'science').detail,/Önceki inşaat bitince/)
})
test('the next step follows each city’s actual budget, fleet and skills', () => {
  const e = initialEmpire(now,'standard-1x'), g=e.cities[0].game
  Object.assign(g.buildings,{divan:5,carsi:2,kisla:2,medrese:3,liman:2,mimar:1})
  g.army.mizrakci=2
  g.workers.medrese=10
  assert.equal(developmentStep(g,e,'trade').destination,'liman')
  assert.match(developmentStep(g,e,'trade').detail,/480 akçe/)
  g.army.nakliye=2
  assert.match(developmentStep(g,e,'trade').detail,/2\/2 gemi boş/)
  assert.equal(developmentStep(g,e,'defense').destination,'reports')
  assert.match(developmentStep(g,e,'science').detail,/saat/)
  assert.equal(developmentStep(g,e,'architecture').destination,'mimar')
  assert.match(developmentStep(g,e,'architecture').detail,/mermer tasarruf sağlıyor/)
  g.workers.medrese=60; g.resources.gold=0
  for (const path of ['trade','defense','science'] as const) assert.equal(developmentStep(g,e,path).destination,'economy')
  assert.equal(developmentStep(g,e,'architecture').destination,'mimar')
})
