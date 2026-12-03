import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint, PARCEL_PLOTS } from './parcel-city'

test('embassy exposes five distinct architectural stages and phone assets stay within 48 KiB',()=>{
 for(const size of ['sm','full'] as const){
  const paths=BUILDING_VISUAL_MILESTONES.map(level=>cityBuildingImage('elcilik',level,undefined,size))
  assert.equal(new Set(paths).size,5)
  for(const file of paths)assert.ok(size!=='sm'||statSync('public'+file).size<=49152,file)
  assert.match(paths.at(-1)!,/\/parcel-v5\/elcilik/)
 }
 for(const level of BUILDING_VISUAL_MILESTONES){
  assert.equal(cityBuildingTextureKey('elcilik',level),`elcilik-growth-${level}`)
  assert.equal(cityBuildingTextureKey('elcilik',level+1),cityBuildingTextureKey('elcilik',level))
 }
})

test('embassy art in every stage has transparent corners and fits all 24 land plots without covering roads',async()=>{
 for(const level of BUILDING_VISUAL_MILESTONES)for(const size of ['sm','full'] as const){
  const {data,info:{width:w,height:h}}=await sharp('public'+cityBuildingImage('elcilik',level,undefined,size)).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])assert.ok(data[(y*w+x)*4+3]<8)
  const outline=cityArtOutline('elcilik',level,size)!
  for(const plot of PARCEL_PLOTS.slice(1,25))for(const flip of [false,true]){
   const f=cityBuildingArtFrame('elcilik',plot,w,h,outline,flip,level)
   assert.ok(f.width>0&&f.polygon.every(q=>parcelContainsPoint(plot,q,2)),`${level} ${plot.index}: parcel`)
   assert.ok(Math.abs(f.width/f.height-w/h)<1e-7)
   assert.ok(buildingRoadClear(f.polygon),`${level} ${plot.index}: road`)
  }
 }
})
