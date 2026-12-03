// Reproduce the responsive cutouts and alpha hulls from the approved sheets.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')
const root='public/images/game/buildings'
const stages=[1,5,10,15,20]
const original={
 saray:{1:'saray-painted-1.webp',5:'saray-painted-2.webp',10:'saray-painted-3.webp'},
 valilik:{1:'parcel-v2/valilik.webp'},
}
const ground=require('./civic-ground-contacts.json')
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
 assert.ok(occupied>w*h*.16&&occupied<w*h*.80,`${file}: open transparent cutout required`)
 for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])assert.ok(data[(y*w+x)*4+3]<8,`${file}: corner not transparent`)
 return hull(points).map(([x,y])=>[+(x/w).toFixed(6),+(y/h).toFixed(6)])
}
async function main(){
 await fs.mkdir(path.join(root,'parcel-growth'),{recursive:true})
 const result={}
 for(const [id,existing] of Object.entries(original)){
  result[id]={}
  for(const level of stages){
   const name=`parcel-growth/${id}-${level}`
   const full=existing[level]??`${name}.webp`,sm=`${name}-sm.webp`
   if(!existing[level]){
    const image=sharp(path.join(process.argv[2],`${id}-${level}.png`))
    assert.ok((await image.metadata()).hasAlpha,`${id} ${level}: missing transparent alpha`)
    // Trim the generator's outer padding, keeping the anti-aliasing intact.
    const {data,info:{width,height}}=await image.ensureAlpha().raw().toBuffer({resolveWithObject:true})
    let x0=width,y0=height,x1=0,y1=0
    for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>=8){
     x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
    }
    assert.ok(x1>x0&&y1>y0)
    await image.extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1}).resize({width:860})
     .extend({left:12,right:12,top:12,bottom:12,background:{r:0,g:0,b:0,alpha:0}})
     .webp({quality:83,alphaQuality:100,effort:5}).toFile(path.join(root,full))
   }
   await sharp(path.join(root,full)).resize({width:400}).webp({quality:78,alphaQuality:100,effort:5}).toFile(path.join(root,sm))
   assert.ok(ground[id][level]?.length>=4,`Survey ground for ${id} ${level}`)
   result[id][level]={files:{full,sm},ground:ground[id][level],bounds:{full:await scan(path.join(root,full)),sm:await scan(path.join(root,sm))}}
  }
 }
 await fs.writeFile('lib/game/city-map/civic-growth-art.json',JSON.stringify(result)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
