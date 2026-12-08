import { offlineBuildingInventory } from './offline-test-helper'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { PARCEL_PLOTS, buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint } from './parcel-city'
import { plotFits } from '../engine'

for (const [id, base] of [['konut', 'parcel-v7'], ['kereste', 'parcel-v8']] as const) {
  test(`${id} has five distinct stage assets and retains its old city's plot rules`, () => {
    const offline = offlineBuildingInventory()
    assert.ok(plotFits(1, id))
    assert.ok(!plotFits(25, id))
    for (const size of ['full', 'sm'] as const) {
      const paths = BUILDING_VISUAL_MILESTONES.map(level => cityBuildingImage(id, level, undefined, size))
      assert.equal(new Set(paths).size, 5)
      assert.ok(paths.every(path => offline.has(path)))
      assert.ok(paths[0].includes(`/${base}/${id}`))
      const hashes = paths.map(path => createHash('sha256').update(readFileSync('public' + path)).digest('hex'))
      assert.equal(new Set(hashes).size, 5)
    }
    for (const level of BUILDING_VISUAL_MILESTONES) {
      assert.equal(cityBuildingTextureKey(id, level), `${id}-growth-${level}`)
      assert.equal(cityBuildingTextureKey(id, level + 1), `${id}-growth-${level}`)
    }
  })
  test(`${id} art has a clear ground contact on all city lots in both directions`, async () => {
    for (const level of [5, 10, 15, 20]) for (const size of ['full', 'sm'] as const) {
      const file = 'public' + cityBuildingImage(id, level, undefined, size)
      const { data, info: { width, height } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      assert.equal(width, size === 'full' ? 960 : 480)
      assert.ok(readFileSync(file).byteLength <= (size === 'full' ? 360_000 : 130_000))
      let transparent = 0
      for (let i = 3; i < data.length; i += 4) if (data[i] <= 8) transparent++
      assert.ok(transparent >= width * height * .22)
      const outline = cityArtOutline(id, level, size)
      assert.ok(outline && outline.length >= 6)
      for (const plot of PARCEL_PLOTS.filter(p => p.index > 0 && p.index < 25)) for (const flip of [false, true]) {
        const frame = cityBuildingArtFrame(id, plot, width, height, outline, flip, level)
        const context = `${id} ${level}/${size} plot ${plot.index} flip=${flip}`
        assert.ok(frame.width > 100 && frame.height > 62, context)
        assert.ok([...frame.polygon, ...frame.groundPolygon].every(q => parcelContainsPoint(plot, q, 2)), context)
        assert.ok(buildingRoadClear(frame.polygon), context)
      }
    }
  })
}
