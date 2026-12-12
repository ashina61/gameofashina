import type { quayLayout } from '@/lib/game/city-map/quays'
import { paintEntrancePath } from './entrance-path'

type Layout = NonNullable<ReturnType<typeof quayLayout>>
type XY = [number, number]

/** Drawn once per site change below the existing building and its animated fleet. */
export function paintQuay(ctx:CanvasRenderingContext2D,tile:CanvasImageSource,stone:HTMLImageElement,
  layout:Layout,yard:boolean){
  const {anchor,walk,side,berth}=layout
  paintEntrancePath(ctx,tile,walk)
  ctx.save()
  ctx.translate(anchor.x,anchor.y)
  const poly=(points:XY[],fill:string)=>{
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.closePath();ctx.fillStyle=fill;ctx.fill()
  }
  const line=(a:XY,b:XY,color:string,width=1)=>{
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
  }
  // Broad stone apron extends inland under the rear wall. Angled returns
  // meet the beach on both sides, leaving the original slipway open.
  const deck:XY[]=[[-109,-22],[-58,-52],[52,-52],[109,-23],[116,11],[88,28],[-88,28],[-116,11]]
  const edge=deck.slice(3)
  ctx.shadowColor='rgba(35,27,12,.46)';ctx.shadowBlur=12;ctx.shadowOffsetY=9
  poly(deck,'#ae9063');ctx.shadowColor='transparent'
  for(let i=1;i<edge.length;i++){
    const [x,y]=edge[i-1],[u,v]=edge[i]
    const length=Math.hypot(u-x,v-y)
    ctx.save();ctx.transform((u-x)/length,(v-y)/length,0,1,x,y)
    for(let j=0;j<length;j+=40)ctx.drawImage(stone,0,0,stone.width*Math.min(1,(length-j)/40),stone.height,j,0,Math.min(40,length-j),14)
    ctx.fillStyle='rgba(52,40,29,.36)';ctx.fillRect(0,0,length,14)
    ctx.fillStyle='rgba(38,51,47,.55)';ctx.fillRect(0,11,length,4)
    ctx.fillStyle='rgba(224,255,245,.62)';ctx.fillRect(0,15,length,1.6)
    ctx.restore()
  }
  ctx.save();poly(deck,'#d2bc90');ctx.clip()
  for(let i=-3;i<3;i++)for(let j=-3;j<2;j++)ctx.drawImage(stone,i*55,j*19,55,19)
  ctx.fillStyle='rgba(255,222,158,.34)';ctx.fillRect(-120,-55,240,90)
  ctx.restore()
  for(let i=1;i<edge.length;i++)line(edge[i-1],edge[i],'#f4dbaa',3)
  ctx.scale(side,1)
  const end=berth.y-anchor.y-4
  // Narrow service jetty, piles and mooring cleats on the free side.
  ctx.fillStyle='rgba(16,42,45,.48)';ctx.fillRect(90,32,25,end-21)
  ctx.fillStyle='#553720';ctx.fillRect(89,24,23,end-17)
  for(let y=24,i=0;y<end;y+=5,i++){
    ctx.fillStyle=['#af7743','#c18a53','#b6804d'][i%3];ctx.fillRect(88,y,25,4.4)
    line([88,y],[113,y],'#dfb77b',.9)
    const grain=90+i*7%10
    line([grain,y+2],[grain+12,y+2.5],'rgba(77,41,16,.38)',.8)
    ctx.fillStyle='#674423'
    for(const x of [90,110])ctx.fillRect(x,y+1,1.4,1.4)
  }
  for(const y of [21,Math.round((end+21)/2),end]){
    for(const x of [89,112]){
      ctx.fillStyle='#51331e';ctx.fillRect(x-2.6,y-6,5.2,14)
      ctx.fillStyle='#b28954';ctx.fillRect(x-2.5,y-6,2,12)
      ctx.fillStyle='#e1bf85';ctx.beginPath();ctx.ellipse(x,y-6,3,2,0,0,Math.PI*2);ctx.fill()
    }
  }
  // The yard stores long timbers. The trade wharf stacks small cargo cases.
  ctx.translate(-92,4)
  if(yard){
    for(let i=0;i<5;i++){
      line([-13,5-i*4],[13,-6-i*4],'#58391d',5)
      line([-13,4-i*4],[13,-7-i*4],'#c68743',2)
    }
  }else for(const [x,y] of [[-4,-9],[5,-2],[-6,3],[-3,-14]]){
    poly([[x-6,y],[x+4,y+2],[x+4,y+11],[x-6,y+9]],'#875026')
    poly([[x+4,y+2],[x+9,y-1],[x+9,y+8],[x+4,y+11]],'#59341d')
    poly([[x-6,y],[x-1,y-3],[x+9,y-1],[x+4,y+2]],'#ddb470')
    line([x-5,y+1],[x+3,y+10],'#d99f61',1.6)
  }
  ctx.restore()
}
