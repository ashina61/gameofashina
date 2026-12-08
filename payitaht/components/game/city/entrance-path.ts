import type * as Phaser from 'phaser'
import type { ParcelPoint } from '@/lib/game/city-map/parcel-city'

/** A short, worn cobble approach; no hit target or extra texture. */
export function paintEntrancePath(g:Phaser.GameObjects.Graphics,p:readonly ParcelPoint[]){
 const line=(width:number,color:number,alpha:number)=>{
  g.lineStyle(width,color,alpha)
  g.beginPath();g.moveTo(p[0].x,p[0].y)
  for(const q of p.slice(1))g.lineTo(q.x,q.y)
  g.strokePath()
  for(const q of p.slice(1,-1))g.fillStyle(color,alpha).fillCircle(q.x,q.y,width/2)
 }
 line(19,0xa18656,.16)
 line(15,0xc1a56e,.44)
 line(11,0xd4b67e,.37)
 let n=0
 for(let i=1;i<p.length;i++){
  const a=p[i-1],b=p[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
  for(let s=3;s<d-2;s+=5){
   const t=s/d
   for(const side of [-1,1]){
    const k=(n*13+(side+1)*7)%17
    const off=side*(2+k%3),x=a.x+dx*t-dy/d*off,y=a.y+dy*t+dx/d*off
    g.fillStyle(0x9f8353,.31).fillEllipse(x,y+.8,5.1+k%3,3.6)
    g.fillStyle(k%3===0?0xc7a774:k%3===1?0xe1c38e:0xd6ba84,.84).fillEllipse(x,y,4.8+k%3,3.1)
   }
   n++
  }
 }
}
