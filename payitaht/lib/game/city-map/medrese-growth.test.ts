import { offlineBuildingInventory } from './offline-test-helper'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { PARCEL_PLOTS, buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, medreseStage, parcelContainsPoint } from './parcel-city'

test('Medrese milestones use a stable key within a tier and distinct art at 1, 5, 10, 15, and 20', () => {
  assert.deepEqual([0,1,4,5,9,10,14,15,19,20,32].map(medreseStage), [1,1,1,5,5,10,10,15,15,20,20])
  for (const level of [1,5,10,15,20]) {
    assert.equal(cityBuildingTextureKey('medrese',level), `medrese-growth-${level}`)
    assert.equal(cityBuildingTextureKey('medrese',level+1), cityBuildingTextureKey('medrese',level))
  }
  for (const size of ['full','sm'] as const) {
    const files=[1,5,10,15,20].map(level=>cityBuildingImage('medrese',level,undefined,size))
    assert.ok(files.every(file => offlineBuildingInventory().has(file)))
    assert.equal(new Set(files).size,5)
    assert.ok(files.every(file=>file.includes('/parcel-growth/medrese-derslik-')))
    const drawings=files.map(file=>readFileSync('public'+file).toString('base64'))
    assert.equal(new Set(drawings).size,5)
  }
  assert.equal(cityBuildingTextureKey('divan',10),'divan-growth-10')
})

test('new Medrese art has a real transparent silhouette and leaves existing parcel and road clear', async () => {
  for (const level of [1,5,10,15,20]) for (const size of ['full','sm'] as const) {
    const file='public'+cityBuildingImage('medrese',level,undefined,size)
    const {data,info:{width,height}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const outline=cityArtOutline('medrese',level,size)!
    assert.equal(width,size==='full'?860:416)
    assert.ok(readFileSync(file).length<(size==='full'?320_000:105_000))
    assert.ok(outline.length>12)
    let transparent=0, interiorTransparent=0
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      if(data[(y*width+x)*4+3]>8)continue
      transparent++
      if(y>height*.48&&y<height*.72&&x>width*.36&&x<width*.61)interiorTransparent++
    }
    assert.ok(transparent>width*height*.25,'real alpha perimeter, not an opaque rectangle')
    assert.ok(interiorTransparent>width*height*.0015,'open courtyard must reveal painted terrain')
    for(const p of PARCEL_PLOTS.filter(p=>p.index>0&&p.index<25))for(const flip of [false,true]){
      const f=cityBuildingArtFrame('medrese',p,width,height,outline,flip,level)
      assert.ok(f.width>100&&f.height>70,`Medrese ${level}/${size} became unreadably small on ${p.index}`)
      assert.ok(Math.abs(f.width/f.height-width/height)<1e-8)
      assert.ok(f.polygon.every(q=>parcelContainsPoint(p,q,2))&&f.groundPolygon.every(q=>parcelContainsPoint(p,q,2)),`Medrese ${level}/${size} overflow on ${p.index}`)
      assert.ok(buildingRoadClear(f.polygon),`Medrese ${level}/${size} would cover the road near ${p.index}`)
      if (level >= 15) {
        const front = (points: { y: number }[]) => Math.max(...points.map(q => q.y))
        // The open wings end near the bottom of the sprite. A pin higher up
        // must not drag the label and contact shade above those actual feet.
        assert.ok(f.groundPolygon.every(q => q.y >= f.top + f.height * .52), `Medrese ${level}/${size} rear contact sits on the arcade, not its feet on ${p.index}`)
        assert.ok(front(f.polygon) - front(f.groundPolygon) <= 3, `Medrese ${level}/${size} front foot not surveyed on ${p.index}`)
      }
    }
  }
})
