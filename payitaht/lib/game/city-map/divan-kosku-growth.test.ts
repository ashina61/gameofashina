import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { offlineBuildingInventory } from './offline-test-helper'
import { PARCEL_PLOTS, buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint } from './parcel-city'

test('Five Ottoman Divanhane drawings share a catalogue and stay on the capital parcel', async () => {
  const levels=[1,5,10,15,20]
  const parcel=PARCEL_PLOTS[0]
  const offline=offlineBuildingInventory()
  for(const size of ['sm','full'] as const){
    const files=levels.map(level=>cityBuildingImage('divan',level,undefined,size))
    assert.equal(new Set(files).size,5)
    assert.ok(files.every(file=>file.includes('/divan-kosku-')&&offline.has(file)))
    assert.equal(new Set(files.map(file=>readFileSync('public'+file).toString('base64'))).size,5)
    for(const [i,level] of levels.entries()){
      const {width,height,hasAlpha}=await sharp('public'+files[i]).metadata()
      assert.ok(width&&height&&hasAlpha)
      assert.equal(cityBuildingTextureKey('divan',level),`divan-growth-${level}`)
      const outline=cityArtOutline('divan',level,size)!
      assert.ok(outline.length>=6)
      for(const flip of [false,true]){
        const frame=cityBuildingArtFrame('divan',parcel,width,height,outline,flip,level)
        assert.ok(frame.width>=85&&frame.height>=60, `tiny city hall ${level}/${size}`)
        assert.ok(frame.polygon.every(point=>parcelContainsPoint(parcel,point,2)))
        assert.ok(frame.groundPolygon.every(point=>parcelContainsPoint(parcel,point,2)))
        assert.ok(buildingRoadClear(frame.polygon))
      }
    }
  }
})
