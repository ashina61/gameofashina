/* Independent check against the shipped terrain and the decoded sprite alpha. */
const sharp = require('sharp')
const { BUILDING_VISUAL_MILESTONES, buildingVisualMilestone } = require('../lib/game/city-map/building-visual-milestones.ts')
const { cityBuildingImage, cityArtOutline, cityBuildingArtFrame, coastContactTarget, COAST_CONTACTS, PARCEL_PLOTS, parcelContainsPoint } = require('../lib/game/city-map/parcel-city.ts')
const { coastGrowth, cityBuildingTextureKey } = require('../lib/game/city-map/building-art-catalogue.ts')
const tiles = require('../lib/game/city-map/terrain-tiles.json')
const assert = require('node:assert/strict')
const docks = PARCEL_PLOTS.slice(25, 28)
const load = (p, alpha) => (alpha ? sharp('public' + p).ensureAlpha() : sharp('public' + p).removeAlpha()).raw().toBuffer({ resolveWithObject: true })

async function main() {
  const shoreTiles = await Promise.all(tiles.filter(t => t.top + t.height > Math.min(...docks.map(p => p.center.y)) - 260).map(async tile => ({ ...tile, ...await load(tile.file, false) })))
  const sample = ({ x, y }) => {
    const t = shoreTiles.find(t => x >= t.left && x < t.left + t.width && y >= t.top && y < t.top + t.height)
    const px = Math.min(t.info.width - 1, Math.floor((x - t.left) * t.info.width / t.width))
    const py = Math.min(t.info.height - 1, Math.floor((y - t.top) * t.info.height / t.height))
    const [r, g, b] = t.data.subarray((py * t.info.width + px) * 3, (py * t.info.width + px) * 3 + 3)
    if ((b > r + 15 && b >= g - 3) || (r > 210 && g > 225 && b > 235)) return 'water'
    if (r > b + 25 && r >= g - 10) return 'land'
    return 'mixed'
  }
  const metrics = []
  for (const id of ['liman', 'tersane']) for (const facing of ['left', 'straight', 'right']) for (const size of ['full', 'sm']) for (let level = 1; level <= 32; level++) {
    const milestone = buildingVisualMilestone(level)
    assert.equal(cityBuildingImage(id, level, facing, size), cityBuildingImage(id, milestone, facing, size))
    assert.equal(cityBuildingTextureKey(id, level, facing), cityBuildingTextureKey(id, milestone, facing))
  }
  for (const id of ['liman', 'tersane']) for (const level of BUILDING_VISUAL_MILESTONES) {
    for (const facing of ['left', 'straight', 'right']) for (const size of ['full', 'sm']) {
      const variant = facing === 'straight' ? id + '-duz' : id, flip = facing === 'right'
      const art = cityBuildingImage(id, level, facing, size)
      const { data, info } = await load(art, true)
      const pin = coastGrowth(variant, level)?.pin ?? COAST_CONTACTS[variant]
      const pinByte = (Math.floor(pin.y * info.height) * info.width + Math.floor(pin.x * info.width)) * 4 + 3
      assert.ok(data[pinByte] >= 128, `${variant}/L${level}/${size}: contact does not touch the actual cutout`)
      for (const plot of docks) {
        const key = `${id}/L${level}/${facing}/${size}/${plot.index}`
        const frame = cityBuildingArtFrame(variant, plot, info.width, info.height, cityArtOutline(variant, level, size), flip, level)
        const target = coastContactTarget(plot)
        const transform = (x, y) => ({ x: frame.left + (flip ? 1 - x : x) * frame.width, y: frame.top + y * frame.height })
        assert.equal(sample(target), 'land', key + ' masonry anchor')
        const actual = transform(pin.x, pin.y)
        assert.ok(Math.hypot(actual.x - target.x, actual.y - target.y) < 0.01, key + ' misplaced pin')
        assert.ok(frame.polygon.every(p => parcelContainsPoint(plot, p, 2)), key + ' footprint bounds')
        let localLand = 0, maxWetDepth = 0, dryAbove = 0, wetBelow = 0
        const step = Math.max(1, Math.round(info.width / 90))
        for (let sy = 0; sy < info.height; sy += step) for (let sx = 0; sx < info.width; sx += step) {
          if (data[(sy * info.width + sx) * 4 + 3] < 220) continue
          const q = transform((sx + .5) / info.width, (sy + .5) / info.height)
          const ground = sample(q)
          if (ground === 'land') {
            if (Math.abs(q.x - target.x) < 24 && Math.abs(q.y - target.y) < 18) localLand++
            if (q.y < target.y - 24) dryAbove++
          } else if (ground === 'water') {
            if (q.y > target.y + 18) wetBelow++
            maxWetDepth = Math.max(maxWetDepth, q.y - target.y)
          }
        }
        assert.ok(localLand >= 5 && dryAbove >= 250, key + ' rendered building lacks actual dry-ground support')
        assert.ok(wetBelow >= 12 && maxWetDepth >= 31, key + ' rendered pier is too shallow over the painted sea')
        metrics.push({ key, localLand, maxWetDepth: Math.round(maxWetDepth), dryAbove, wetBelow })
      }
    }
  }
  for (const k of ['localLand', 'maxWetDepth', 'dryAbove', 'wetBelow']) console.log(k, metrics.toSorted((a,b) => a[k]-b[k]).slice(0,3))
  console.log(metrics.length, 'placements with real full/small alpha and coast terrain')
}
main().catch(e => { console.error(e); process.exitCode = 1 })
