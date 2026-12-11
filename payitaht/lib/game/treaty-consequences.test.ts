import assert from 'node:assert/strict'
import test from 'node:test'
import { acceptProposal, aiHour, type Proposal } from './ai'
import { initialEmpire, parseEmpire, type Empire } from './empire'
import { freePlotsFor } from './engine'
import { cancelTreaty, marketOffers, proposeTreaty, recall, RIVALS, rivalState, treatyHoldHours, TREATY_HOLD_HOURS, world } from './rivals'

const now=Date.UTC(2026,11,11,8), hour=3600_000, id='r-lale'
const holdEnd=now+TREATY_HOLD_HOURS*hour
function ready(standard=true){
 const e=initialEmpire(now,standard?'standard-1x':undefined),g=e.cities[0].game
 g.buildings.divan=5;g.buildings.elcilik=1;g.placement.elcilik=freePlotsFor(g,'elcilik')[0]
 g.resources.gold=4200
 rivalState(e,id).relation=60;rivalState(e,id).treaties=['ticaret']
 return e
}
function incoming(e: Empire, id0='signed-stale', at=now){
 const p:Proposal={id:id0,rivalId:id,time:at,until:at+8*hour,kind:'anlasma',treaty:'ticaret',text:'Ticaret'}
 world(e).proposals=[p]
 return p
}

test('breaking an agreement blocks only that rival and agreement for 72h, without charging a retry', () => {
 const e=ready(), original=e.cities[0].game.resources.gold
 incoming(e)
 const result=cancelTreaty(e,id,'ticaret',now)
 assert.equal(result.error,undefined)
 const b=result.empire, s=rivalState(b,id)
 assert.deepEqual(s.treaties,[])
 assert.equal(s.relation,50)
 assert.equal(s.treatyHold?.ticaret,holdEnd)
 assert.equal(recall(b,id,'kin',now+24*hour),'Dün imzaladığımız anlaşmayı bozdunuz.')
 assert.equal(recall(b,id,'kin',now+14*24*hour),'')
 assert.equal(b.world!.proposals?.length??0,0)
 assert.equal(b.cities[0].game.resources.gold,original)
 const beforeMarket=marketOffers(e,now).filter(x=>x.rivalId===id)
 const afterMarket=marketOffers(b,now).filter(x=>x.rivalId===id)
 assert.equal(beforeMarket.length,3)
 assert.equal(afterMarket.length,2)
 for(const x of afterMarket) {
  const signed=beforeMarket.find(y=>y.id===x.id)!
  assert.ok(x.side==='sell'?x.price>=signed.price:x.price<=signed.price)
 }

 const saved=parseEmpire(JSON.stringify(b))
 assert.deepEqual(rivalState(saved,id).treatyHold,s.treatyHold)
 assert.equal(treatyHoldHours(saved,id,'ticaret',now),72)
 assert.equal(treatyHoldHours(saved,id,'baris',now),0)
 assert.equal(treatyHoldHours(saved,'r-sakiz','ticaret',now),0)
 assert.equal(treatyHoldHours(saved,id,'ticaret',holdEnd-1),1)
 const retry=proposeTreaty(saved,id,'ticaret',now)
 assert.match(retry.error!,/72 sa bekle/)
 assert.equal(retry.empire.cities[0].game.resources.gold,original)
 assert.deepEqual(rivalState(retry.empire,id).treaties,[])
 assert.equal(rivalState(retry.empire,id).relation,50)
 assert.equal(proposeTreaty(saved,id,'ticaret',holdEnd).error,undefined)
 assert.ok(proposeTreaty(saved,id,'baris',now).empire.world!.rivals[id].treaties.includes('baris'))
 assert.equal(e.world!.rivals[id].treaties.includes('ticaret'),true)
})

test('the same 1× lock applies to a stale letter and an offer picked by the actual hourly AI', () => {
 const e=cancelTreaty(ready(),id,'ticaret',now).empire
 const p=incoming(e)
 assert.match(acceptProposal(e,p.id,now).error!,/72 sa bekle/)
 assert.equal(rivalState(e,id).relation,50)
 const trace=(blocked:boolean)=>{
  const w=structuredClone(e)
  const state=world(w), seen=new Set<string>()
  delete state.proposals
  if(!blocked) delete rivalState(w,id).treatyHold
  for(const r of RIVALS) rivalState(w,r.id).relation=r.id===id?65:-45
  for(let i=1;i<=71;i++){
   const at=now+i*hour
   aiHour(w,at,Math.floor(at/hour))
   for(const p of world(w).proposals??[]) if(p.rivalId===id&&p.treaty)seen.add(p.treaty)
  }
  return seen
 }
 assert.ok(trace(false).has('ticaret'))
 assert.equal(trace(true).has('ticaret'),false)
 assert.ok(trace(true).has('baris'))
})

test('legacy is unchanged and malformed optional treaty clocks are rejected', () => {
 const legacy=cancelTreaty(ready(false),id,'ticaret',now).empire
 assert.equal(rivalState(legacy,id).treatyHold,undefined)
 assert.equal(rivalState(legacy,id).memo,undefined)
 assert.equal(proposeTreaty(legacy,id,'ticaret',now).error,undefined)
 const e=ready()
 const bad=rivalState(e,id) as unknown as {treatyHold:unknown}
 for(const malformed of [[],{unknown:holdEnd},{ticaret:-1},{ticaret:'tomorrow'}]){
  bad.treatyHold=malformed
  assert.throws(()=>parseEmpire(JSON.stringify(e)),/Dünya kaydı okunamadı/)
 }
})
