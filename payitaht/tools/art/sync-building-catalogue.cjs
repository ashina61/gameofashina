// Keep the service worker self-contained; no new install-time network request.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { BUILDING_IDS } = require('../../lib/game/core/types.ts')
const { BUILDING_VISUAL_MILESTONES } = require('../../lib/game/city-map/building-visual-milestones.ts')
const { cityBuildingImage, CITY_WALL_ART } = require('../../lib/game/city-map/building-art-catalogue.ts')

const assets = new Set(Object.values(CITY_WALL_ART))
for (const id of [...BUILDING_IDS, 'korsan_kalesi-iskele']) {
  for (const facing of (id === 'liman' || id === 'tersane') ? [undefined, 'straight'] : [undefined]) {
    // Surlar on the city canvas are procedural; the menu uses three legacy illustrations.
    const stages = id === 'surlar' ? [1, 4, 8] : BUILDING_VISUAL_MILESTONES
    for (const level of stages) for (const size of ['sm', 'full']) {
      const src = cityBuildingImage(id, level, facing, size).split('?')[0]
      const p = src.slice(src.indexOf('/images/game/'))
      assert.ok(p.startsWith('/images/game/') && fs.existsSync('public' + p), 'Missing building asset: ' + src)
      assets.add(p)
    }
  }
}
const groups = new Map()
for (const p of [...assets].sort()) {
  const i = p.lastIndexOf('/')
  const folder = p.slice(0, i + 1)
  const basename = p.slice(i + 1).replace(/\.webp$/, '')
  assert.match(p, /\.webp$/)
  assert.ok(!/\s/.test(basename))
  groups.set(folder, [...(groups.get(folder) || []), basename])
}
const rows = [...groups].flatMap(([folder, names]) => {
  const batches = []
  for (let i = 0; i < names.length; i += 12) {
    batches.push(`  ...[${names.slice(i, i + 12).map(n => JSON.stringify(n)).join(', ')}].map(name => p(\`${folder}\${name}.webp\`)),`)
  }
  return batches
})
const worker = 'public/sw.js'
const source = fs.readFileSync(worker, 'utf8')
const start = '  // BEGIN BUILDING CATALOGUE (generated)\n'
const end = '  // END BUILDING CATALOGUE\n'
assert.equal(source.split(start).length, 2, 'Missing or duplicate catalogue marker')
assert.equal(source.split(end).length, 2, 'Missing or duplicate catalogue marker')
const left = source.indexOf(start) + start.length
const right = source.indexOf(end)
assert.ok(left <= right, 'Catalogue markers are out of order')
const updated = source.slice(0, left) + rows.join('\n') + '\n' + source.slice(right)
if (process.argv.includes('--write')) fs.writeFileSync(worker, updated)
else assert.equal(updated, source, 'Run: node --import tsx tools/art/sync-building-catalogue.cjs --write')
console.log(`${assets.size} catalogue paths verified for offline preparation`)
