/* Convert selected new Medrese PNG sprites to groundless web assets and measured hulls.
   Usage: node tools/art/prepare-medrese-growth.cjs 5:stage5.png 10:stage10.png 15:stage15.png 20:stage20.png */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')

const OUT = 'public/images/game/buildings/parcel-growth'
const RECORD = 'lib/game/city-map/medrese-growth-art.json'
// Surveyed footprint corners and rear/interior contact points on the source art.
const SURVEYS = {
  5: [[.024,.624],[.499,.488],[.982,.666],[.522,.905],[.451,.895]],
  10: [[.028,.625],[.493,.487],[.988,.654],[.543,.899],[.415,.892]],
  15: [[.028,.739],[.497,.541],[.976,.713],[.504,.984],[.387,.96]],
  20: [[.025,.65],[.50,.49],[.975,.65],[.52,.91],[.43,.9]],
}

function hull(points) {
  points.sort(([ax,ay],[bx,by]) => ax-bx || ay-by)
  const cross = ([ax,ay],[bx,by],[cx,cy]) => (bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
  const half = points => {
    const out = []
    for (const p of points) {
      while (out.length >= 2 && cross(out.at(-2),out.at(-1),p) <= 0) out.pop()
      out.push(p)
    }
    return out.slice(0,-1)
  }
  return [...half(points),...half(points.reverse())]
}
async function bounds(file) {
  const { data, info: {width,height} } = await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const edges = []
  for(let y=0;y<height;y++){
    let min=width,max=-1
    for(let x=0;x<width;x++){
      if(data[(y*width+x)*4+3]>8) {min=Math.min(min,x);max=x}
    }
    if(max>=0) edges.push([min,y],[max+1,y],[min,y+1],[max+1,y+1])
  }
  assert.ok(edges.length>height,'Empty or tiny alpha silhouette')
  return hull(edges).map(([x,y])=>[x/width,y/height])
}
async function convert(stage, file) {
  const {data,info:{width,height}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  let minX=width,minY=height,maxX=-1,maxY=-1,empty=0
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4+3
    if(data[i]<=8){data[i]=0;empty++;continue}
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)
  }
  assert.ok(empty/(width*height)>=.28,'A transparent sprite is required')
  const left=Math.max(0,minX-4),top=Math.max(0,minY-4)
  const crop={left,top,width:Math.min(width,maxX+5)-left,height:Math.min(height,maxY+5)-top}
  const files=Object.fromEntries(['full','sm'].map(size=>[size,path.join(OUT,`medrese-${stage}${size==='sm'?'-sm':''}.webp`)]))
  for(const [size,target] of Object.entries(files)) {
    await sharp(data,{raw:{width,height,channels:4}}).extract(crop).resize({width:size==='full'?960:480,withoutEnlargement:true})
      .webp({quality:87,alphaQuality:100,effort:5}).toFile(target)
  }
  return {bounds:{full:await bounds(files.full),sm:await bounds(files.sm)},
    ground:SURVEYS[stage].map(([x,y])=>[(x*width-left)/crop.width,(y*height-top)/crop.height])}
}
;(async()=>{
  const inputs=process.argv.slice(2)
  assert.ok(inputs.length,'Supply transparent PNGs as milestone:path (5, 10, 15, or 20)')
  await fs.mkdir(OUT,{recursive:true})
  const stages=JSON.parse(await fs.readFile(RECORD,'utf8'))
  for(const input of inputs){
    const match=/^(5|10|15|20):(.+)$/.exec(input)
    assert.ok(match,`Invalid milestone:path input: ${input}`)
    const [,stage,file]=match
    stages[stage]=await convert(stage,file)
  }
  await fs.writeFile(RECORD,JSON.stringify(stages)+'\n')
})().catch(error=>{console.error(error);process.exitCode=1})
