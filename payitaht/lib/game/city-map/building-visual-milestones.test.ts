import assert from 'node:assert/strict'
import test from 'node:test'
import { BUILDING_IDS } from '../core/types'
import { MAX_LEVEL } from '../core/rules'
import { BUILDING_VISUAL_MILESTONES, buildingVisualMilestone, nextBuildingVisualMilestone } from './building-visual-milestones'

test('each of the five visual thresholds is reachable for every current building', () => {
  assert.equal(BUILDING_VISUAL_MILESTONES.length, 5)
  for (const id of BUILDING_IDS) assert.ok(MAX_LEVEL[id] >= 20, id)
})

test('art changes only when an actual milestone is reached, then the last stage persists', () => {
  for (const [level, current, next] of [
    [1, 1, 5], [4, 1, 5], [5, 5, 10], [9, 5, 10], [10, 10, 15],
    [14, 10, 15], [15, 15, 20], [19, 15, 20], [20, 20, null], [32, 20, null], [40, 20, null],
  ] as const) {
    assert.equal(buildingVisualMilestone(level), current)
    assert.equal(nextBuildingVisualMilestone(level), next)
  }
})
