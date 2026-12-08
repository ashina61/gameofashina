import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { cityEntranceRoute } from './entrance-paths'
import { CITY_ROADS, PARCEL_PLOTS, cityBuildingArtFrame, cityArtOutline, cityBuildingImage, parcelContainsPoint, type ParcelPoint } from './parcel-city'

const distance=(a:ParcelPoint,b:ParcelPoint)=>Math.hypot(a.x-b.x,a.y-b.y)
// This short painted bend east of plot 4 is not an ambient pedestrian route.
const streetBend=[{x:2104,y:1080},{x:2080,y:1122},{x:2108,y:1164}]
const routes=[...CITY_ROADS,streetBend].flatMap(line=>line.slice(1).map((p,i)=>[line[i],p] as const))
function roadDistance(q:ParcelPoint){
 return Math.min(...routes.map(([a,b])=>{
  const dx=b.x-a.x,dy=b.y-a.y
  const t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy)))
  return distance(q,{x:a.x+t*dx,y:a.y+t*dy})
 }))
}

test('surveyed doorstep spurs follow five visible stages, both directions and image sizes',async()=>{
 const tile=await sharp('public/images/game/terrain/painted-town-v2/1-1.webp').removeAlpha().raw().toBuffer({resolveWithObject:true})
 function joinsPaintedStone(q:ParcelPoint){
  const px=Math.round((q.x-1056)*tile.info.width/1060)
  const py=Math.round((q.y-660)*tile.info.height/664)
  const footprint=[[0,0],[-4,0],[4,0],[0,-4],[0,4]]
  return footprint.filter(([dx,dy])=>{
   const i=((py+dy)*tile.info.width+px+dx)*tile.info.channels
   const [r,g,b]=tile.data.subarray(i,i+3)
   return r>=205&&g>=180&&b>=115
  }).length>=4
 }
 for(const [id,plot] of [['konut',2],['medrese',3],['kereste',4]] as const){
  for(const level of [1,5,10,15,20])for(const size of ['sm','full'] as const){
   const src=cityBuildingImage(id,level,undefined,size)
   const {width,height}=await sharp('public'+src).metadata()
   for(const flip of [false,true]){
    const frame=cityBuildingArtFrame(id,PARCEL_PLOTS[plot],width,height,cityArtOutline(id,level,size)!,flip,level)
    const path=cityEntranceRoute(id,plot,level,flip,frame)
    assert.ok(path)
    const [door,step]=path
    assert.ok(parcelContainsPoint(PARCEL_PLOTS[plot],door))
    assert.equal(door.x,step.x)
    const joint=path.at(-1)!
    assert.ok(roadDistance(joint)<22&&joinsPaintedStone(joint),`${id}: spur did not join the painted street`)
    let total=0
    for(let i=1;i<path.length;i++){
     const a=path[i-1],b=path[i],len=distance(a,b)
     if(id!=='kereste')assert.ok(b.y>a.y)
     total+=len
     for(let j=0;j<=Math.ceil(len/6);j++){
      const t=j/Math.ceil(len/6),q={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
      for(const p of PARCEL_PLOTS)if(p.index!==plot)assert.ok(!parcelContainsPoint(p,q,-10),`${id} L${level} crosses plot ${p.index}`)
     }
    }
    assert.ok(total>=45&&total<=(id==='kereste'?270:160),`unexpected spur length: ${total}`)
    assert.equal(cityEntranceRoute(id,plot,0,flip,frame),null)
    assert.equal(cityEntranceRoute(id,6,level,flip,frame),null)
    assert.equal(cityEntranceRoute('ambar',plot,level,flip,frame),null)
   }
  }
 }
})
