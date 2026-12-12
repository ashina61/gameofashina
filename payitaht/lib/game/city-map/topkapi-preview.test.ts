import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { PARCEL_PLOTS } from './parcel-city'
import { TOPKAPI_GATES, TOPKAPI_PLOTS, TOPKAPI_WORLD, topkapiBuildingArt, topkapiRoad } from './topkapi-preview'

test('Topkapı preview preserves all saved IDs and location classes',()=>{
 assert.equal(TOPKAPI_PLOTS.length,29)
 assert.deepEqual(TOPKAPI_PLOTS.map(p=>[p.index,p.slot]),PARCEL_PLOTS.map(p=>[p.index,p.slot]))
 assert.equal(new Set(TOPKAPI_PLOTS.map(p=>p.center.x+':'+p.center.y)).size,29)
 assert.equal(TOPKAPI_GATES.length,3)
 for(const p of TOPKAPI_PLOTS)assert.ok(p.polygon.every(q=>q.x>=0&&q.x<=TOPKAPI_WORLD.w&&q.y>=0&&q.y<=TOPKAPI_WORLD.h))
})
test('all 24 land plots have a distinct lane contact and common dimensions',()=>{
 const land=TOPKAPI_PLOTS.slice(1,25)
 assert.equal(new Set(land.map(p=>p.width+':'+p.height)).size,1)
 assert.equal(new Set(land.map(p=>JSON.stringify(topkapiRoad(p.index)?.at(-1)))).size,24)
 for(const p of land){
  const route=topkapiRoad(p.index)
  assert.ok(route?.length===3)
  const [start,,end]=route!
  assert.ok(Math.hypot(start.x-end.x,start.y-end.y)>0)
 }
 assert.equal(topkapiRoad(0),null)
 assert.equal(topkapiRoad(25),null)
 assert.equal(topkapiRoad(28),null)
})

test('Ottoman assets change only the first appearance of the three selected buildings',()=>{
 for(const id of ['cami','medrese','kisla']){
  assert.equal(topkapiBuildingArt(id,0),null)
  for(let level=1;level<5;level++)assert.equal(topkapiBuildingArt(id,level)?.key,`topkapi-bina-${id}-1`)
  for(const level of [5,10,15,20])assert.equal(topkapiBuildingArt(id,level),null)
 }
 assert.equal(topkapiBuildingArt('hamam',1),null)
})
