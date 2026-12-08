import { offlineBuildingInventory } from './offline-test-helper'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { PARCEL_PLOTS, buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint } from './parcel-city'
import { plotFits } from '../engine'

test('Kışla stages change at 1, 5, 10, 15 and 20 without changing its plot rules', () => {
  assert.ok(plotFits(1, 'kisla'))
  assert.ok(!plotFits(25, 'kisla'))
  for (const size of ['full', 'sm'] as const) {
    const paths = BUILDING_VISUAL_MILESTONES.map(level => cityBuildingImage('kisla', level, undefined, size))
    assert.equal(new Set(paths).size, 5)
    assert.ok(paths.every(path => offlineBuildingInventory().has(path)))
    assert.equal(new Set(paths.map(file => createHash('sha256').update(readFileSync('public' + file)).digest('hex'))).size, 5)
  }
  for (const level of BUILDING_VISUAL_MILESTONES) {
    assert.equal(cityBuildingTextureKey('kisla', level), `kisla-growth-${level}`)
    assert.equal(cityBuildingTextureKey('kisla', level + 1), `kisla-growth-${level}`)
  }
})

test('all five Kışla designs keep a transparent courtyard and fit all land plots in either direction', async () => {
  const widths = new Map<string, number>()
  const yard = { 1: [.54,.71], 5: [.60,.72], 10: [.58,.72], 15: [.63,.74], 20: [.48,.55] }
  for (const level of BUILDING_VISUAL_MILESTONES) for (const size of ['full', 'sm'] as const) {
    const image = cityBuildingImage('kisla', level, undefined, size)
    const { data, info: { width, height } } = await sharp('public' + image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const [x,y] = yard[level]
    assert.ok(data[(Math.round(y * height) * width + Math.round(x * width)) * 4 + 3] < 8, `yard alpha: ${level}/${size}`)
    const outline = cityArtOutline('kisla', level, size)
    assert.ok(outline?.length)
    for (const plot of PARCEL_PLOTS.slice(1, 25)) for (const flip of [false,true]) {
      const frame = cityBuildingArtFrame('kisla', plot, width, height, outline, flip, level)
      const context = `stage ${level}/${size}, plot ${plot.index}, flip=${flip}`
      assert.ok(frame.width > 100 && frame.height > 62, context)
      assert.ok([...frame.polygon, ...frame.groundPolygon].every(q => parcelContainsPoint(plot, q, 2)), context)
      assert.ok(buildingRoadClear(frame.polygon), context)
      const key = `${size}/${plot.index}/${flip}`
      const xs = frame.polygon.map(q => q.x)
      const visibleWidth = Math.max(...xs) - Math.min(...xs)
      if (level === 15) assert.ok(visibleWidth >= widths.get(key)!, `${context}: 15th-stage kışla narrows from ${widths.get(key)} to ${visibleWidth}`)
      if (level === 20) assert.ok(visibleWidth >= widths.get(key)! * .92, `${context}: final kışla narrows substantially`)
      widths.set(key, visibleWidth)
    }
  }
})
