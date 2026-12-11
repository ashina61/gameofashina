import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'

const { prepareAndroidExport } = createRequire(import.meta.url)('../tools/prepare-android.cjs')
const building = 'images/game/buildings/test-painted-1'
const archived = ['master-detail-v1', 'master-detail-v2'].flatMap(dir =>
  ['ne', 'nw', 'se', 'sw'].map(tile => `images/game/terrain/${dir}/${tile}.webp`))
const retained = [
  'images/game/terrain/painted-town-v2/0-0.webp',
  'images/game/terrain/unified-detail-v3/ne.webp',
  'images/game/terrain/parcel-v1/city.webp',
  'images/game/terrain/city-unified-v3.webp',
  'images/game/terrain/master-detail-v2/future.webp',
  'images/game/buildings/parcel-growth/example.webp',
]

test('Android prunes only superseded terrain tiles and leaves web and active art intact', () => {
  const root = mkdtempSync(join(tmpdir(), 'payitaht-native-export-'))
  const put = (relative: string, body = 'abc') => {
    const file = join(root, relative)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, body)
  }
  try {
    put('index.html', '<html></html>')
    for (const file of [...archived, ...retained, `${building}.webp`]) put(file)
    assert.throws(() => prepareAndroidExport(root), /non-Android/)
    assert.ok(existsSync(join(root, archived[0])))
    put('index.html', '<meta name="payitaht-platform" content="android"/>')
    assert.throws(() => prepareAndroidExport(root), /Missing Android building counterpart/)
    assert.ok(existsSync(join(root, archived[0])))
    put(`${building}-sm.webp`)
    assert.deepEqual(prepareAndroidExport(root), { removed: 9, bytes: 27, archivedTerrain: 8 })
    for (const file of [...archived, `${building}.webp`]) assert.ok(!existsSync(join(root, file)), file)
    for (const file of [...retained, `${building}-sm.webp`]) assert.equal(readFileSync(join(root, file), 'utf8'), 'abc', file)
    assert.deepEqual(prepareAndroidExport(root), { removed: 0, bytes: 0, archivedTerrain: 0 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
