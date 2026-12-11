import assert from 'node:assert/strict'
import { test } from 'node:test'
import { constructionWait } from './construction-wait'
import { BUILDINGS, advance, execute, initialGame } from './engine'

test('full construction shows the first real completion and clears once a slot opens', () => {
  const now = 1_000
  let game = initialGame(now)
  assert.equal(constructionWait(game), null)
  for (const id of ['konut', 'kereste', 'ambar'] as const) {
    const order = execute(game, { type: 'build', id }, now)
    assert.equal(order.error, undefined)
    game = order.game
  }
  const first = game.queue[0]
  const before = structuredClone(game)
  assert.deepEqual(constructionWait(game), {
    name: BUILDINGS.konut.name,
    remainingSeconds: Math.ceil((first.end - now) / 1000),
    canResearch: false,
  })
  assert.deepEqual(game, before)
  assert.equal(constructionWait(advance(game, first.end)), null)
  assert.equal(advance(game, first.end).queue.length, 2)
})

test('only an independently available research is suggested during construction', () => {
  const now = 1_000
  let game = initialGame(now)
  for (const id of ['konut', 'kereste', 'ambar'] as const) game = execute(game, { type: 'build', id }, now).game
  game.buildings.medrese = 1
  assert.equal(constructionWait(game)?.canResearch, true)
  const research = execute(game, { type: 'research', id: 'tools' }, now)
  assert.equal(research.error, undefined)
  assert.equal(constructionWait(research.game)?.canResearch, false)
  game.resources.knowledge = 0
  assert.equal(constructionWait(game)?.canResearch, false)
})
