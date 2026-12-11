import test from 'node:test'
import assert from 'node:assert/strict'
import { LOCAL_PRODUCTION_RESOURCE } from './core/data'
import { advance, buildReason, execute, freePlotsFor, initialGame, luxuryProduction, MAX_LEVEL, type BuildingId, type Luxury } from './engine'
import { localWorkshopQuote } from './island-specialization'

const now = Date.UTC(2026,11,11)
test('every native workshop uses the real growth rules in both paces without spending', () => {
  for (const [id, resource] of Object.entries(LOCAL_PRODUCTION_RESOURCE) as [BuildingId, Luxury][]) {
    for (const pace of [undefined,'standard-1x'] as const) {
      const g = initialGame(now,pace)
      g.buildings.divan=5; g.buildings[id]=1; g.placement[id]=freePlotsFor(g,id)[0]
      g.research=['bagcilik','camcilik','simya']
      g.resources.gold=3000;g.resources.wood=3000;g.mine.specialty=resource;g.mine.miners=12
      const before = structuredClone(g)
      const a = localWorkshopQuote(g)!
      assert.deepEqual(g,before)
      assert.equal(a.id,id)
      assert.equal(a.current,luxuryProduction(g)[resource])
      assert.ok(a.currentBenefit > 0 && a.nextBenefit! > 0)
      assert.equal(a.blocker,null)
      const job=execute(g,{type:'build',id},now).game.queue[0]
      assert.ok(job, id)
      const next=advance(execute(g,{type:'build',id},now).game,job.end)
      assert.equal(luxuryProduction(next)[resource],a.next)
    }
  }
})
test('imports never grant a different workshop and forecasts respect the real cap and worker count', () => {
  const g=initialGame(now,'standard-1x')
  g.luxury.kristal=900;g.research.push('camcilik')
  assert.equal(localWorkshopQuote(g,'kristal'),null)
  assert.match(buildReason(g,'camci')!,/Yalnız kristal/)
  const noWorkers=localWorkshopQuote(g)!
  assert.equal(noWorkers.currentBenefit,0)
  assert.equal(noWorkers.nextBenefit,0)
  assert.equal(noWorkers.blocker,buildReason(g,'tasci'))
  g.buildings.tasci=MAX_LEVEL.tasci;g.mine.miners=12
  const max=localWorkshopQuote(g)!
  assert.equal(max.next,null)
  assert.ok(max.currentBenefit>0)
})
