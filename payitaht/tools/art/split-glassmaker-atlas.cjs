// Split a transparent 2x2 source atlas for survey-glassmaker-growth.cjs.
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')

async function main(){
 const [source,dest]=process.argv.slice(2)
 assert.ok(source&&dest,'Usage: node tools/art/split-glassmaker-atlas.cjs atlas.png output-directory')
 const {data,info:{width:w,height:h}}=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const levels=[5,10,15,20], pad=8
 await fs.mkdir(dest,{recursive:true})
 for(const [i,level] of levels.entries()){
  const c=i%2,r=Math.floor(i/2)
  const x0=Math.floor(w*c/2),x1=Math.floor(w*(c+1)/2),y0=Math.floor(h*r/2),y1=Math.floor(h*(r+1)/2)
  let left=x1,top=y1,right=x0,bottom=y0
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(data[(y*w+x)*4+3]>=8){
   left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)
  }
  assert.ok(left>=x0+pad&&top>=y0+pad&&right<x1-pad&&bottom<y1-pad,`stage ${level}: atlas gutter clipped`)
  await sharp(source).extract({left:left-pad,top:top-pad,width:right-left+1+2*pad,height:bottom-top+1+2*pad}).png().toFile(path.join(dest,`camci-${level}.png`))
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
