// Survey the actual dock cutouts, not the (invisible) edge of their canvases.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')

const root = 'public/images/game/buildings'
// Hand-mark the root of each pier or central slipway where it crosses the masonry.
const surveys = {
  liman: {1:[1,.45,.56],10:[3,.46,.58],15:[2,.46,.62],20:[null,.46,.62]},
  'liman-duz': {1:[1,.45,.55],10:[3,.51,.53],15:[2,.49,.66],20:[null,.49,.66]},
  tersane: {1:[1,.55,.59],10:[2,.53,.60],15:[3,.56,.52],20:[null,.56,.64]},
  'tersane-duz': {1:[1,.50,.48],10:[2,.50,.58],15:[3,.54,.65],20:[null,.54,.65]},
}
function hull(points){
  points.sort(([a,b],[c,d])=>a-c||b-d)
  const cross=([a,b],[c,d],[e,f])=>(c-a)*(f-b)-(d-b)*(e-a)
  const half=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p)}return out.slice(0,-1)}
  return [...half(points),...half(points.reverse())]
}
async function scan(file,pin){
  const {data,info:{width:w,height:h}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const points=[]
  const alpha=(x,y)=>data[(y*w+x)*4+3]
  assert.ok(alpha(Math.floor(pin[0]*w),Math.floor(pin[1]*h))>=128,`${file}: surveyed foundation lost alpha`)
  for(let y=0;y<h;y++){
    let l=w,r=-1
    for(let x=0;x<w;x++) if(alpha(x,y)>=8){l=Math.min(x,l);r=x}
    if(r>=0)points.push([l,y],[r+1,y],[l,y+1],[r+1,y+1])
  }
  assert.ok(points.length>h,`${file}: no cutout outline`)
  return hull(points).map(([x,y])=>[+(x/w).toFixed(6),+(y/h).toFixed(6)])
}
async function main(){
  const result={}
  const finalSourceDir = process.argv[2]
  await fs.mkdir(path.join(root,'parcel-growth'),{recursive:true})
  for(const [variant,entries] of Object.entries(surveys)){
    result[variant]={}
    for(const [level,[painted,x,y]] of Object.entries(entries)){
      if(!painted&&!finalSourceDir)continue
      const name=`parcel-growth/coast-${variant}-${level}`
      const fullName=painted?`${variant}-painted-${painted}.webp`:`${name}.webp`
      const smName=`${name}-sm.webp`
      const pin=[x,y]
      const full=path.join(root,fullName),sm=path.join(root,smName)
      // Keep the existing full artwork; compact the phone texture from that same canvas.
      if(!painted)await sharp(path.join(finalSourceDir,`${variant}.png`)).resize({width:768}).webp({quality:83,alphaQuality:100,effort:6}).toFile(full)
      await sharp(full).resize({width:384}).webp({quality:78,alphaQuality:100,effort:6}).toFile(sm)
      result[variant][level]={ files:{full:fullName,sm:smName}, pin:{x,y}, bounds:{ full:await scan(full,pin),sm:await scan(sm,pin) } }
    }
  }
  await fs.writeFile('lib/game/city-map/coast-growth-art.json',JSON.stringify(result)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
