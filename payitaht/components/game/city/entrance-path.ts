import type { ParcelPoint } from '@/lib/game/city-map/parcel-city'

// Stone silhouettes traced on the shipped 1-1 terrain tile, at native size.
// The same painted surface, light and colour are used on the extra footway.
const cobbles:readonly (readonly (readonly [number,number])[])[]=[
 [[264,749],[271,745],[281,744],[290,746],[296,752],[289,757],[279,760],[268,758],[261,755]],
 [[232,756],[240,753],[251,751],[257,754],[258,759],[250,764],[239,766],[230,763]],
 [[293,747],[302,743],[313,742],[322,744],[326,748],[320,753],[310,758],[300,759],[294,754]],
 [[284,734],[291,730],[298,730],[302,734],[300,739],[293,741],[285,739],[281,737]],
 [[275,723],[283,719],[292,717],[298,719],[296,725],[288,728],[280,729],[275,727]],
 [[305,718],[314,716],[322,716],[328,719],[328,723],[321,725],[311,725],[305,722]],
]
const atlas=cobbles.map(poly=>{
 const x=Math.min(...poly.map(p=>p[0])),y=Math.min(...poly.map(p=>p[1]))
 const w=Math.max(...poly.map(p=>p[0]))-x,h=Math.max(...poly.map(p=>p[1]))-y
 return {x,y,w,h,poly}
})
const fract=(n:number)=>n-Math.floor(n)
const value=(i:number)=>fract(Math.sin((i+1)*12.9898)*43758.5453)

export function pathBounds(p:readonly ParcelPoint[]){
 const x=Math.floor(Math.min(...p.map(q=>q.x)))-18
 const y=Math.floor(Math.min(...p.map(q=>q.y)))-14
 const w=Math.ceil(Math.max(...p.map(q=>q.x)))-x+18
 const h=Math.ceil(Math.max(...p.map(q=>q.y)))-y+14
 return {x,y,w,h}
}

function stamp(ctx:CanvasRenderingContext2D,terrain:CanvasImageSource,x:number,y:number,w:number,h:number,angle:number,k:number,alpha:number){
 const stone=atlas[k%atlas.length]
 ctx.save();ctx.translate(x,y);ctx.rotate(angle)
 ctx.beginPath()
 stone.poly.forEach(([u,v],i)=>{
  const px=(u-stone.x)/stone.w*w-w/2,py=(v-stone.y)/stone.h*h-h/2
  if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)
 })
 ctx.closePath()
 ctx.save()
 ctx.globalAlpha=alpha*.35
 ctx.translate(.4,.8);ctx.fillStyle='#795530';ctx.fill()
 ctx.restore()
 ctx.clip();ctx.globalAlpha=alpha
 ctx.drawImage(terrain,stone.x,stone.y,stone.w,stone.h,-w/2,-h/2,w,h)
 ctx.restore()
}

/** Stepping stones between the door and the established street. No solid strip. */
export function paintEntrancePath(ctx:CanvasRenderingContext2D,terrain:CanvasImageSource,p:readonly ParcelPoint[]){
 const legs=p.slice(1).map((b,i)=>{
  const a=p[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
  return {a,dx,dy,len}
 }).filter(s=>s.len>0)
 const length=legs.reduce((sum,s)=>sum+s.len,0)
 const at=(n:number)=>{
  let d=n
  for(const leg of legs){
   if(d<=leg.len)return {x:leg.a.x+leg.dx*d/leg.len,y:leg.a.y+leg.dy*d/leg.len,nx:-leg.dy/leg.len,ny:leg.dx/leg.len}
   d-=leg.len
  }
  return null
 }
 // Offset the two rows, let the pavers wander at the shoulders, and leave
 // the terrain visible in the joints. The head of the street stays painted.
 for(const [side,i] of [[-1,0],[1,1]] as const){
  let d=2+i*4
  for(let row=0;d<length-2;row++){
   const k=row*7+i*11,pin=at(d)
   if(!pin)break
   const a=value(k),b=value(k+1),c=value(k+2),u=d/length
   const inset=3.2+u*2.3+a*1.5
   const x=pin.x+side*pin.nx*inset,y=pin.y+side*pin.ny*inset
   const w=10+a*6+u*1.8,h=6+b*3.4
   const opacity=Math.min(.99,.79+u*.25)*(1-Math.max(0,(u-.89)/.11)*.25)
   stamp(ctx,terrain,x,y,w,h,(c-.5)*.45,k,opacity)
   if(row%3===2&&u>.52&&u<.92){
    stamp(ctx,terrain,x+side*pin.nx*5,y+side*pin.ny*5,w*.48,h*.58,(a-.5)*.55,k+2,.67)
   }
   d+=h*.93+1.7
  }
 }
}
