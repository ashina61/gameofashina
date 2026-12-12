import { PARCEL_PLOTS, type CityParcel, type ParcelPoint } from './parcel-city'

// A preview-only projection. Numeric save IDs, zones and unlock order remain
// with LIVE_SLOTS; this table contains visual anchors, never game state.
export const TOPKAPI_WORLD = { x:0,y:0,w:3238,h:1944 }
const xy = (x:number,y:number) => ({x:x*2,y:y*2})
// Each row holds the plot centre, then a surveyed joining point on the lane.
const land = [
 [601,319,621,362],[480,485,554,487],[1088,315,1094,354],
 [442,584,449,632],[348,408,352,457],[1280,566,1254,593],
 [497,382,551,361],[361,299,392,353],[1260,423,1220,366],
 [270,515,252,466],[220,238,281,253],[436,214,436,248],
 [200,348,232,293],[180,604,187,651],[117,463,173,493],[315,108,325,146],
 [1240,110,1234,146],[1369,136,1377,177],[1440,229,1382,231],
 [1437,313,1373,308],[1540,465,1482,423],[1490,535,1435,506],
 [1379,613,1379,667],[1216,237,1279,318],
] as const
export const TOPKAPI_GATES = [xy(831,50),xy(83,350),xy(1526,389)]
export const TOPKAPI_PLOTS: CityParcel[] = PARCEL_PLOTS.map(p=>{
 const i=p.index
 const r=land[i-1]
 const center=r?xy(r[0],r[1]):i===0?xy(837,237):i===25?xy(243,704):i===26?xy(816,664):i===27?xy(1320,721):xy(731,861)
 const width=i===0?720:r?192:i===28?324:272
 const height=i===0?430:r?102:i===28?162:252
 const polygon=Array.from({length:8},(_,j)=>({x:center.x+Math.sin(j*Math.PI/4)*width/2,y:center.y-Math.cos(j*Math.PI/4)*height/2}))
 return {...p,center,width,height,polygon}
})
export function topkapiRoad(index:number,from?:ParcelPoint):ParcelPoint[]|null{
 const row=land[index-1]
 if(!row)return null
 const p=TOPKAPI_PLOTS[index], target=xy(row[2],row[3])
 const dx=target.x-p.center.x,dy=target.y-p.center.y
 const edge=1/(Math.abs(dx)/(p.width/2)+Math.abs(dy)/(p.height/2))
 const start=from??{x:p.center.x+edge*dx,y:p.center.y+edge*dy}
 return [start,{x:start.x+(target.x-start.x)*.54,y:start.y+(target.y-start.y)*.50},target]
}
export function topkapiFrame(p:CityParcel,width:number,height:number,outline:ParcelPoint[],flip:boolean,highSilhouette=false){
 const pts=outline.map(q=>({x:(flip?1-q.x:q.x)*width,y:q.y*height}))
 const xs=pts.map(q=>q.x),ys=pts.map(q=>q.y)
 const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
 const s=Math.min((p.index<25?172:235)/Math.max(1,maxX-minX),(p.index<25?(highSilhouette?187:146):220)/Math.max(1,maxY-minY))
 const left=p.center.x-(minX+maxX)/2*s,top=p.center.y+p.height*.19-maxY*s
 const polygon=pts.map(q=>({x:left+q.x*s,y:top+q.y*s}))
 const bottom=top+maxY*s
 return {left,top,x:left+width*s/2,y:top+height*s/2,width:width*s,height:height*s,polygon,
  groundPolygon:[{x:p.center.x-32,y:bottom-16},{x:p.center.x+32,y:bottom-16},{x:p.center.x+30,y:bottom},{x:p.center.x-30,y:bottom}]}
}

// The first Ottoman art pass is deliberately limited to visual stage 1.
export function topkapiBuildingArt(id:string,level:number):{key:string;path:string}|null{
 if(level<1||level>=5||!['cami','medrese','kisla'].includes(id))return null
 return {key:`topkapi-bina-${id}-1`,path:`/images/game/city/topkapi/${id}-1.webp`}
}
