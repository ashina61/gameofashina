import assert from 'node:assert/strict'
import test from 'node:test'
import { statSync } from 'node:fs'
import { PARCEL_PLOTS, buildingRoadClear, parcelContainsPoint } from './parcel-city'
import { PLAZA_ACCENTS, PLAZA_ACCENT_ART, accentBounds, accentNear } from './plaza-accents'

test('the plaza rest garden preserves road clearance and every buildable parcel',()=>{
 for(const accent of PLAZA_ACCENTS){
  const bounds=accentBounds(accent)
  assert.ok(buildingRoadClear(bounds,24),accent.key)
  for(const p of PARCEL_PLOTS) {
   assert.ok(bounds.every(q=>!parcelContainsPoint(p,q,-17)),`${accent.key} crosses ${p.index}`)
   assert.ok(p.polygon.every(q=>!accentNear(accent,q,17)),`parcel ${p.index} crosses ${accent.key}`)
  }
  assert.ok(accent.y<1050,'plaza extras stay out of the creek and harbor')
 }
 const added=Object.values(PLAZA_ACCENT_ART).reduce((n,path)=>n+statSync('public'+path).size,0)
 assert.ok(added<=17*1024,'three compact shared textures fit the city asset budget')
})
