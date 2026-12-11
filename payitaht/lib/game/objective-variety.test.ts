import test from 'node:test'
import assert from 'node:assert/strict'
import { claimTask, DAILY_TASKS, ensureDaily, taskProgress } from './daily'
import { advanceEmpire, initialEmpire, parseEmpire } from './empire'
import { execute, freePlotsFor } from './engine'
import { claimPactGoal, ensurePactGoals, foundPact, GOAL_PRESTIGE, PACT_GOALS, pactGoalProgress, weekStart } from './pact'

const START = Date.UTC(2026, 11, 11, 10), DAY = 86_400_000
const locked = ['train20', 'study1', 'raid1', 'spy1', 'piracy1', 'ship1']
test('fresh 1× daily goals are distinct, without a second build tier or inaccessible systems', () => {
  for (let n = 0; n < 14; n++) {
    const at = START + n * DAY, e = advanceEmpire(initialEmpire(at, 'standard-1x'), at)
    assert.deepEqual([...e.daily!.tasks].sort(), ['build2-1x', 'forest100'])
    assert.ok(!e.daily!.tasks.some(id => locked.includes(id)))
    const active = e.cities[0].game
    active.placement.medrese = freePlotsFor(active, 'medrese')[0]
    active.buildings.medrese = 1
    ensureDaily(e, at)
    assert.deepEqual([...e.daily!.tasks].sort(), ['build2-1x', 'forest100'])
    ensureDaily(e, at + DAY)
    assert.deepEqual([...e.daily!.tasks].sort(), ['build2-1x', 'forest100', 'study1'])
    assert.equal(new Set(e.daily!.tasks.map(id => DAILY_TASKS.find(t => t.id === id)!.key)).size, 3)
    assert.equal(DAILY_TASKS.find(t => t.id === 'study1')!.reward.knowledge, undefined)
  }
})
test('explicit daily forest claim persists once; actual donations and no carryover', () => {
  let e = advanceEmpire(initialEmpire(START, 'standard-1x'), START)
  const donation = execute(e.cities[0].game, { type: 'forestDonate', amount: 100 }, START)
  assert.equal(donation.error, undefined)
  assert.equal(e.cities[0].game.resources.wood - donation.game.resources.wood, 100)
  e.cities[0].game = donation.game
  assert.equal(taskProgress(e, 'forest100'), 100)
  const originalGold = donation.game.resources.gold
  assert.equal(claimTask(e, 'forest100', START), undefined)
  e = parseEmpire(JSON.stringify(e))
  assert.equal(e.cities[0].game.resources.gold - originalGold, 150)
  assert.match(claimTask(e, 'forest100', START) ?? '', /zaten/)
  ensureDaily(e, START + DAY)
  assert.equal(taskProgress(e, 'forest100'), 0)
  assert.match(claimTask(e, 'forest100', START + DAY) ?? '', /bitmedi/)
})
test('already recorded daily 1× objectives and legacy rewards are not reassigned', () => {
  const e = advanceEmpire(initialEmpire(START, 'standard-1x'), START)
  e.daily!.tasks = ['build2', 'build4', 'donate500']
  e.daily!.claimed = ['build2']; e.daily!.streak = 4
  const saved = structuredClone(e.daily)
  ensureDaily(e, START + 1)
  assert.deepEqual(e.daily, saved)
  const old = advanceEmpire(initialEmpire(START), START)
  assert.deepEqual([...old.daily!.tasks].sort(), ['build2', 'build4', 'donate500'])
})
function pact(at = START, standard = true) {
  const e = initialEmpire(at, standard ? 'standard-1x' : undefined)
  const g = e.cities[0].game
  g.placement.elcilik = freePlotsFor(g, 'elcilik')[0]
  g.buildings.elcilik = 1
  const founded = foundPact(e, 'Sahil Birliği', 'SB', at)
  assert.equal(founded.error, undefined)
  return founded.empire
}
test('a 1× one-city pact gets civic options without colony, spies or random battles', () => {
  for (let n = 0; n < 20; n++) {
    const e = pact(START + 7 * n * DAY)
    assert.deepEqual([...e.world!.pact!.goals!.tasks].sort(), ['build6', 'forest600', 'member1'])
    for (const id of e.world!.pact!.goals!.tasks) assert.ok(PACT_GOALS.find(g => g.id === id)!.gold <= 2000)
  }
  assert.ok(pact(START, false).world!.pact!.goals!.tasks.every(id => !['build6','study2','forest600'].includes(id)))
})
test('weekly progress and reward survive reload, do not reroll same week and reset on Monday UTC', () => {
  let e = pact()
  const donation = execute(e.cities[0].game, { type: 'forestDonate', amount: 600 }, START)
  assert.equal(donation.error, undefined)
  e.cities[0].game = donation.game
  assert.equal(pactGoalProgress(e, 'forest600', START), 600)
  const gold = e.cities[0].game.resources.gold
  e = claimPactGoal(e, 'forest600', START).empire
  e = parseEmpire(JSON.stringify(e))
  assert.deepEqual(e.world!.pact!.goals!.claimed, ['forest600'])
  assert.equal(e.world!.pact!.prestige, GOAL_PRESTIGE)
  assert.equal(e.cities[0].game.resources.gold - gold, 1000)
  assert.match(claimPactGoal(e, 'forest600', START + 1).error ?? '', /zaten/)
  const before = structuredClone(e.world!.pact!.goals)
  ensurePactGoals(e, START + DAY)
  assert.deepEqual(e.world!.pact!.goals, before)
  const monday = weekStart(START) + 7 * DAY
  ensurePactGoals(e, monday)
  assert.notEqual(e.world!.pact!.goals!.week, before!.week)
  assert.equal(pactGoalProgress(e, 'forest600', monday), 0)
  assert.deepEqual(e.world!.pact!.goals!.claimed, [])
})
