import { offlineBuildingInventory } from './offline-test-helper'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { PARCEL_PLOTS, buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint } from './parcel-city'

test('Ambar milestones expose five distinct assets and cache each new resolution', () => {
  const offline = offlineBuildingInventory()
  for (const type of ['full', 'sm'] as const) {
    const sources = BUILDING_VISUAL_MILESTONES.map(level => cityBuildingImage('ambar', level, undefined, type))
    assert.equal(new Set(sources).size, 5)
    assert.ok(sources.every(src => offline.has(src)))
    assert.match(sources[0], /parcel-v8/)
    assert.equal(new Set(sources.map(s => readFileSync('public' + s).toString('base64'))).size, 5)
  }
  for (const level of BUILDING_VISUAL_MILESTONES) {
    assert.equal(cityBuildingTextureKey('ambar', level), `ambar-growth-${level}`)
    assert.equal(cityBuildingTextureKey('ambar', level + 1), `ambar-growth-${level}`)
  }
})

test('new Ambar variants have transparent edges and preserve each land parcel and its roads', async () => {
  const widths = new Map<string, number>()
  for (const level of [5, 10, 15, 20]) for (const size of ['full', 'sm'] as const) {
    const file = 'public' + cityBuildingImage('ambar', level, undefined, size)
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const { width, height } = info
    assert.equal(width, size === 'full' ? 960 : 480)
    assert.ok(readFileSync(file).byteLength <= (size === 'full' ? 360_000 : 130_000))
    let transparent = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] <= 8) transparent++
    assert.ok(transparent >= width * height * .22)
    const outline = cityArtOutline('ambar', level, size)
    assert.ok(outline && outline.length >= 6)
    for (const plot of PARCEL_PLOTS.filter(p => p.index > 0 && p.index < 25)) for (const flip of [false, true]) {
      const frame = cityBuildingArtFrame('ambar', plot, width, height, outline, flip, level)
      assert.ok(frame.width > 100 && frame.height > 62, `small Ambar ${level}/${size} on ${plot.index}`)
      assert.ok([...frame.polygon, ...frame.groundPolygon].every(q => parcelContainsPoint(plot, q, 2)))
      assert.ok(buildingRoadClear(frame.polygon))
      const xs = frame.polygon.map(p => p.x)
      const visibleWidth = Math.max(...xs) - Math.min(...xs)
      const key = `${size}/${plot.index}/${flip}`
      if (level > 5) assert.ok(visibleWidth > widths.get(key)! + 2, `Ambar outline did not grow: ${level}/${key}`)
      widths.set(key, visibleWidth)
    }
  }
})
