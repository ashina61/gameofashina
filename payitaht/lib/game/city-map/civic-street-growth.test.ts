import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, parcelContainsPoint, PARCEL_PLOTS } from './parcel-city'

const ids=['muze','carsi','hamam','ormanci','mimar','gozlukcu','bagci','mahzen','simyahane','tophane','barutane','depo','ticaret_merkezi','harita_arsivi','siginak','tekke','mabet','karagoz'] as const
function span(points: {x:number}[]) {
 const xs=points.map(p=>p.x)
 return Math.max(...xs)-Math.min(...xs)
}

test('Civic buildings and crafts have independent assets at all five milestones', () => {
 for(const id of ids)for(const size of ['sm','full'] as const){
  const hashes = new Set<string>()
  const paths = new Set<string>()
  for(const level of BUILDING_VISUAL_MILESTONES){
   const file=cityBuildingImage(id,level,undefined,size)
   paths.add(file)
   const bytes=readFileSync('public'+file)
   hashes.add(createHash('sha256').update(bytes).digest('hex'))
   assert.ok(bytes.length<(size==='sm'?60:192)*1024,file)
   assert.equal(cityBuildingTextureKey(id,level),`${id}-growth-${level}`)
   assert.equal(cityBuildingTextureKey(id,level+1),cityBuildingTextureKey(id,level))
  }
  assert.equal(paths.size,5,id)
  assert.equal(hashes.size,5,id)
 }
})

test('Civic silhouettes and real cutout pixels stay inside 24 plots in both directions and resolutions',async()=>{
 for(const id of ids)for(const size of ['sm','full'] as const){
  const prev = new Map<string,number>()
  for(const level of BUILDING_VISUAL_MILESTONES){
   const file=cityBuildingImage(id,level,undefined,size)
   const {data,info:{width,height}}=await sharp('public'+file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
   const bound=cityArtOutline(id,level,size)
   assert.ok(bound,file)
   const edge: {x:number,y:number}[]=[]
   for(let y=0;y<height;y++){
    let left=-1,right=-1
    for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>=8){if(left<0)left=x;right=x}
    if(left>=0)edge.push({x:left/width,y:y/height},{x:right/width,y:y/height})
   }
   for(const plot of PARCEL_PLOTS.slice(1,25))for(const flip of [false,true]){
    const pair=`${plot.index}/${flip}`,key=`${id}/${level}/${size}/${pair}`
    const f=cityBuildingArtFrame(id,plot,width,height,bound,flip,level)
    assert.ok(Math.abs(f.width/f.height-width/height)<1e-8,key)
    assert.ok([...f.polygon,...f.groundPolygon].every(p=>parcelContainsPoint(plot,p,2)),key)
    assert.ok(edge.every(q=>parcelContainsPoint(plot,{x:f.left+(flip?1-q.x:q.x)*f.width,y:f.top+q.y*f.height},2)),key)
    assert.ok(buildingRoadClear(f.polygon),key)
    const w=span(f.polygon)
    assert.ok(w>=(level===1?120:130),key)
    assert.ok((prev.get(pair)??0)<=w+2,`${key}: visible width regressed ${prev.get(pair)}→${w}`)
    prev.set(pair,w)
   }
  }
 }
})
