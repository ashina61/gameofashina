import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import tiles from './terrain-tiles.json'
import { PARCEL_PLOTS, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingVisualContainsPoint, parcelContainsPoint } from './parcel-city'

test('pirate castle foundations touch the shipped rocky island, not water', async () => {
  const island = PARCEL_PLOTS.find(plot => plot.slot.slotId === 'islet_01')!
  assert.equal(island.index, 28)
  const terrain = tiles.find(tile => tile.id === '2-2')!
  const { data, info } = await sharp('public' + terrain.file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const size of ['full', 'sm'] as const) for (const flip of [false, true]) {
    const m = await sharp('public' + cityBuildingImage('korsan_kalesi', 1, undefined, size)).metadata()
    const f = cityBuildingArtFrame('korsan_kalesi', island, m.width, m.height, cityArtOutline('korsan_kalesi', 1, size)!, flip)
    assert.ok(f.polygon.every(q=>cityBuildingVisualContainsPoint('korsan_kalesi',island,q,2)))
    assert.ok(f.polygon.some(q=>!parcelContainsPoint(island,q)), 'roof should use the rock-specific visual envelope')
    const width=Math.max(...f.polygon.map(q=>q.x))-Math.min(...f.polygon.map(q=>q.x))
    assert.ok(width>=205, `castle should visibly fill the islet: ${width}`)
    for (const poly of [f.groundPolygon,f.polygon]) for (const [i,a] of poly.entries()) {
      const b=poly[(i+1)%poly.length],steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2)
      for(let j=0;j<=steps;j++){
        const t=j/Math.max(steps,1),worldX=a.x+(b.x-a.x)*t,worldY=a.y+(b.y-a.y)*t
        const px=Math.round((worldX-terrain.left)*info.width/terrain.width)
        const py=Math.round((worldY-terrain.top)*info.height/terrain.height)
        const [r,g,blue]=data.subarray((py*info.width+px)*3,(py*info.width+px)*3+3)
        assert.ok(blue<Math.max(r,g)+8,`Castle projects into water: ${size}, ${flip}, ${worldX},${worldY}`)
      }
    }
  }
})
