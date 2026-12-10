import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paceAudit } from './pace-audit'

test('reports independent pre-action construction shortfalls on actual logins', () => {
  assert.equal(paceAudit('gunde1', 0).logins, 0)
  assert.equal(paceAudit('gunde1', 30, 1).logins, 0)
  const slow = paceAudit('gunde1')
  assert.equal(slow.logins, 30)
  assert.ok(slow.marbleShort > slow.woodShort && slow.marbleShort > slow.coinsShort)
  assert.equal(slow.constructionFull, 0)
  assert.ok(slow.constructionIdleHours > 0 && slow.constructionIdleHours < 720)
  assert.ok(slow.researchIdleHours > 0 && slow.researchIdleHours < 720)
})
