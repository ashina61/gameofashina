import assert from 'node:assert/strict'
import test from 'node:test'
import { aiHour, type Proposal } from './ai'
import { initialEmpire, parseEmpire } from './empire'
import { freePlotsFor } from './engine'
import { rivalById, RIVALS, rivalState, world } from './rivals'

const start=Date.UTC(2026,11,1)
const HOUR=3600_000
function trace(standard: boolean, museum: boolean, seeds=3) {
  const output:Proposal[]=[]
  for(let seed=0;seed<seeds;seed++){
    const e=initialEmpire(start+seed*24*HOUR,standard?'standard-1x':undefined), g=e.cities[0].game
    g.buildings.divan=8
    if(museum){g.buildings.muze=3;g.placement.muze=freePlotsFor(g,'muze')[0];g.research.push('kultur')}
    g.resources.wood=2200;g.luxury.mermer=1200;g.luxury.kristal=120;g.luxury.kukurt=800
    for(const r of RIVALS)rivalState(e,r.id).relation=42
    const w=world(e), seen=new Set()
    for(let hour=1;hour<=14*24;hour++){
      const at=w.start+hour*HOUR
      aiHour(e,at,Math.floor(at/HOUR))
      const list=w.proposals??[]
      assert.equal(new Set(list.map(p=>p.rivalId)).size,list.length)
      assert.ok(list.length<=5)
      for(const p of list){
        if(seen.has(p.id))continue
        seen.add(p.id);output.push(p)
      }
    }
    assert.deepEqual(parseEmpire(JSON.stringify(e)).world!.proposals,w.proposals)
    assert.equal(g.resources.wood,2200)
    assert.equal(g.luxury.mermer,1200)
    assert.equal(w.deliveries.length,0)
  }
  return output
}
test('1× proposal decisions differ by style across the same deterministic hours, not by subtitle alone', () => {
  const data=trace(true,true)
  const offers=(style:string)=>data.filter(p=>rivalById(p.rivalId)!.style===style)
  const treaty=(style:string,t:string)=>offers(style).filter(p=>p.treaty===t).length
  assert.ok(treaty('tuccar','ticaret')>=5)
  assert.ok(treaty('denizci','ticaret')>=5)
  assert.ok(treaty('alim','kultur')>=5)
  assert.ok(treaty('savasci','baris')>=5)
  assert.ok(offers('denizci').filter(p=>p.kind==='alis' && p.want?.good==='wood').length>=5)
  assert.ok(offers('savasci').filter(p=>p.kind==='alis' && p.want?.good==='kukurt').length>=5)
  assert.ok(offers('alim').some(p=>p.kind==='anlasma' && p.text.includes('Bilgi ve sanat')))
  assert.deepEqual(data,trace(true,true))
})
test('legacy keeps its preexisting first-eligible treaty order and culture is never offered without a museum', () => {
  const legacy=trace(false,true)
  assert.ok(legacy.some(p=>p.treaty==='kultur'))
  assert.equal(legacy.filter(p=>p.treaty==='ticaret'||p.treaty==='baris').length,0)
  assert.ok(legacy.filter(p=>p.treaty==='kultur').every(p=>p.text.includes('Aramızdaki dostluk')))
  assert.equal(trace(true,false,1).filter(p=>p.treaty==='kultur').length,0)
})
