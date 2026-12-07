/* Rebuild the Kışla WebP variants from the four original PNG cutouts.
 * Usage: node tools/art/prepare-kisla-growth.cjs <directory of kisla-LEVEL-concept.png> [level]
 * Stage 20 reuses the approved parcel-v4 sprite and its existing survey.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')

const levels = [1, 5, 10, 15]
const ground = {
  1: [[.016,.80],[.22,.53],[.52,.60],[.97,.65],[.56,.98],[.20,.89]],
  5: [[.02,.85],[.22,.62],[.50,.59],[.96,.72],[.70,.98],[.26,.92]],
  10: [[.02,.77],[.25,.58],[.49,.59],[.976,.82],[.65,.98],[.24,.88]],
  15: [[.008,.735],[.23,.535],[.52,.57],[.992,.69],[.75,.994],[.24,.835]],
}
function outline(data,w,h){
  const points = []; let count = 0
  for(let y=0;y<h;y++){
    let left=w,right=-1
    for(let x=0;x<w;x++) if(data[(y*w+x)*4+3]>=8){
      left=Math.min(left,x);right=x;count++
    }
    if(right>=0)points.push([left,y],[right+1,y],[left,y+1],[right+1,y+1])
  }
  assert.ok(count>w*h*.12 && count<w*h*.79,'expected an intact cutout with open alpha')
  return points
}
function hull(points){
  points.sort(([ax,ay],[bx,by])=>ax-bx||ay-by)
  const cross=([ax,ay],[bx,by],[cx,cy])=>(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
  const half=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p)}return out.slice(0,-1)}
  return [...half(points),...half(points.reverse())]
}
async function main(){
  const src=process.argv[2]
  assert.ok(src,'provide the directory of source cutouts')
  const dest='public/images/game/buildings/parcel-growth'
  await fs.mkdir(dest,{recursive:true})
  const only = process.argv[3] ? Number(process.argv[3]) : null
  assert.ok(only === null || levels.includes(only), 'use level 1, 5, 10 or 15')
  const result = only === null ? {} : JSON.parse(await fs.readFile('lib/game/city-map/kisla-growth-art.json', 'utf8'))
  for (const level of only === null ? levels : [only]) {
    const img=sharp(path.join(src,`kisla-${level}-concept.png`))
    assert.ok((await img.metadata()).hasAlpha,'original PNG needs real alpha')
    const {data,info}=await img.ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const {width:w,height:h}=info
    for(let i=3;i<data.length;i+=4) if(data[i]<8) data.fill(0,i-3,i+1)
    const points=outline(data,w,h), xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    const left=Math.max(0,Math.min(...xs)-4),top=Math.max(0,Math.min(...ys)-4)
    const crop={left,top,width:Math.min(w,Math.max(...xs)+4)-left,height:Math.min(h,Math.max(...ys)+4)-top}
    const stage={ground:ground[level],bounds:{}}
    for(const [size,width] of [['full',960],['sm',480]]){
      const file=path.join(dest,`kisla-${level}${size==='sm'?'-sm':''}.webp`)
      await sharp(data,{raw:{width:w,height:h,channels:4}}).extract(crop).resize({width}).webp({quality:82,alphaQuality:100,effort:5}).toFile(file)
      const next=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      const box=hull(outline(next.data,next.info.width,next.info.height))
      stage.bounds[size]=box.map(([x,y])=>[+(x/next.info.width).toFixed(6),+(y/next.info.height).toFixed(6)])
      console.log(file,next.info.width,next.info.height,(await fs.stat(file)).size)
    }
    result[level]=stage
  }
  await fs.writeFile('lib/game/city-map/kisla-growth-art.json',JSON.stringify(result)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
