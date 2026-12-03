// Source art is either the existing original cutout or a fresh transparent PNG.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')
const root='public/images/game/buildings'

const ground={
  1:[[.22,.74],[.37,.64],[.76,.60],[.78,.76],[.56,.90],[.35,.88]],
  5:[[.09,.68],[.38,.59],[.90,.67],[.75,.90],[.37,.93],[.15,.78]],
  10:[[.07,.73],[.38,.62],[.94,.72],[.78,.87],[.47,.92],[.20,.84]],
  15:[[.06,.72],[.41,.59],[.93,.72],[.80,.86],[.49,.94],[.22,.83]],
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
  for(const level of [1,5,10,15]){
    const painted={1:1,5:2}[level]
    if(!painted&&!process.argv[2])continue
    const name=`parcel-growth/elcilik-${level}`
    const full=painted?`elcilik-painted-${painted}.webp`:`${name}.webp`
    const sm=`${name}-sm.webp`
    if(!painted){
      const image=sharp(path.join(process.argv[2],`elcilik-${level}.png`))
      assert.ok((await image.metadata()).hasAlpha)
      await image.resize({width:900}).webp({quality:83,alphaQuality:100,effort:5}).toFile(path.join(root,full))
    }
    await sharp(path.join(root,full)).resize({width:416}).webp({quality:78,alphaQuality:100,effort:5}).toFile(path.join(root,sm))
    result[level]={files:{full,sm},ground:ground[level],bounds:{full:await scan(path.join(root,full)),sm:await scan(path.join(root,sm))}}
  }
  await fs.writeFile('lib/game/city-map/elcilik-growth-art.json',JSON.stringify(result)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
