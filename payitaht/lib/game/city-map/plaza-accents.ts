import type { ParcelPoint } from './parcel-city'

export const PLAZA_ACCENT_ART = {
  bench: '/images/game/decor/stone-bench-sm.webp',
  pots: '/images/game/decor/terracotta-pots-sm.webp',
  lavender: '/images/game/decor/lavender-sm.webp',
} as const

type Accent = Readonly<{ key:keyof typeof PLAZA_ACCENT_ART; x:number; y:number; width:number; height:number }>

// A small rest garden on the dry shoulder below the Divanhane plaza.
// Anchors are the base of each sprite, in the painted city's world coordinates.
export const PLAZA_ACCENTS: readonly Accent[] = [
  {key:'bench',x:1729,y:1013,width:56,height:36.75},
  {key:'pots',x:1771,y:1004,width:30,height:21.796875},
  {key:'lavender',x:1718,y:1043,width:32,height:24},
]

export function accentBounds(a:Accent): ParcelPoint[] {
  const l=a.x-a.width/2,r=a.x+a.width/2,t=a.y-a.height
  return [{x:l,y:t},{x:r,y:t},{x:r,y:a.y},{x:l,y:a.y}]
}

export function accentNear(a:Accent,p:ParcelPoint,margin=0) {
  return p.x>=a.x-a.width/2-margin&&p.x<=a.x+a.width/2+margin&&p.y>=a.y-a.height-margin&&p.y<=a.y+margin
}
