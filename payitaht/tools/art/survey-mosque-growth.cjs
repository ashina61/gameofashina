// Source art is either the existing original cutout or a fresh transparent PNG.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')
const root='public/images/game/buildings'

// Survey the base of the masonry and the ends of the real arcades.
const ground={
  1:[[.28,.75],[.43,.64],[.81,.66],[.79,.83],[.57,.93],[.35,.87]],
  5:[[.25,.73],[.44,.64],[.84,.66],[.83,.84],[.55,.95],[.32,.89]],
  10:[[.21,.76],[.41,.65],[.80,.70],[.79,.83],[.54,.97],[.27,.90]],
  15:[[.19,.79],[.40,.66],[.81,.70],[.79,.84],[.54,.98],[.27,.91]],
  20:[[.18,.82],[.38,.67],[.80,.69],[.73,.84],[.61,.98],[.26,.88]],
}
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
  for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])assert.ok(data[(y*w+x)*4+3]<8,`${file}: corner not transparent`)
  return hull(points).map(([x,y])=>[+(x/w).toFixed(6),+(y/h).toFixed(6)])
}
async function main(){
  await fs.mkdir(path.join(root,'parcel-growth'),{recursive:true})
  const result={}
  for(const level of [1,5,10,15,20]){
    const painted={1:1,5:2}[level]
    if(!painted&&!process.argv[2])continue
    const name=`parcel-growth/cami-${level}`
    const full=painted?`cami-painted-${painted}.webp`:`${name}.webp`
    const sm=`${name}-sm.webp`
    if(!painted){
      const image=sharp(path.join(process.argv[2],`cami-${level}.png`))
      assert.ok((await image.metadata()).hasAlpha)
      await image.resize({width:900}).webp({quality:83,alphaQuality:100,effort:5}).toFile(path.join(root,full))
    }
    await sharp(path.join(root,full)).resize({width:416}).webp({quality:78,alphaQuality:100,effort:5}).toFile(path.join(root,sm))
    result[level]={files:{full,sm},ground:ground[level],bounds:{full:await scan(path.join(root,full)),sm:await scan(path.join(root,sm))}}
  }
  await fs.writeFile('lib/game/city-map/cami-growth-art.json',JSON.stringify(result)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
