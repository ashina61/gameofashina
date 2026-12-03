import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import stageArt from './coast-growth-art.json'
import { buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, coastContactTarget, COAST_CONTACTS, harbourSailingRoute, parcelContainsPoint, PARCEL_PLOTS } from './parcel-city'

const coastNames = ['liman','tersane'] as const

for (const id of coastNames) {
  test(`${id}: five distinct textures, without adding heavier phone requests`, () => {
    for (const facing of ['left','right','straight'] as const) for (const size of ['sm','full'] as const) {
      const paths = BUILDING_VISUAL_MILESTONES.map(level => cityBuildingImage(id,level,facing,size))
      assert.equal(new Set(paths).size,5)
      assert.equal(new Set(BUILDING_VISUAL_MILESTONES.map(l => cityBuildingTextureKey(id,l,facing))).size,5)
      const base = statSync('public'+paths[1]).size
      for (const path of paths) assert.ok(size!=='sm'||statSync('public'+path).size<=base,path)
    }
    for(const level of BUILDING_VISUAL_MILESTONES){
      assert.equal(cityBuildingTextureKey(id,level,'left'),cityBuildingTextureKey(id,level,'right'))
      assert.notEqual(cityBuildingTextureKey(id,level,'left'),cityBuildingTextureKey(id,level,'straight'))
      assert.equal(cityBuildingTextureKey(id,level,'left'),cityBuildingTextureKey(id,level+1,'left'))
    }
  })

  test(`${id}: all stages remain attached to the shore and clear of roads`,async () => {
    for(const level of BUILDING_VISUAL_MILESTONES)for(const facing of ['left','right','straight'] as const)for(const size of ['sm','full'] as const){
      const v=facing==='straight'?`${id}-duz` as const:id
      const pin=(stageArt[v] as Record<number,{pin:{x:number;y:number}}>)[level]?.pin??COAST_CONTACTS[v]
      const {width,height,hasAlpha}=await sharp('public'+cityBuildingImage(id,level,facing,size)).metadata()
      const outline=cityArtOutline(v,level,size)!
      assert.ok(hasAlpha && outline.length>3)
      const widths=PARCEL_PLOTS.slice(25,28).map(p=>{
        const flip=facing==='right'
        const frame=cityBuildingArtFrame(v,p,width!,height!,outline,flip,level)
        const target=coastContactTarget(p)
        assert.ok(Math.abs(frame.left+(flip?1-pin.x:pin.x)*frame.width-target.x)<.01)
        assert.ok(Math.abs(frame.top+pin.y*frame.height-target.y)<.01)
        assert.ok(frame.polygon.every(q=>parcelContainsPoint(p,q,2)),`${v} ${level} ${p.index}: outside parcel`)
        assert.ok(buildingRoadClear(frame.polygon,7),`${v} ${level} ${p.index}: on a road`)
        assert.ok(Math.max(...frame.polygon.map(q=>q.y))>target.y+25,`${v} ${level}: pier is too short`)
        assert.ok(Math.min(...frame.polygon.map(q=>q.y))<target.y-25,`${v} ${level}: no landward building`)
        if(id==='liman'){
          const route=harbourSailingRoute(p,frame.polygon)!
          assert.ok(route.start.y>Math.max(...frame.polygon.map(q=>q.y))+40)
        }
        const x=frame.polygon.map(q=>q.x)
        return Math.max(...x)-Math.min(...x)
      })
      assert.ok(Math.min(...widths)/Math.max(...widths)>=.90,`${v} ${level} ${size}: ${widths}`)
    }
  })
}
