// Measure exactly the silhouettes the painted city renders at a single camera scale.
const fs=require('node:fs')
const sharp=require('sharp')
const {BUILDING_IDS}=require('../lib/game/core/types.ts')
const {cityArtOutline,cityBuildingArtFrame,cityBuildingImage,PARCEL_PLOTS}=require('../lib/game/city-map/parcel-city.ts')
const levels=[1,5,10,15,20]
const span=(points,k)=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))
async function main(){
 const rows=[]
 for(const id of BUILDING_IDS){
  if(id==='surlar')continue
  const plot=PARCEL_PLOTS[id==='divan'?0:id==='liman'?25:id==='tersane'?26:id==='korsan_kalesi'?28:3]
  for(const level of levels){
   const file='public'+cityBuildingImage(id,level)
   const outline=cityArtOutline(id,level,'sm')
   const {width,height}=await sharp(file).metadata()
   const frame=cityBuildingArtFrame(id,plot,width,height,outline,false,level)
   rows.push({id,level,file,width:+span(frame.polygon,'x').toFixed(1),height:+span(frame.polygon,'y').toFixed(1),base:+span(frame.groundPolygon,'x').toFixed(1),w:frame.width,h:frame.height})
  }
 }
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n')
 for(const id of new Set(rows.map(r=>r.id)))console.log(id.padEnd(18),rows.filter(r=>r.id===id).map(r=>`${Math.round(r.width)}×${Math.round(r.height)}`).join(' '))
}
main().catch(e=>{console.error(e);process.exitCode=1})
