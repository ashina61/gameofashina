const fs = require('node:fs')
const path = require('node:path')

// Superseded four-quadrant render inputs. Keep web/source exports intact.
const archivedTerrain = ['master-detail-v1', 'master-detail-v2'].flatMap(dir =>
  ['ne', 'nw', 'se', 'sw'].map(tile => `images/game/terrain/${dir}/${tile}.webp`))

/** Prune only an explicitly native export, after validating every replacement. */
function prepareAndroidExport(directory = path.resolve('out')) {
  const root = fs.realpathSync(directory)
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  if (!/<meta name="payitaht-platform" content="android"\s*\/?\s*>/.test(html)) {
    throw new Error('Refusing to prune a non-Android export. Build with NEXT_PUBLIC_NATIVE=1.')
  }
  const buildings = path.join(root, 'images/game/buildings')
  const candidates = fs.readdirSync(buildings).filter(name => /-painted-[123]\.webp$/.test(name))
  for (const name of candidates) {
    const phone = path.join(buildings, name.replace('.webp', '-sm.webp'))
    if (!fs.existsSync(phone) || fs.statSync(phone).size === 0) {
      throw new Error(`Missing Android building counterpart: ${path.basename(phone)}`)
    }
  }
  const fullBuildings = candidates.map(name => path.join(buildings, name))
  const oldTerrain = archivedTerrain.map(name => path.join(root, name))
    .filter(file => fs.existsSync(file))
  const files = [...fullBuildings, ...oldTerrain]
  const bytes = files.reduce((total, file) => total + fs.statSync(file).size, 0)
  for (const file of files) fs.unlinkSync(file)
  return { removed: files.length, bytes, archivedTerrain: oldTerrain.length }
}

module.exports = { prepareAndroidExport }
if (require.main === module) {
  const result = prepareAndroidExport()
  console.log(`Android export: removed ${result.removed} non-runtime images (${(result.bytes / 1024 / 1024).toFixed(2)} MiB). Archived terrain: ${result.archivedTerrain}. Active terrain and phone/parcel images retained.`)
}
