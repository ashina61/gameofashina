const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')
const pathOut='public/images/game/buildings/parcel-v10'
const ground=require('./street-ground-contacts.json')

function hull(points){
 points.sort(([a,b],[c,d])=>a-c||b-d)
 const cross=([a,b],[c,d],[e,f])=>(c-a)*(f-b)-(d-b)*(e-a)
 const half=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p)}return out.slice(0,-1)}
 return [...half(points),...half(points.reverse())]
}
async function scan(file){
 const {data,info:{width:w,height:h}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const points=[];let occupied=0
 for(let y=0;y<h;y++){
  let l=w,r=-1
  for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>=8){l=Math.min(x,l);r=x;occupied++}
  if(r>=0)points.push([l,y],[r+1,y],[l,y+1],[r+1,y+1])
 }
 assert.ok(occupied>w*h*.16&&occupied<w*h*.8,`${file}: open transparent cutout required`)
 for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])assert.ok(data[(y*w+x)*4+3]<8,`${file}: opaque corner`)
 return hull(points).map(([x,y])=>[+(x/w).toFixed(6),+(y/h).toFixed(6)])
}

async function main(){
 await fs.mkdir(pathOut,{recursive:true})
 const record='lib/game/city-map/street-art.json'
 const only=process.argv[3]
 assert.ok(!only||Object.hasOwn(ground,only),`No ground survey for ${only}`)
 const result=only?JSON.parse(await fs.readFile(record,'utf8')):{}
 for(const [id,points] of Object.entries(ground)){
  if(only&&id!==only)continue
  const image=sharp(path.join(process.argv[2],`${id}.png`))
  assert.ok((await image.metadata()).hasAlpha,`${id}: missing transparent alpha`)
  // The islet contact survey is normalized to the original (uncropped) art.
  const png=await (id==='korsan_kalesi'?image.resize({width:832}):image.trim({background:'#00000000',threshold:8,lineArt:true}).resize({width:800})
   .extend({left:14,right:14,top:14,bottom:14,background:{r:0,g:0,b:0,alpha:0}})).png().toBuffer()
  const sm=`${pathOut}/${id}-sm.webp`,full=`${pathOut}/${id}.webp`
  await sharp(png).resize({width:400}).webp({quality:78,alphaQuality:100,effort:5}).toFile(sm)
  await sharp(png).webp({quality:83,alphaQuality:100,effort:5}).toFile(full)
  result[id]={ground:points,bounds:{sm:await scan(sm),full:await scan(full)}}
 }
 await fs.writeFile(record,JSON.stringify(result)+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
