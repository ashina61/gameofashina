import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import terrain from './terrain-tiles.json'
import { CITY_ROADS, PARCEL_PLOTS, PARCEL_WORLD, parcelContainsPoint } from './parcel-city'
import { CITY_WALL_PLAN, WALL_MASONRY, wallMasonrySlices, wallDistanceToSegment, wallSpanDepth, wallTowerDepth, wallFaceLength, WALL_GROWTH, wallGrowth, wallGrowthTowers } from './parcel-wall-ring'

const distance=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y)

test('masonry continues across bends with fixed stone scale and no uncovered slices',()=>{
  for(const [i,span] of CITY_WALL_PLAN.spans.entries()){
    const length=wallFaceLength(span)
    const slices=wallMasonrySlices(length,span.masonryOffset)
    let covered=0
    for(const slice of slices){
      assert.ok(Math.abs(slice.x-covered)<1e-7)
      assert.ok(slice.width>0&&slice.sourceWidth>0)
      assert.ok(slice.sourceX>=0&&slice.sourceX+slice.sourceWidth<=1+1e-8)
      assert.ok(Math.abs(slice.width/slice.sourceWidth-WALL_MASONRY.width)<1e-7)
      covered+=slice.width
    }
    assert.ok(Math.abs(covered-length)<1e-7)
    const next=CITY_WALL_PLAN.spans[i+1]
    if(next&&distance(span.end,next.start)<.01){
      assert.ok(Math.abs(next.masonryOffset-span.masonryOffset-length)<1e-7)
    }else if(next)assert.equal(next.masonryOffset,0)
  }
  const edge=wallMasonrySlices(31,WALL_MASONRY.width-1)
  assert.equal(edge[0].width,1)
  assert.equal(edge[1].sourceX,0)
  assert.equal(edge[1].width,30)
})

test('bastions at concave bends stay in front of both incident curtain walls',()=>{
  for(const point of CITY_WALL_PLAN.towers){
    const adjacent=CITY_WALL_PLAN.spans.filter(s=>wallDistanceToSegment(point,s.start,s.end).distance<1)
    assert.ok(adjacent.length>0)
    for(const span of adjacent)assert.ok(wallTowerDepth(point,CITY_WALL_PLAN.spans)>wallSpanDepth(span))
  }
  const bend={x:1398,y:202}
  assert.ok(wallTowerDepth(bend,CITY_WALL_PLAN.spans)>bend.y+5,'old y+5 depth hid the northern bastion')
})

test('surveyed wall and its thickness clear all land plots and the waterfront',()=>{
  const {spans,towers,waterfront}=CITY_WALL_PLAN
  assert.ok(distance(waterfront.start,waterfront.end)>1500)
  for(const [i,s] of spans.entries()){
    const length=distance(s.start,s.end)
    const count=Math.ceil(length/8)
    for(let j=0;j<=count;j++){
      const t=j/count
      for(const [a,b] of [[s.start,s.end],[s.backStart,s.backEnd]]){
        const q={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
        assert.ok(q.x>=0&&q.x<=PARCEL_WORLD.w&&q.y>=0&&q.y<=Math.max(waterfront.start.y,waterfront.end.y)+14)
        for(const plot of PARCEL_PLOTS)assert.ok(!parcelContainsPoint(plot,q,-24),`wall section ${i} covers plot ${plot.index}`)
      }
    }
    const next=spans[i+1]
    if(next&&distance(s.end,next.start)<.01)assert.deepEqual(s.backEnd,next.backStart)
  }
  for(const point of towers)for(const plot of PARCEL_PLOTS)assert.ok(!parcelContainsPoint(plot,point,-25))
})

test('curtain walls leave the painted roads and northern stream open',()=>{
  const {spans,gates}=CITY_WALL_PLAN
  for(const line of CITY_ROADS)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],steps=Math.ceil(distance(a,b)/8)
    for(let j=0;j<=steps;j++){
      const q={x:a.x+(b.x-a.x)*j/steps,y:a.y+(b.y-a.y)*j/steps}
      assert.ok(spans.every(s=>wallDistanceToSegment(q,s.start,s.end).distance>=28),'wall crosses a road')
    }
  }
  for(const gate of gates){
    assert.ok(distance(gate.left,gate.right)>=100,`narrow opening at ${gate.name}`)
    assert.ok(spans.every(s=>wallDistanceToSegment(gate.center,s.start,s.end).distance>=38))
  }
  assert.ok(distance(gates[0].center,CITY_ROADS[0][1])<45,'north arch misses the road')
  assert.ok(spans.every(s=>wallDistanceToSegment({x:2288,y:278},s.start,s.end).distance>=24),'wall spans the stream')
})


