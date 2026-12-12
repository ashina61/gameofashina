import { coastContactTarget, type CityParcel, type ParcelPoint } from './parcel-city'

// Landward access, measured from each road end to the back of the quay.
const approaches: Record<number, ParcelPoint[]> = {
  25: [{x:810,y:1440},{x:840,y:1467},{x:898,y:1492},{x:950,y:1556}],
  26: [{x:2400,y:1506},{x:2411,y:1522},{x:2412,y:1550}],
  27: [{x:1057,y:1456},{x:1120,y:1475},{x:1198,y:1473},{x:1253,y:1496}],
}

/** The free fleet lies beside the pier. A sailing vessel uses the channel beyond it. */
export function quayLayout(p:CityParcel,outline:readonly ParcelPoint[]){
  const walk=approaches[p.index]
  if(!walk||!outline.length)return null
  const anchor=coastContactTarget(p)
  const tipY=Math.max(...outline.map(q=>q.y))
  const tip=outline.filter(q=>q.y>=tipY-10)
  const tipX=tip.reduce((n,q)=>n+q.x,0)/tip.length
  const side=tipX>anchor.x+10||p.index===26&&tipX>=anchor.x-10?-1:1
  const berth={x:anchor.x+side*66,y:Math.max(anchor.y+92,tipY+14)}
  return {anchor,walk,side,berth}
}
