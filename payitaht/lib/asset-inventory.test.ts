import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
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

test('retired building-fit prototypes are archived outside the site', () => {
  const active = readFileSync('public/building-fit.html', 'utf8')
  for (const asset of ['v1/kisla-on-ground.webp', 'v3/kisla-cutout.webp']) {
    assert.ok(!active.includes(asset))
    assert.ok(!existsSync('public/images/game/building-fit/' + asset))
    assert.ok(existsSync('docs/archive/building-fit/' + asset))
  }
})

test('retired master prototypes retain their original bytes outside the public package', () => {
  const archive = 'docs/archive/building-masters/'
  const activeCache = readFileSync('public/sw.js', 'utf8')
  const manifest = readFileSync(archive + 'SHA256SUMS', 'utf8').trim().split('\n')
  const counts = new Map<string, number>()
  for (const line of manifest) {
    const entry = /^([0-9a-f]{64}) {2}(master-v[358])\/([a-z0-9_-]+\.webp)$/.exec(line)
    assert.ok(entry, line)
    const [, expected, version, name] = entry
    const relative = version + '/' + name
    assert.equal(createHash('sha256').update(readFileSync(archive + relative)).digest('hex'), expected)
    assert.equal(existsSync('public/images/game/buildings/' + relative), false)
    assert.equal(activeCache.includes(version + '/'), false)
    counts.set(version, (counts.get(version) ?? 0) + 1)
  }
  assert.deepEqual(Object.fromEntries(counts), { 'master-v3': 14, 'master-v5': 16, 'master-v8': 10 })
})

test('runtime building variants and offline art are not treated as unused', () => {
  const report = execFileSync(process.execPath, ['tools/unused-assets.cjs'], {
    env: { ...process.env, NEXT_PUBLIC_ASSET_BASE: '/gameofashina' },
    encoding: 'utf8', timeout: 30_000,
  })
  assert.doesNotMatch(report, /public\/images\/game\/buildings\/master-v6\/bagci-sm\.webp/)
  assert.doesNotMatch(report, /Etkin görsel eksik/)
})

test('old map and landmark prototypes are archived without changing their original bytes', () => {
  const archive = 'docs/archive/map-and-landmark-prototypes/'
  const manifest = readFileSync(archive + 'SHA256SUMS', 'utf8').trim().split('\n')
  assert.equal(manifest.length, 22)
  for (const line of manifest) {
    const entry = /^([0-9a-f]{64}) {2}([a-z0-9_/-]+\.webp)$/.exec(line)
    assert.ok(entry, line)
    const [, expected, relative] = entry
    assert.equal(createHash('sha256').update(readFileSync(archive + relative)).digest('hex'), expected)
    assert.equal(existsSync('public/images/game/' + relative), false)
  }
})
