import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { plotFits } from '../core/rules'
import { BUILDINGS } from '../core/data'
import type { BuildingId } from '../core/types'
import terrainTiles from './terrain-tiles.json'
import { cityEntranceRoute } from './entrance-paths'
import { PLAZA_ACCENTS, accentNear } from './plaza-accents'
import { CITY_ROADS, PARCEL_PLOTS, cityBuildingArtFrame, cityArtOutline, cityBuildingImage, parcelContainsPoint, type ParcelPoint } from './parcel-city'

const distance=(a:ParcelPoint,b:ParcelPoint)=>Math.hypot(a.x-b.x,a.y-b.y)
// This short painted bend east of plot 4 is not an ambient pedestrian route.
const streetBend=[{x:2104,y:1080},{x:2080,y:1122},{x:2108,y:1164}]
const marketLane=[{x:1640,y:414},{x:1688,y:468},{x:1673,y:523}]
const bathLane=[{x:778,y:999},{x:832,y:1016},{x:892,y:1016}]
const eastLane=[{x:2264,y:1065},{x:2312,y:1070},{x:2400,y:1089}]
const farWestLane=[{x:432,y:824},{x:457,y:842},{x:490,y:870}]
const eastClearingLane=[{x:2658,y:874},{x:2702,y:853},{x:2716,y:837}]
const lowerEastLane=[{x:2635,y:1171},{x:2690,y:1202},{x:2746,y:1228}]
const quarryLane=[{x:1060,y:862},{x:1113,y:813},{x:1180,y:752}]
const northLane=[{x:1072,y:462},{x:1116,y:485},{x:1198,y:518}]
const creekLane=[{x:2169,y:480},{x:2206,y:425},{x:2240,y:372}]
const lowerCreekLane=[{x:2475,y:1338},{x:2484,y:1361},{x:2487,y:1404}]
const routes=[creekLane,lowerCreekLane,quarryLane,northLane,...CITY_ROADS,streetBend,marketLane,bathLane,eastLane,farWestLane,eastClearingLane,lowerEastLane].flatMap(line=>line.slice(1).map((p,i)=>[line[i],p] as const))
// Approximate painted obstacle footprints; leave another 8 px for pavers.
const obstacles:Record<number,{x:number;y:number;r:number}[]>={
 1:[{x:1815,y:629,r:17},{x:1995,y:624,r:25},{x:1868,y:706,r:20}],
 6:[{x:988,y:811,r:33},{x:1169,y:732,r:26},{x:1198,y:860,r:28}],
 12:[{x:1066,y:407,r:20},{x:1225,y:488,r:27}],
 14:[{x:827,y:1285,r:26},{x:957,y:1316,r:14},{x:1078,y:1239,r:16}],
 17:[{x:909,y:1398,r:27},{x:1257,y:1324,r:38},{x:1062,y:1314,r:23}],
 7:[{x:2252,y:802,r:22},{x:2383,y:813,r:25}],
 10:[{x:2126,y:430,r:18},{x:2238,y:396,r:16}],
 21:[{x:2377,y:1325,r:12},{x:2566,y:1303,r:21},{x:2414,y:1390,r:22}],
 8:[{x:1412,y:1145,r:47},{x:1307,y:1256,r:44},{x:1450,y:1320,r:21}],
 9:[{x:1047,y:980,r:22}],
 18:[{x:375,y:823,r:21},{x:556,y:838,r:32}],
 20:[{x:2686,y:830,r:16},{x:2714,y:888,r:16}],
 22:[{x:2819,y:1185,r:24},{x:2752,y:1198,r:20}],
}
function roadDistance(q:ParcelPoint){
 return Math.min(...routes.map(([a,b])=>{
  const dx=b.x-a.x,dy=b.y-a.y
  const t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy)))
  return distance(q,{x:a.x+t*dx,y:a.y+t*dy})
 }))
}

