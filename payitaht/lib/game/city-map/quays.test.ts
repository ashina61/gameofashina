import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { quayLayout } from './quays'
import { PARCEL_PLOTS, coastContactTarget, cityArtOutline, cityBuildingImage, cityBuildingArtFrame, harbourSailingRoute } from './parcel-city'
import tiles from './terrain-tiles.json'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'

test('idle hulls stay in water beside their own pier on every shoreline, stage and orientation',async()=>{
  const coast=await Promise.all(tiles.filter(t=>t.id.startsWith('2-')).map(async t=>({
    ...t,...await sharp('public'+t.file).removeAlpha().raw().toBuffer({resolveWithObject:true})
  })))
  for(const id of ['liman','tersane'] as const){
    const vessel=id==='liman'?'a':'b',width=id==='liman'?94:100
    const ship=await sharp('public/images/game/ships/ship-'+vessel+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const hull=[]
    for(let y=Math.ceil(ship.info.height*.6);y<ship.info.height;y+=10)for(let x=0;x<ship.info.width;x+=10){
      if(ship.data[(y*ship.info.width+x)*4+3]>220)hull.push({x:(x-ship.info.width/2)*width/ship.info.width,y:(y-ship.info.height/2)*width/ship.info.width})
    }
    assert.ok(hull.length>50)
    for(const level of BUILDING_VISUAL_MILESTONES)for(const facing of ['straight','left','right'] as const)for(const size of ['sm','full'] as const){
      const name=facing==='straight'?id+'-duz':id
      const m=await sharp('public'+cityBuildingImage(id,level,facing,size)).metadata()
      for(const p of PARCEL_PLOTS.slice(25,28)){
        const f=cityBuildingArtFrame(name,p,m.width,m.height,cityArtOutline(name,level,size)!,facing==='right',level)
        const {berth,side,anchor}=quayLayout(p,f.polygon)!
        assert.deepEqual(anchor,coastContactTarget(p))
        const channel=harbourSailingRoute(p,f.polygon)!
        assert.ok(Math.abs(channel.start.x-berth.x)>50)
        for(const point of hull)for(const bob of [-1.5,1.5]){
          const x=berth.x+point.x*side,y=berth.y+point.y+bob
          const t=coast.find(t=>x>=t.left&&x<t.left+t.width&&y>=t.top&&y<t.top+t.height)!
          const i=(Math.floor((y-t.top)*t.info.height/t.height)*t.info.width+Math.floor((x-t.left)*t.info.width/t.width))*3
          const [r,g,b]=t.data.subarray(i,i+3)
          assert.ok((b>r+15&&b>=g-3)||(r>210&&g>225&&b>235),id+' '+level+' '+p.index+' hull on rock at '+x+','+y)
        }
      }
    }
  }
})
