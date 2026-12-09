import assert from 'node:assert/strict'
import test from 'node:test'
import { skyTint } from './sky'

const at = (h: number, m = 0, s = 0) => new Date(2026, 11, 9, h, m, s)
const channels = (color: number) => [color >> 16, (color >> 8) & 255, color & 255]

test('the dawn, dusk and midnight palette joins do not jump', () => {
  for (const [h, m] of [[0, 0], [5, 0], [6, 0], [7, 0], [17, 30], [18, 45], [19, 25], [20, 0], [21, 0]]) {
    const t = at(h, m)
    const a = skyTint(new Date(t.getTime() - 1000), true)
    const b = skyTint(t, true)
    assert.ok(Math.abs(a.alpha - b.alpha) < 0.001)
    assert.ok(Math.abs(a.night - b.night) < 0.001)
    assert.ok(channels(a.color).every((v, i) => Math.abs(v - channels(b.color)[i]) <= 1))
  }
})

test('the warm transitions are distinct and the night tint stays readable', () => {
  assert.equal(skyTint(at(6), true).phase, 'dawn')
  assert.equal(skyTint(at(12), true).phase, 'day')
  assert.equal(skyTint(at(19), true).phase, 'dusk')
  assert.equal(skyTint(at(22), true).phase, 'night')
  assert.equal(skyTint(at(22), true).night, 1)
  for (let m = 0; m < 1440; m++) {
    const tint = skyTint(at(0, m), true)
    assert.ok(tint.alpha >= 0 && tint.alpha <= 0.3)
    assert.ok(tint.night >= 0 && tint.night <= 1)
  }
  const day = skyTint(at(12), true)
  assert.deepEqual(skyTint(at(23), false), day)
  assert.deepEqual(skyTint(new Date(NaN), true), day)
})