test('walls grow through five distinct silhouettes on the same land trace',()=>{
  assert.deepEqual(WALL_GROWTH.map(stage=>stage.level),[1,5,10,15,20])
  let previous:ReturnType<typeof wallGrowthTowers>=[]
  for(const [i,stage] of WALL_GROWTH.entries()){
    const end=WALL_GROWTH[i+1]?.level??41
    for(let level=stage.level;level<end;level++)assert.equal(wallGrowth(level),stage)
    const towers=wallGrowthTowers(stage)
    assert.equal(new Set(towers).size,stage.towerCount)
    assert.ok(towers.length>previous.length)
    assert.ok(previous.every(point=>towers.includes(point)))
    assert.ok(towers.every(point=>CITY_WALL_PLAN.towers.includes(point)))
    previous=towers
  }
  assert.equal(previous.length,CITY_WALL_PLAN.towers.length)
})


test('both seaward curtain returns end on painted bedrock, clear of open water', async()=>{
  const {spans,towers,waterfront}=CITY_WALL_PLAN
  for(const [side,point,tileId] of [
    ['west',waterfront.end,'2-0'],
    ['east',waterfront.start,'2-2'],
  ] as const){
    const tile=terrain.find(t=>t.id===tileId)!
    const {data,info}=await sharp('public'+tile.file).removeAlpha().raw().toBuffer({resolveWithObject:true})
    function color(x:number,y:number){
      const px=Math.round((x-tile.left)*info.width/tile.width)
      const py=Math.round((y-tile.top)*info.height/tile.height)
      assert.ok(px>=0&&px<info.width&&py>=0&&py<info.height)
      const i=(py*info.width+px)*info.channels
      return [data[i],data[i+1],data[i+2]]
    }
    const water=(x:number,y:number)=>{const [r,g,b]=color(x,y);return b>r+24&&b>g+12}
    const span=side==='west'?spans[0]:spans.at(-1)!
    assert.deepEqual(side==='west'?span.start:span.end,point)
    for(const stage of WALL_GROWTH)assert.ok(wallGrowthTowers(stage).some(p=>distance(p,point)<1),side)
    assert.ok(towers.some(p=>distance(p,point)<1))
    let rock=0, samples=0
    for(let dy=0;dy<=16;dy+=4)for(let dx=-12;dx<=12;dx+=4){
      const [r,g,b]=color(point.x+dx,point.y+dy)
      if(r>=132&&g>=108&&b>=72&&r>b+12&&g-b<55)rock++
      assert.ok(!water(point.x+dx,point.y+dy),side+' footprint intersects water')
      samples++
    }
    assert.ok(rock/samples>=.60,`${side} tower foot is not on the rocky shelf: ${rock}/${samples}`)
    assert.ok(Array.from({length:56},(_,i)=>20+i*4).some(dy=>water(point.x,point.y+dy)),side+' tower no longer borders the coast')
  }
})

test('each gap is a named crossing with an arch or two permanent end towers',()=>{
 const {spans,gates}=CITY_WALL_PLAN
 const towers=wallGrowthTowers(wallGrowth(1))
 const gaps=spans.flatMap((span,i)=>{
   const next=spans[i+1]
   return next&&distance(span.end,next.start)>1?[[span.end,next.start]]:[]
 })
 assert.equal(gaps.length,gates.length)
 for(const [a,b] of gaps){
   const gate=gates.find(g=>distance(g.left,a)<1&&distance(g.right,b)<1)
   assert.ok(gate)
   if(!gate.arch)for(const end of [a,b])assert.ok(towers.some(t=>distance(t,end)<1))
 }
})
