import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { plotFits } from '../core/rules'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import tiles from './terrain-tiles.json'
import { PARCEL_PLOTS, cityArtOutline, cityBuildingArtFrame, cityBuildingImage, cityBuildingTextureKey, cityBuildingVisualContainsPoint, parcelContainsPoint } from './parcel-city'

test('all five pirate castle silhouettes and foundations touch the shipped rocky island, not water', async () => {
  const island = PARCEL_PLOTS.find(plot => plot.slot.slotId === 'islet_01')!
  assert.equal(island.index, 28)
  assert.deepEqual(PARCEL_PLOTS.filter(p=>plotFits(p.index,'korsan_kalesi')).map(p=>p.index),[28])
  const terrain = tiles.find(tile => tile.id === '2-2')!
  const { data, info } = await sharp('public' + terrain.file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const size of ['full','sm'] as const) {
    const widths=[0,0], hashes=new Set<string>(), paths=new Set<string>()
    for (const level of BUILDING_VISUAL_MILESTONES) {
      const file=cityBuildingImage('korsan_kalesi',level,undefined,size)
      const bytes=readFileSync('public'+file)
      hashes.add(createHash('sha256').update(bytes).digest('hex'));paths.add(file)
      assert.ok(bytes.length < (size==='sm'?60:192)*1024,file)
      assert.equal(cityBuildingTextureKey('korsan_kalesi',level),`korsan_kalesi-growth-${level}`)
      const {data:rgba,info:sprite}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
      for (const flip of [false,true]) {
        const f=cityBuildingArtFrame('korsan_kalesi',island,sprite.width,sprite.height,cityArtOutline('korsan_kalesi',level,size)!,flip,level)
        const key=`${level}/${size}/${flip}`
        assert.ok(f.polygon.every(q=>cityBuildingVisualContainsPoint('korsan_kalesi',island,q,2)),key)
        assert.ok(f.polygon.some(q=>!parcelContainsPoint(island,q)), 'roof should use the rock-specific visual envelope')
        const width=Math.max(...f.polygon.map(q=>q.x))-Math.min(...f.polygon.map(q=>q.x))
        assert.ok(width>=205, `castle should visibly fill the islet: ${key}: ${width}`)
        assert.ok(width+2>=widths[+flip],`castle shrinks on upgrade: ${key}: ${widths[+flip]}→${width}`)
        widths[+flip]=width
        const rock=(worldX:number,worldY:number)=>{
          const px=Math.round((worldX-terrain.left)*info.width/terrain.width)
          const py=Math.round((worldY-terrain.top)*info.height/terrain.height)
          const [r,g,blue]=data.subarray((py*info.width+px)*3,(py*info.width+px)*3+3)
          assert.ok(blue<Math.max(r,g)+8,`Castle projects into water: ${key}, ${worldX},${worldY}`)
        }
        for (let y=0;y<sprite.height;y++){
          let left=sprite.width, right=-1
          for(let x=0;x<sprite.width;x++)if(rgba[(y*sprite.width+x)*4+3]>=8){left=Math.min(left,x);right=x}
          if(right<0)continue
          for(const x of [left,right])rock(f.left+(flip?1-x/sprite.width:x/sprite.width)*f.width,f.top+y/sprite.height*f.height)
        }
        for (const poly of [f.groundPolygon,f.polygon]) for (const [i,a] of poly.entries()) {
          const b=poly[(i+1)%poly.length],steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/2)
          for(let j=0;j<=steps;j++){
            const t=j/Math.max(steps,1)
            rock(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)
          }
        }
      }
    }
    assert.equal(paths.size,5,size)
    assert.equal(hashes.size,5,size)
  }
})