test('surveyed doorstep spurs follow five visible stages, both directions and image sizes',async()=>{
 const tiles=await Promise.all(terrainTiles.filter(t=>['1-1','0-1','1-0','1-2','0-2','2-2'].includes(t.id)).map(async t=>({...t,image:await sharp('public'+t.file).removeAlpha().raw().toBuffer({resolveWithObject:true})})))
 function joinsPaintedStone(q:ParcelPoint){
  const t=tiles.find(t=>q.x>=t.left+5&&q.x<t.left+t.width-5&&q.y>=t.top+5&&q.y<t.top+t.height-5)
  if(!t)return false
  const tile=t.image
  const px=Math.round((q.x-t.left)*tile.info.width/t.width)
  const py=Math.round((q.y-t.top)*tile.info.height/t.height)
  const footprint=[[0,0],[-4,0],[4,0],[0,-4],[0,4]]
  return footprint.filter(([dx,dy])=>{
   const i=((py+dy)*tile.info.width+px+dx)*tile.info.channels
   const [r,g,b]=tile.data.subarray(i,i+3)
   return r>=205&&g>=180&&b>=115
  }).length>=4
 }
 const sharedApproaches=[7,18,20,22].flatMap(plot=>['konut','medrese','kisla'].map(id=>[id,plot] as const))
 const civicApproaches=[2,9,11].flatMap(plot=>['cami','muze','elcilik'].map(id=>[id,plot] as const))
 const tradeApproaches=[["kahvehane",1],["marangoz",1],["tasci",1],["kahvehane",2],["marangoz",2],["tasci",2],["kahvehane",9],["marangoz",9],["tasci",9]] as const
 const westApproaches = Object.entries({
  6: ['konut', 'medrese', 'kereste', 'carsi', 'kisla', 'muze', 'elcilik', 'marangoz', 'tasci'],
  12: ['konut', 'medrese', 'kereste', 'carsi', 'ambar', 'kisla', 'cami', 'muze', 'elcilik', 'kahvehane', 'marangoz', 'tasci'],
  14: ['konut', 'medrese', 'kereste', 'carsi', 'hamam', 'kisla', 'cami', 'muze', 'elcilik', 'kahvehane', 'marangoz', 'tasci'],
  17: ['konut', 'medrese', 'kereste', 'carsi', 'ambar', 'hamam', 'kisla', 'muze', 'elcilik', 'marangoz', 'tasci'],
 }).flatMap(([plot, ids]) => ids.map(id => [id, Number(plot)] as const))
 const creekApproaches = Object.entries({10:['konut','medrese','kereste','carsi','kisla','muze','elcilik','marangoz','tasci'],21:['konut','medrese','kereste','kisla','elcilik','marangoz','tasci']}).flatMap(([plot, ids]) => ids.map(id => [id, Number(plot)] as const))
 const workshopPlots=[1,2,6,9,10,11,12,14,17,22]
 const workshopApproaches=[...workshopPlots.flatMap(plot=>['kara_pazar','camci'].map(id=>[id,plot] as const)),['kara_pazar',21] as const]
 const productionPlots=[1,2,5,6,7,9,10,11,12,14,17,18,20,21,22]
 const cellarPlots=productionPlots.filter(plot=>![7,18,20,21].includes(plot))
 const productionApproaches=[...productionPlots.map(plot=>['simyahane',plot] as const),...cellarPlots.map(plot=>['mahzen',plot] as const)]
 const artisanPlots=[1,2,5,6,7,9,10,11,12,14,17,18,20,21,22]
 const artisanApproaches=artisanPlots.flatMap(plot => (plot===20 ? ['ormanci'] : plot===7 ? ['ormanci','gozlukcu'] : ['ormanci','gozlukcu','mimar']).map(id=>[id,plot] as const))
 const commercePlots=[1,2,5,6,7,9,10,11,12,14,17,18,20,21,22]
 const commerceKinds=['ticaret_merkezi','depo','harita_arsivi'] as const satisfies readonly BuildingId[]
 const commerceApproaches=commercePlots.flatMap(plot => commerceKinds.filter(id=>!(plot===7&&id==='ticaret_merkezi')).map(id=>[id,plot] as const))
 for(const [id,plot] of commerceApproaches) assert.ok(plotFits(plot,id), `${id} must be legal on parcel ${plot}`)
 // All remaining mobile land families must have a surveyed door; fixed and waterfront artwork has separate street treatment.
 const finalLandApproaches=Object.entries({
  1: ['tekke', 'mabet', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  2: ['tekke', 'mabet', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  5: ['tekke', 'karagoz', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  6: ['tekke', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  7: ['tekke', 'karagoz', 'barutane', 'tophane', 'siginak'],
  9: ['tekke', 'mabet', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  10: ['tekke', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  11: ['tekke', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  12: ['tekke', 'mabet', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  14: ['tekke', 'mabet', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  17: ['tekke', 'karagoz', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  18: ['tekke', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  20: ['tekke', 'karagoz', 'barutane', 'tophane', 'siginak', 'valilik'],
  21: ['tekke', 'mabet', 'karagoz', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
  22: ['tekke', 'karagoz', 'bagci', 'barutane', 'tophane', 'siginak', 'saray', 'valilik'],
 }).flatMap(([plot, ids])=>ids.map(id=>[id,Number(plot)] as const))
 const fixedOrWaterfront=['divan','surlar','liman','tersane','korsan_kalesi'] as const
 for(const [id,plot] of finalLandApproaches) assert.ok(plotFits(plot,id as BuildingId))
 const allApproaches=[['konut',2],['medrese',3],['kereste',4],['carsi',5],['ambar',8],['hamam',9],['kisla',11],['konut',5],['carsi',2],...sharedApproaches,...civicApproaches,...tradeApproaches,...westApproaches,...creekApproaches,...workshopApproaches,...productionApproaches,...artisanApproaches,...commerceApproaches,...finalLandApproaches] as const
 assert.deepEqual([...new Set([...allApproaches.map(([id])=>id),...fixedOrWaterfront])].sort(),Object.keys(BUILDINGS).sort())
 for(const [id,plot] of allApproaches){
  for(const level of [1,5,10,15,20])for(const size of ['sm','full'] as const){
   const src=cityBuildingImage(id,level,undefined,size)
   const {width,height}=await sharp('public'+src).metadata()
   for(const flip of [false,true]){
    const frame=cityBuildingArtFrame(id,PARCEL_PLOTS[plot],width,height,cityArtOutline(id,level,size)!,flip,level)
    const path=cityEntranceRoute(id,plot,level,flip,frame)
    assert.ok(path,`${id} plot ${plot} L${level} ${size} flipped:${flip}`)
    const [door,step]=path
    assert.ok(parcelContainsPoint(PARCEL_PLOTS[plot],door))
    assert.equal(door.x,step.x)
    const joint=path.at(-1)!
    assert.ok(roadDistance(joint)<22&&joinsPaintedStone(joint),`${id} plot ${plot}: spur did not join the painted street`)
    let total=0
    for(let i=1;i<path.length;i++){
     const a=path[i-1],b=path[i],len=distance(a,b)
     if(plot<4||plot===5||plot===9||plot===11)assert.ok(b.y>a.y)
     total+=len
     for(let j=0;j<=Math.ceil(len/6);j++){
      const t=j/Math.ceil(len/6),q={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
      for(const accent of PLAZA_ACCENTS)assert.ok(!accentNear(accent,q,12),`${id} plot ${plot} overlaps ${accent.key}`)
      for(const o of obstacles[plot]??[])assert.ok(distance(q,o)>=o.r+8,`${id} plot ${plot} L${level} cuts across a painted obstacle at ${o.x},${o.y} (path ${q.x.toFixed()},${q.y.toFixed()})`)
      for(const p of PARCEL_PLOTS)if(p.index!==plot)assert.ok(!parcelContainsPoint(p,q,-10),`${id} L${level} crosses plot ${p.index}`)
     }
    }
    assert.ok(total>=(plot===5?24:plot===2?32:plot===9?20:plot===20?35:plot===21?15:45)&&total<=(plot===10?255:plot===8?455:plot===4?270:plot===17?340:plot===12?250:plot===1||plot>=18||plot===6||plot===14?220:160),`unexpected spur length: ${id} plot ${plot} L${level}: ${total}`)
    assert.equal(cityEntranceRoute(id,plot,0,flip,frame),null)
    for(const unsupported of [13,15,16,19,23,24])assert.equal(cityEntranceRoute(id,unsupported,level,flip,frame),null)
    assert.equal(cityEntranceRoute('mimar',7,level,flip,frame),null)
    assert.equal(cityEntranceRoute('mimar',20,level,flip,frame),null)
    assert.equal(cityEntranceRoute('ticaret_merkezi',7,level,flip,frame),null)
    for(const coast of [25,26,27,28])for(const id of commerceKinds)assert.equal(cityEntranceRoute(id,coast,level,flip,frame),null)
    assert.equal(cityEntranceRoute('gozlukcu',20,level,flip,frame),null)
    for(const fixed of fixedOrWaterfront)assert.equal(cityEntranceRoute(fixed,plot,level,flip,frame),null)
    for(const blocked of [7,18,20,21])assert.equal(cityEntranceRoute('mahzen',blocked,level,flip,frame),null)
    assert.equal(cityEntranceRoute('camci',21,level,flip,frame),null,'camci flank clips the creek-side obstacle')
   }
  }
 }
})
