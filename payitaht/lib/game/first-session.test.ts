import test from 'node:test'
import assert from 'node:assert/strict'
import { initialGame, OBJECTIVES, GUIDED_STEPS } from './engine'
import { firstSessionLabels, firstSessionStep } from './first-session'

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
