// Normalize four alpha cutouts from a reviewed 2×2 source; keep one existing
// stage intact. Pixel contours and foot samples are generated in the same space.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const sharp=require('sharp')
const book=process.argv[2]==='--culture' ? 'culture' : process.argv[2]==='--harbor' ? 'harbor' : process.argv[2]==='--stores' ? 'store' : process.argv[2]==='--produce' ? 'produce' : process.argv[2]==='--crafts' ? 'craft' : 'civic-street'
const file=`lib/game/city-map/${book}-growth-art.json`
const root='public/images/game/buildings/parcel-growth'
const stages=book==='culture' ? {siginak:[1,10,15,20],tekke:[1,10,15,20],mabet:[1,10,15,20],karagoz:[1,10,15,20]} : book==='harbor' ? {ticaret_merkezi:[1,10,15,20],harita_arsivi:[1,10,15,20],korsan_kalesi:[1,10,15,20]} : book==='store' ? {tophane:[1,10,15,20],barutane:[1,10,15,20],depo:[1,10,15,20]} : book==='produce' ? {bagci:[1,10,15,20],mahzen:[1,10,15,20],simyahane:[1,10,15,20]} : book==='craft' ? {ormanci:[1,10,15,20],mimar:[1,10,15,20],gozlukcu:[1,10,15,20]} : {muze:[1,5,15,20],carsi:[1,5,10,20],hamam:[1,5,10,20]}

function hull(points){
 points.sort(([a,b],[c,d])=>a-c||b-d)
 const cross=([a,b],[c,d],[e,f])=>(c-a)*(f-b)-(d-b)*(e-a)
 const half=ps=>{const out=[];for(const p of ps){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p)}return out.slice(0,-1)}
 return [...half(points),...half(points.reverse())]
}
async function scan(path){
 const {data,info:{width:w,height:h}}=await sharp(path).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const points=[],bottom=Array(w).fill(-1)
 let n=0
 for(let y=0;y<h;y++){
  let l=w,r=-1
  for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>=8){
   l=Math.min(l,x);r=x;n++
   if(data[(y*w+x)*4+3]>=130)bottom[x]=y
  }
  if(r>=0)points.push([l,y],[r+1,y],[r+1,y+1],[l,y+1])
 }
 assert.ok(n>w*h*.20&&n<w*h*.84,`${path}: must be an isolated transparent sprite`)
 for(const [x,y] of [[0,0],[w-1,0],[0,h-1],[w-1,h-1]])assert.ok(data[(y*w+x)*4+3]<8,`${path}: opaque corner`)
 const norm=(a,z)=>+(a/z).toFixed(6)
 const foot=[.08,.20,.36,.52,.68,.84,.92].map(x=>{
  const center=Math.round(w*x),radius=Math.max(2,Math.round(w*.014))
  const low=Math.max(...bottom.slice(center-radius,center+radius+1))
  assert.ok(low>h*.48,`${path}: ground missing at ${x}`)
  return [x,norm(low,h)]
 })
 const rearY=Math.min(...foot.map(p=>p[1]))-.14
 const ground=hull([...foot,[.48,Math.max(.49,rearY)]])
 return {bounds:hull(points).map(([x,y])=>[norm(x,w),norm(y,h)]),ground}
}
function safeSplit(length,counts){
 const middle=length/2
 let best=null
 for(let x=Math.floor(length*.39);x<length*.61;x++){
  const sum=counts.slice(x-4,x+5).reduce((a,b)=>a+b,0)
  if(sum===0&&(best===null||Math.abs(x-middle)<Math.abs(best-middle)))best=x
 }
 assert.ok(best,'No transparent gutter; use another atlas, do not crop through the art')
 return best
}
async function cut(source,i){
 const {data,info:{width,height}}=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const rows=Array(height).fill(0)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>64)rows[y]++
 const splitY=safeSplit(height,rows),top=i<2?0:splitY,endY=i<2?splitY:height
 const columns=Array(width).fill(0)
 for(let y=top;y<endY;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>64)columns[x]++
 const splitX=safeSplit(width,columns),left=i%2===0?0:splitX,endX=i%2===0?splitX:width
 let x0=width,x1=-1,y0=height,y1=-1
 for(let y=top;y<endY;y++)for(let x=left;x<endX;x++)if(data[(y*width+x)*4+3]>64){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 assert.ok(x0>=left+3&&y0>=top+3&&x1<endX-3&&y1<endY-3,'Sprite touches its allocated atlas cell')
 return sharp(source).extract({left:x0-3,top:y0-3,width:x1-x0+7,height:y1-y0+7}).png().toBuffer()
}
async function encode(image,abs,width,quality) {
 const resized=await sharp(image).resize({width,withoutEnlargement:true}).png().toBuffer({resolveWithObject:true})
 const px=Math.max(4,Math.round(resized.info.width*.029)),py=Math.max(4,Math.round(resized.info.height*.029))
 await sharp(resized.data).extend({top:py,bottom:py,left:px,right:px,background:'#00000000'})
  .webp({quality,effort:5,alphaQuality:100}).toFile(abs)
}
async function main(){
 const sources=process.argv.slice(book==='civic-street' ? 2 : 3)
 const sourceArgs=sources.map(arg=>{
  const [name,source]=arg.split('=',2),[id,stage]=name.split(':',2)
  const at=stage==null?null:Number(stage)
  assert.ok(source&&Object.hasOwn(stages,id)&&(at===null||stages[id].includes(at)), 'Usage: survey-civic-street-atlas.cjs [--crafts|--produce|--stores|--harbor|--culture] building=atlas.png or building:stage=isolated.png')
  return {id,at,source}
 })
 assert.ok(sourceArgs.length,'Provide at least one sprite source')
 const out=JSON.parse(await fs.readFile(file,'utf8'))
 const preserved=book==='culture' ? {siginak:5,tekke:5,mabet:5,karagoz:5} : book==='harbor' ? {ticaret_merkezi:5,harita_arsivi:5,korsan_kalesi:5} : book==='store' ? {tophane:5,barutane:5,depo:5} : book==='produce' ? {bagci:5,mahzen:5,simyahane:5} : book==='craft' ? {ormanci:5,mimar:5,gozlukcu:5} : {muze:10,carsi:15,hamam:15}
 for(const {id,at:only,source} of sourceArgs){
  const levels=only===null?stages[id]:[only]
  const level=preserved[id],original=out[id]?.[level]
  assert.ok(original,`${id} needs its retained stage in the catalogue`)
  const art=only===null?(out[id]={[level]:original}):out[id]
  for(const [i,at] of levels.entries()){
   const image=only===null?await cut(source,i):await sharp(source).trim({background:'#00000000',threshold:28}).png().toBuffer()
   const full=`${id}-${at}.webp`,sm=`${id}-${at}-sm.webp`
   await encode(image,`${root}/${full}`,620,72)
   await encode(image,`${root}/${sm}`,344,72)
   const large=await scan(`${root}/${full}`),small=await scan(`${root}/${sm}`)
   art[at]={files:{full:`parcel-growth/${full}`,sm:`parcel-growth/${sm}`},ground:large.ground,bounds:{full:large.bounds,sm:small.bounds}}
  }
 }
 await fs.writeFile(file,JSON.stringify(out)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
