import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceEmpire, initialEmpire, type Empire } from './empire'
import { BATTLE_WINDOW_MS, replayBattle, troopList } from './battle'
import { dispatchRaid } from './missions/dispatch'
import { targetInfo, type Report } from './missions/world'
import { FORECAST_INTEL_MAX_AGE, raidForecast } from './raid-forecast'

const now=Date.UTC(2026,11,11)
function ready() {
  const e=initialEmpire(now), g=e.cities[0].game
  g.buildings.divan=5;g.buildings.liman=1;g.army.mizrakci=70;g.army.nakliye=5;g.army.kadirga=30
  return e
}
function reveal(e: Empire, id: string) {
  const n=targetInfo(e,id,now)!
  const base: Omit<Report,'id'|'intel'|'lines'>={cityId:e.cities[0].id,npcId:id,time:now-60000,kind:'spy',success:true,title:'Test istihbaratı'}
  e.reports=[
    {...base,id:'g',intel:'garnizon',lines:[`Seviye ${n.level} ${n.kindName}.`,`Garnizon: ${troopList(n.garrison)}.`]},
    {...base,id:'s',intel:'sur',lines:[`Seviye ${n.level} ${n.kindName}.`,`Sur canı ${n.wallHp}.`,'Toplam savunma 260.']},
    {...base,id:'f',intel:'donanma',lines:[`Seviye ${n.level} ${n.kindName}.`,`Donanma: ${troopList(n.fleet)}.`]},
  ]
}
test('forecast uses only fresh reports belonging to this city, never the hidden target', () => {
  const e=ready(), id='sahil-koy', units={mizrakci:25}
  assert.equal(raidForecast(e,id,{},now).state,'pick')
  assert.deepEqual(raidForecast(e,id,units,now),{state:'intel',missing:['Garnizon','Sur'],outdated:false})
  reveal(e,id)
  e.reports![0].cityId='other-city'
  e.reports![1].time=now-FORECAST_INTEL_MAX_AGE-1
  assert.deepEqual(raidForecast(e,id,units,now),{state:'intel',missing:['Garnizon','Sur'],outdated:true})
  reveal(e,id)
  e.reports![0].lines[1]='Garnizon: 10 Bilinmeyen birlik.'
  e.reports![1].lines[0]='Seviye 100 kale.'
  assert.deepEqual(raidForecast(e,id,units,now),{state:'intel',missing:['Garnizon','Sur'],outdated:true})
  assert.equal(raidForecast(e,id,{mizrakci:500},now).state,'blocked')
})

test('unchanged disclosed land battle forecasts the same losses as an actual mission with no preview mutation', () => {
  const e=ready(), id='sahil-koy', units={mizrakci:25}
  reveal(e,id)
  const pristine=structuredClone(e)
  const quote=raidForecast(e,id,units,now)
  assert.equal(quote.state,'estimate')
  assert.deepEqual(e,pristine)
  if(quote.state!=='estimate')throw Error()
  assert.equal(quote.sea,null)
  assert.equal(quote.defense,260)
  const sent=dispatchRaid(e,id,units,now)
  assert.equal(sent.error,undefined)
  const arrival=sent.empire.missions![0].arriveAt
  const done=advanceEmpire(sent.empire,arrival+BATTLE_WINDOW_MS)
  const report=done.reports!.find(r=>r.kind==='raid')!
  const b=report.battles![0], actual=replayBattle(b.a,b.d,b.joins,b.retreat)
  assert.deepEqual(quote.ground,{win:actual.winner==='attacker',lost:Object.values(actual.attackerLost).reduce((a,b)=>a+b,0)})
})

test('an overseas forecast requires navy intelligence and stops before an impossible landing', () => {
  const e=ready(), id='zeytin-korsan'
  reveal(e,id)
  const fleet=e.reports!.pop()!
  assert.deepEqual(raidForecast(e,id,{mizrakci:25},now),{state:'intel',missing:['Donanma'],outdated:true})
  e.reports!.push(fleet)
  const quote=raidForecast(e,id,{mizrakci:25},now)
  assert.equal(quote.state,'estimate')
  if(quote.state!=='estimate')throw Error()
  assert.equal(quote.noEscort,true)
  assert.deepEqual(quote.sea,{win:false,lost:0})
  assert.equal(quote.ground,null)
  const escorted=raidForecast(e,id,{mizrakci:25,kadirga:30},now)
  assert.equal(escorted.state,'estimate')
  if(escorted.state!=='estimate')throw Error()
  assert.equal(escorted.noEscort,false)
  assert.ok(escorted.sea)
})
