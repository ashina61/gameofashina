import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

test('standalone building-fit page assets stay out of the unused report', () => {
  const demo = readFileSync('public/building-fit.html', 'utf8')
  const report = execFileSync(process.execPath, ['tools/unused-assets.cjs'], {
    encoding: 'utf8', timeout: 30_000,
  })
  for (const asset of ['v3/empty-ground.webp', 'v4/kisla-low.webp']) {
    const relative = 'images/game/building-fit/' + asset
    assert.ok(demo.includes(relative))
    assert.ok(existsSync('public/' + relative))
    assert.ok(!report.includes('public/' + relative))
  }
})
