import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint, PARCEL_PLOTS } from './parcel-city'

test('mosque exposes five distinct architectural stages and phone assets stay within 48 KiB',()=>{
 for(const size of ['sm','full'] as const){
  const paths=BUILDING_VISUAL_MILESTONES.map(level=>cityBuildingImage('cami',level,undefined,size))
  assert.equal(new Set(paths).size,5)
  for(const file of paths)assert.ok(size!=='sm'||statSync('public'+file).size<=49152,file)
  assert.match(paths[2],/\/parcel-growth\/cami-neighborhood-10/)
 }
 for(const level of BUILDING_VISUAL_MILESTONES){
  assert.equal(cityBuildingTextureKey('cami',level),`cami-growth-${level}`)
  assert.equal(cityBuildingTextureKey('cami',level+1),cityBuildingTextureKey('cami',level))
 }
})

test('mosque stages fit all plots and do not become noticeably smaller when upgraded',async()=>{
 const widths=new Map<string,number>()
 const minWidth={1:151,5:180,10:179,15:184,20:182}
 for(const level of BUILDING_VISUAL_MILESTONES)for(const size of ['sm','full'] as const){
  const {data,info:{width:w,height:h}}=await sharp('public'+cityBuildingImage('cami',level,undefined,size)).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])assert.ok(data[(y*w+x)*4+3]<8)
  const outline=cityArtOutline('cami',level,size)!
  for(const plot of PARCEL_PLOTS.slice(1,25))for(const flip of [false,true]){
   const f=cityBuildingArtFrame('cami',plot,w,h,outline,flip,level)
   assert.ok(f.width>0&&f.polygon.every(q=>parcelContainsPoint(plot,q,2)),`${level} ${plot.index}: parcel`)
   assert.ok(Math.abs(f.width/f.height-w/h)<1e-7)
   assert.ok(buildingRoadClear(f.polygon),`${level} ${plot.index}: road`)
   const k=`${size}/${plot.index}/${flip}`, x=f.polygon.map(q=>q.x)
   const width=Math.max(...x)-Math.min(...x)
   assert.ok(width>=minWidth[level],`${level} ${k}: unreadable visible width ${width}`)
   if (level === 5) assert.ok(width >= widths.get(k)! * 1.15, `${k}: level 5 must be visibly wider than level 1`)
   assert.ok(f.groundPolygon.every(q=>parcelContainsPoint(plot,q,2)),`${level} ${k}: ground outside plot`)
   assert.ok(width>=(widths.get(k)??0)*.92,`${level} ${k}: visible width ${width} dropped from ${widths.get(k)}`)
   widths.set(k,width)
  }
 }
})
