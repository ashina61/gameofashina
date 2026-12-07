import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint, PARCEL_PLOTS } from './parcel-city'

const id = 'kahvehane'
test('Kahvehane gets five unique lightweight textures at the exact thresholds', () => {
  for (const size of ['sm', 'full'] as const) {
    const digests = new Set<string>()
    for (const level of BUILDING_VISUAL_MILESTONES) {
      const path = cityBuildingImage(id, level, undefined, size)
      const bytes = readFileSync('public' + path)
      assert.ok(bytes.length <= (size === 'sm' ? 48 : 128) * 1024, path)
      digests.add(createHash('sha256').update(bytes).digest('hex'))
      assert.equal(cityBuildingTextureKey(id, level), `${id}-growth-${level}`)
      assert.equal(cityBuildingTextureKey(id, level + 1), cityBuildingTextureKey(id, level))
    }
    assert.equal(digests.size, 5)
  }
})

test('Kahvehane cutouts keep their aspect and fit the ground and roads in all 24 plots', async () => {
  const widths = new Map<string, number>()
  for (const level of BUILDING_VISUAL_MILESTONES) for (const size of ['sm', 'full'] as const) {
    const { data, info: { width: w, height: h } } = await sharp('public' + cityBuildingImage(id, level, undefined, size)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const outline = cityArtOutline(id, level, size)!
    for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) assert.ok(data[(y * w + x) * 4 + 3] < 8)
    for (const plot of PARCEL_PLOTS.slice(1, 25)) for (const flip of [false, true]) {
      const f = cityBuildingArtFrame(id, plot, w, h, outline, flip, level)
      const key = `${level}/${size}/${plot.index}/${flip}`
      const xs = f.polygon.map(p => p.x)
      const width = Math.max(...xs) - Math.min(...xs)
      assert.ok(width >= 125, key)
      const plotKey = `${size}/${plot.index}/${flip}`
      if (level >= 15) assert.ok(width > widths.get(plotKey)! + 5, `Kahvehane footfall regressed: ${key}`)
      widths.set(plotKey, width)
      assert.ok(Math.abs(f.width / f.height - w / h) < 1e-7, key)
      assert.ok([...f.polygon, ...f.groundPolygon].every(p => parcelContainsPoint(plot, p, 2)), key)
      assert.ok(buildingRoadClear(f.polygon), key)
    }
  }
})
