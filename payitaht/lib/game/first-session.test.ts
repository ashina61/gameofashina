import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, execute, freePlotsFor, initialGame, OBJECTIVES, GUIDED_STEPS } from './engine'
import { firstSessionLabels, firstSessionStep, openingWaitReward } from './first-session'

test('unfinished tutorial remains available after upgrading the town hall', () => {
  const game = initialGame(1)
  game.buildings.divan = 5
  assert.equal(firstSessionStep(game)?.objective.id, OBJECTIVES[0].id)
  game.claimed = OBJECTIVES.slice(0, 2).map(o => o.id)
  assert.equal(firstSessionStep(game)?.objective.id, OBJECTIVES[2].id)
})
test('completed guided objectives end the tutorial at any town hall level', () => {
  const game = initialGame(1)
  game.claimed = OBJECTIVES.slice(0, GUIDED_STEPS).map(o => o.id)
  assert.equal(firstSessionStep(game), null)
})

test('opening guide labels follow upgrade, reward, and Medrese without a competing counter', () => {
  const game = initialGame(1)
  assert.deepEqual(firstSessionLabels(firstSessionStep(game)!), {
    progress: 'İlk adımlar · 1/8', status: 'Sıradaki hedef', action: 'Divanhaneyi aç',
  })
  game.queue = [{ kind: 'build', id: 'divan', start: 1, end: 30_001 }]
  assert.deepEqual(firstSessionLabels(firstSessionStep(game)!), {
    progress: 'İlk adımlar · 1/8', status: 'İnşaat sürüyor', action: 'İncele',
  })
  game.buildings.divan = 2
  assert.equal(firstSessionLabels(firstSessionStep(game)!).action, 'Ödülü al')
  game.claimed.push('first-upgrade')
  const next = firstSessionStep(game)!
  assert.equal(next.choosePlot, true)
  assert.deepEqual(firstSessionLabels(next), {
    progress: 'İlk adımlar · 2/8', status: 'Sıradaki hedef', action: 'Arsa seç',
  })
})

test('saved first workforce and first research phases expose their true next actions', () => {
  const game = initialGame(1)
  game.claimed = ['first-upgrade', 'first-academy']
  assert.equal(firstSessionLabels(firstSessionStep(game)!).action, 'Medreseyi aç')
  game.claimed.push('first-worker')
  const before = firstSessionStep(game)!
  assert.equal(firstSessionLabels(before).action, 'Araştırmaya git')
  assert.equal(firstSessionLabels(before).progress, 'İlk adımlar · 4/8')
  game.study = { kind: 'research', id: 'tools', start: 1, end: 30_001 }
  assert.equal(firstSessionLabels(firstSessionStep(game)!).status, 'Araştırma sürüyor')
  game.research.push('tools')
  assert.equal(firstSessionLabels(firstSessionStep(game)!).action, 'Ödülü al')
})

test('only an active introductory 1× job previews its existing reward', () => {
  const at = 10_000
  const g = initialGame(at, 'standard-1x')
  const old = initialGame(at)
  const reward = () => openingWaitReward(g, firstSessionStep(g))
  assert.equal(reward(), null)
  old.queue = [{kind:'build', id:'divan', start:at, end:at + 458_000}]
  assert.equal(openingWaitReward(old, firstSessionStep(old)), null)
  g.queue = structuredClone(old.queue)
  assert.equal(reward(), 150)
  g.buildings.divan = 2
  assert.equal(reward(), null)
  g.claimed = ['first-upgrade']
  g.queue = [{kind:'build', id:'medrese', start:at+1000, end:at+125_000}]
  assert.equal(reward(), null)
  g.updatedAt += 1000
  assert.equal(reward(), 200)
  g.updatedAt = g.queue[0].end
  assert.equal(reward(), null)
})

test('introductory waits and payouts keep the 1× economy unchanged and cannot pay twice', () => {
  const now = Date.UTC(2026,11,11,8)
  let g = initialGame(now,'standard-1x'), at = now
  for (const [id,objective,reward,ms] of [['divan','first-upgrade',150,458_000],['medrese','first-academy',200,124_000]] as const) {
    const plot = g.buildings[id] === 0 ? freePlotsFor(g,id)[0] : undefined
    const started = execute(g,{type:'build',id,plot},at)
    assert.equal(started.error,undefined)
    g = started.game
    const job = g.queue[0]
    assert.equal(job.end-job.start,ms)
    assert.equal(openingWaitReward(g,firstSessionStep(g)),reward)
    const early = execute(g,{type:'claim',id:objective},job.end-1)
    assert.ok(early.error)
    assert.ok(!early.game.claimed.includes(objective))
    at = job.end
    g = advance(g,at)
    const paid = execute(g,{type:'claim',id:objective},at)
    assert.equal(paid.error,undefined)
    assert.ok(Math.abs(paid.game.resources.gold-g.resources.gold-reward) < 1e-8)
    g = paid.game
    const retry = execute(g,{type:'claim',id:objective},at)
    assert.ok(retry.error)
    assert.equal(retry.game.resources.gold,g.resources.gold)
  }
})
