import test from 'node:test'
import assert from 'node:assert/strict'
import { constructionCue, constructionHammer } from './construction-cue'

test('construction display starts at zero, follows actual work and hides when over', () => {
  assert.equal(constructionCue(1000, 61000, 999), null)
  assert.deepEqual(constructionCue(1000, 61000, 1000), { percent: 0, caption: '1dk 0sn · %0' })
  assert.deepEqual(constructionCue(1000, 61000, 31000), { percent: 50, caption: '30sn · %50' })
  assert.deepEqual(constructionCue(1000, 61000, 60999), { percent: 99, caption: '1sn · %99' })
  assert.equal(constructionCue(1000, 61000, 61000), null)
  assert.equal(constructionCue(1000, 1000, 1000), null)
  assert.equal(constructionCue(1000, Infinity, 1100), null)
})

test('hammer only swings briefly and is stationary in reduced-motion or lite mode', () => {
  const rest = constructionHammer(0, true)
  assert.equal(constructionHammer(330, true), rest)
  assert.equal(constructionHammer(1500, false), rest)
  assert.equal(constructionHammer(-10, false), rest)
  assert.notEqual(constructionHammer(330, false), rest)
  assert.equal(constructionHammer(2130, false), constructionHammer(330, false))
})
