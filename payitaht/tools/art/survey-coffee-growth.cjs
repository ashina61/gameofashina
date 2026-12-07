// Rebuild responsive cutouts and alpha hulls from the versioned contact survey.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')
const root='public/images/game/buildings'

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
  const source=process.argv[2]
  assert.ok(source,'Usage: node tools/art/survey-coffee-growth.cjs /folder/with/source-PNGs')
  const ground=require('./coffee-ground-contacts.json')
  const stages=[1,5,10,15,20]
  const only=process.argv[3] ? Number(process.argv[3]) : undefined
  if(only!==undefined)assert.ok(stages.includes(only),'Use a valid visual milestone')
  const catalogue='lib/game/city-map/kahvehane-growth-art.json'
  const result=only===undefined?{}:JSON.parse(await fs.readFile(catalogue,'utf8'))
  for(const level of only===undefined?stages:[only]){
    const name=`parcel-growth/kahvehane-${level}`
    const full=`${name}.webp`, sm=`${name}-sm.webp`
    const image=sharp(path.join(source,`kahvehane-${level}.png`))
    assert.ok((await image.metadata()).hasAlpha)
    await image.resize({width:832,withoutEnlargement:true}).webp({quality:81,alphaQuality:100,effort:5}).toFile(path.join(root,full))
    await sharp(path.join(root,full)).resize({width:384}).webp({quality:75,alphaQuality:100,effort:5}).toFile(path.join(root,sm))
    result[level]={files:{full,sm},ground:ground[level],bounds:{full:await scan(path.join(root,full)),sm:await scan(path.join(root,sm))}}
  }
  await fs.writeFile(catalogue,JSON.stringify(result)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
