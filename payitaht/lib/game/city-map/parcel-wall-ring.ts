import type { ParcelPoint } from './parcel-city'

export type WallSpan = {
  start: ParcelPoint
  end: ParcelPoint
  backStart: ParcelPoint
  backEnd: ParcelPoint
  /** Distance along this unbroken curtain, including previous bends. */
  masonryOffset: number
}

// The same physical stone courses are used at every wall level. Raising a
// wall reveals more courses instead of stretching three rows into boulders.
export const WALL_MASONRY = { width: 72, height: 24 }

// All five silhouettes use the same surveyed ground path. Growth adds visible
// masonry and bastions without shifting a gate, a road or the coastline.
export const WALL_GROWTH = [
  {level:1,height:34,towerCount:11,merlonStep:0,merlonWidth:0,walkTrim:false},
  {level:5,height:40,towerCount:15,merlonStep:34,merlonWidth:10,walkTrim:false},
  {level:10,height:46,towerCount:18,merlonStep:30,merlonWidth:12,walkTrim:false},
  {level:15,height:52,towerCount:21,merlonStep:27,merlonWidth:12,walkTrim:true},
  {level:20,height:58,towerCount:24,merlonStep:25,merlonWidth:14,walkTrim:true},
] as const
export type WallGrowth = (typeof WALL_GROWTH)[number]
export function wallGrowth(level:number):WallGrowth {
  return level>=20?WALL_GROWTH[4]:level>=15?WALL_GROWTH[3]:level>=10?WALL_GROWTH[2]:level>=5?WALL_GROWTH[1]:WALL_GROWTH[0]
}


export function wallMasonrySlices(length:number,offset:number){
  const slices:Array<{x:number;width:number;sourceX:number;sourceWidth:number}>=[]
  for(let x=0;x<length-1e-8;){
    const phase=((offset+x)%WALL_MASONRY.width+WALL_MASONRY.width)%WALL_MASONRY.width
    const width=Math.min(length-x,WALL_MASONRY.width-phase)
    slices.push({x,width,sourceX:phase/WALL_MASONRY.width,sourceWidth:width/WALL_MASONRY.width})
    x+=width
  }
  return slices
}

export const wallSpanDepth=(span:WallSpan)=>Math.max(
  (span.start.y+span.end.y)/2,(span.backStart.y+span.backEnd.y)/2,
)+1

export const wallFaceLength=(span:WallSpan)=>span.start.y+span.end.y>=span.backStart.y+span.backEnd.y
  ? Math.hypot(span.end.x-span.start.x,span.end.y-span.start.y)
  : Math.hypot(span.backEnd.x-span.backStart.x,span.backEnd.y-span.backStart.y)

/** A bend's two curtain faces must never paint over its bastion. */
export function wallTowerDepth(point:ParcelPoint,spans:WallSpan[]){
  return Math.max(point.y+5,...spans
    .filter(span=>wallDistanceToSegment(point,span.start,span.end).distance<1)
    .map(span=>wallSpanDepth(span)+2))
}

const worldPoint = ([x,y]: readonly [number,number]):ParcelPoint => ({x:x*2,y:y*2})
const distance = (a:ParcelPoint,b:ParcelPoint) => Math.hypot(b.x-a.x,b.y-a.y)
const midpoint = (a:ParcelPoint,b:ParcelPoint) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

export function wallDistanceToSegment(point:ParcelPoint,a:ParcelPoint,b:ParcelPoint){
  const dx=b.x-a.x,dy=b.y-a.y
  const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy||1)))
  const nearest={x:a.x+dx*t,y:a.y+dy*t}
  return {distance:distance(point,nearest),t,nearest}
}

// The boundary is traced on the actual 1586×992 terrain reference. Openings
// are measured separately at roads and the stream; the sea stays unfortified.
// The terminal towers sit on the cliff shoulders, not the band of trees
// just inland. Retain the short returns so the curtains follow the terrain
// to those footings without tracing a wall across the waterfront.
const westCliff = [195,725] as const
const eastCliff = [1447,764] as const
// One break per road or stream. The east approach meets the lower track,
// not the dead end behind the orchard. Keep the high ridge in long sweeps.
const landRuns = [
  [westCliff,[169,693],[137,657],[120,593],[119,549],[129,490],[154,445]],
  [[151,389],[133,349],[175,300],[231,261],[252,227],[299,199],[365,157]],
  [[428,141],[486,118],[560,109],[630,108],[699,101],[784,102],
   [864,109],[950,109],[1032,101],[1115,94]],
  [[1221,112],[1273,149],[1331,172],[1385,208],[1435,261],[1466,311],
   [1482,367],[1498,428],[1515,496],[1490,555],[1455,611]],
  [[1491,680],[1483,708],[1456,745],eastCliff],
] as const

const runs=landRuns.map(line=>line.map(worldPoint))
const last=(i:number)=>runs[i][runs[i].length-1]
const gates=[
  {name:'kuzey',left:last(1),right:runs[2][0],arch:true},
  {name:'dere',left:last(2),right:runs[3][0],arch:false},
  {name:'bati',left:last(0),right:runs[1][0],arch:false},
  {name:'dogu',left:last(3),right:runs[4][0],arch:false},
].map(gate=>({...gate,center:midpoint(gate.left,gate.right)}))

function offsetFromWall(a:ParcelPoint,b:ParcelPoint){
  const length=distance(a,b)
  return {x:(b.y-a.y)*23/length,y:(a.x-b.x)*13/length}
}

function toSpans(line:ParcelPoint[]):WallSpan[]{
  const offsets=line.slice(1).map((point,i)=>offsetFromWall(line[i],point))
  // Shared back vertices keep the wide top of the wall connected at bends.
  const back=line.map((point,i)=>{
    const before=offsets[Math.max(0,i-1)],after=offsets[Math.min(i,offsets.length-1)]
    const offset=midpoint(before,after)
    return {x:point.x+offset.x,y:point.y+offset.y}
  })
  let masonryOffset=0
  return line.slice(1).map((end,i)=>{
    const span={start:line[i],end,backStart:back[i],backEnd:back[i+1],masonryOffset}
    masonryOffset+=wallFaceLength(span)
    return span
  })
}

const spans=runs.flatMap(toSpans)
// The first eight protect both cliff ends and all unarched openings.
// Additional bastions are placed on actual joints of the same curtain.
const towers = [
  runs[0][0],last(4),last(0),runs[1][0],last(2),runs[3][0],last(3),runs[4][0],
  runs[2][4],runs[1][4],runs[3][4],
  runs[0][3],runs[2][2],runs[2][7],runs[3][7],
  runs[1][2],runs[3][2],runs[3][9],
  runs[0][2],runs[2][5],runs[4][1],
  runs[0][5],runs[2][8],runs[3][5],
]

export const CITY_WALL_PLAN={
  gates,spans,towers,
  waterfront:{start:last(runs.length-1),end:runs[0][0]},
}


export const wallGrowthTowers=(stage:WallGrowth):ParcelPoint[]=>
  CITY_WALL_PLAN.towers.slice(0,stage.towerCount)
