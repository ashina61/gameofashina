import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { buildingRoadClear, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, PARCEL_PLOTS, parcelContainsPoint } from './parcel-city'

const span=(points: {x:number;y:number}[], key:'x'|'y')=>Math.max(...points.map(p=>p[key]))-Math.min(...points.map(p=>p[key]))
async function size(id:string,level:number,format:'sm'|'full',index=id==='divan'?0:3,flip=false){
 const art=await sharp('public'+cityBuildingImage(id,level,undefined,format)).metadata()
 const plot=PARCEL_PLOTS[index]
 const f=cityBuildingArtFrame(id,plot,art.width,art.height,cityArtOutline(id,level,format)!,flip,level)
 assert.ok(f.polygon.every(p=>parcelContainsPoint(plot,p,2)),`${id}: extends beyond plot`)
 assert.ok(buildingRoadClear(f.polygon),`${id}: crosses a street`)
 assert.ok(Math.abs(f.width/f.height-art.width/art.height)<1e-7,`${id}: stretched`)
 return {w:span(f.polygon,'x'),h:span(f.polygon,'y')}
}
test('small businesses use a coherent street scale without dwarfing civic structures',async()=>{
 for(const resolution of ['sm','full'] as const){
  const small=await Promise.all(['camci','mahzen','gozlukcu','ormanci','marangoz','mimar','simyahane','barutane','tasci'].map(id=>size(id,5,resolution)))
  assert.ok(small.every(s=>s.w>=150&&s.w<=185),JSON.stringify(small))
  assert.ok(Math.max(...small.map(s=>s.w))/Math.min(...small.map(s=>s.w))<=1.23)
  const [hall,market,depot]=await Promise.all(['divan','carsi','depo'].map(id=>size(id,5,resolution)))
  assert.ok(hall.w>market.w&&market.w>small[0].w&&depot.w>small[1].w)
 }
})
test('Divanhane never visibly shrinks on a milestone; stage 20 remains less than 8% wider than stage 1',async()=>{
 for(const resolution of ['sm','full'] as const)for(const flip of [false,true]){
  const stages=await Promise.all(BUILDING_VISUAL_MILESTONES.map(level=>size('divan',level,resolution,0,flip)))
  for(let i=1;i<stages.length;i++){
   assert.ok(stages[i].w>=stages[i-1].w*.99,JSON.stringify(stages))
   assert.ok(stages[i].w*stages[i].h>=stages[i-1].w*stages[i-1].h*.99,JSON.stringify(stages))
  }
  assert.ok(stages[4].w<=stages[0].w*1.08,JSON.stringify(stages))
 }
})

test('landmarks retain their visible width across upgrades on the neighbourhood reference plot',async()=>{
 for(const id of ['cami','kisla','medrese','carsi','hamam','mabet']){
  for(const format of ['sm','full'] as const){
   const stages=await Promise.all(BUILDING_VISUAL_MILESTONES.map(level=>size(id,level,format,3)))
   for(let i=1;i<stages.length;i++){
    assert.ok(stages[i].w>=stages[i-1].w-1,`${id} ${format} L${BUILDING_VISUAL_MILESTONES[i]}: ${JSON.stringify(stages)}`)
   }
  }
 }
})
