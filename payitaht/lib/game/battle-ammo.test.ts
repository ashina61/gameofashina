import assert from 'node:assert/strict'
import test from 'node:test'
import { battle, battleAmmoRules, battleRound, BATTLE_WINDOW_MS, replayBattle, ROUND_MS, startBattle, type BattleSide, type Troops } from './battle'
import { advanceEmpire, initialEmpire, parseEmpire } from './empire'
import { dispatchRaid } from './expeditions'
import { freePlotsFor } from "./engine"

const now=Date.UTC(2026,11,11,8)
const side=(troops:Troops, add:Partial<BattleSide>={}):BattleSide=>({troops,attackMul:1,defenseMul:1,...add})
const count=(t:Troops)=>Object.values(t).reduce((a,b)=>a+b,0)

test('the same type expends one volley in new 1× field slots and in the fleet on both sides', () => {
  const stamp=battleAmmoRules(initialEmpire(now,'standard-1x').cities[0].game)
  assert.deepEqual(stamp,{ammoRule:'per-volley'})
  const a=side({yeniceri:90,okcu:60,kocbasi:16},stamp)
  const d=side({mizrakci:180,okcu:90}, {fieldLevel:10,wall:2200})
  const fresh=startBattle(a,d), legacy=startBattle(side(a.troops),d)
  const first=battleRound(fresh)!
  battleRound(legacy)
  assert.equal(first.lineupA.range.length,2)
  assert.equal(first.lineupD.range.length,3)
  assert.equal(first.lineupA.artillery.length,3)
  assert.equal(fresh.ammoA.okcu,2)
  assert.equal(fresh.ammoD.okcu,2)
  assert.equal(fresh.ammoA.kocbasi,7)
  assert.equal(legacy.ammoA.okcu,1)
  assert.equal(legacy.ammoD.okcu,0)
  assert.equal(legacy.ammoA.kocbasi,5)
  const ship=startBattle(side({kadirga:30,ates_gemisi:20}),side({kadirga:34,ates_gemisi:20},{...stamp,fieldLevel:12,naval:true}))
  assert.equal(battleRound(ship)!.lineupA.range.length+ship.rounds[0].lineupA.artillery.length,2)
  assert.equal(ship.ammoA.ates_gemisi,2)
  assert.equal(ship.ammoD.ates_gemisi,2)
  const air=startBattle(side({yeniceri:70,lagari:30},stamp),side({mizrakci:160,hezarfen:30},{fieldLevel:12}))
  const sky=battleRound(air)!
  assert.equal(sky.lineupA.air.length,2)
  assert.equal(air.ammoA.lagari,1)
})

test('1× battle stages preserve their explicitly stamped or absent ammo rule across save and report replay', () => {
  for(const priorIsLegacy of [false,true]) {
    const e=initialEmpire(now,'standard-1x'), g=e.cities[0].game
    g.buildings.divan=5; g.buildings.konut=20; g.buildings.hamam=10; g.placement.hamam=freePlotsFor(g,"hamam")[0]; g.buildings.liman=2; g.placement.liman=freePlotsFor(g,"liman")[0]; g.army.kadirga=40; g.army.nakliye=6
    g.army.mizrakci=90; g.army.okcu=65
    const send=dispatchRaid(e,'zeytin-korsan',{kadirga:12,mizrakci:85,okcu:56},now)
    assert.equal(send.error,undefined)
    const t=send.empire.missions![0].arriveAt
    let during=advanceEmpire(send.empire,t)
    // Pre-version drafts had no stamp. Fixture changes only the existing
    // naval engagement; that stage has no ranged ships, so round one matches.
    const opening=during.missions![0].battle!
    assert.equal(opening.stage,'naval')
    assert.equal(opening.info.a.ammoRule,'per-volley')
    if (priorIsLegacy) { delete opening.info.a.ammoRule; delete opening.state.a.ammoRule }
    during=parseEmpire(JSON.stringify(during))
    assert.equal(during.missions![0].battle?.info.a.ammoRule,priorIsLegacy?undefined:'per-volley')
    let found=false
    for(let i=1;i<24;i++){
      during=advanceEmpire(during,t+i*ROUND_MS)
      const land=during.missions![0]?.battle
      if(land?.stage==='land'){
        assert.equal(land.info.a.ammoRule,priorIsLegacy?undefined:'per-volley')
        assert.equal(land.state.a.ammoRule,land.info.a.ammoRule)
        found=true;break
      }
    }
    assert.ok(found,'escort wins; switch to land stage')
    const done=advanceEmpire(during,t+BATTLE_WINDOW_MS)
    const result=done.reports!.find(r=>r.npcId==='zeytin-korsan'&&r.kind==='raid')!
    assert.equal(result.battles?.length,2)
    const old=parseEmpire(JSON.stringify(done)).reports!.find(r=>r.id===result.id)!
    assert.deepEqual(old.battles,result.battles)
    for(const fight of old.battles!){
      assert.equal(fight.a.ammoRule,priorIsLegacy?undefined:'per-volley')
      const replay=replayBattle(fight.a,fight.d,fight.joins,fight.retreat)
      assert.deepEqual(replay,replayBattle(JSON.parse(JSON.stringify(fight.a)),fight.d,fight.joins,fight.retreat))
    }
  }
})

test('early starter raid is unchanged in both ammo models and multiple roles stay useful', () => {
  const newRule={ammoRule:'per-volley'} as const
  const starter=side({mizrakci:3,yeniceri:1,sapanci:2,okcu:1})
  const first=battle(side({mizrakci:25}),starter)
  assert.deepEqual(battle(side({mizrakci:25},newRule),starter),first)
  assert.deepEqual([first.winner,count(first.attackerLost)],['attacker',2])
  const shield=side({mizrakci:100,okcu:60},{fieldLevel:10})
  const infantry=battle(side({yeniceri:90},newRule),shield)
  const flank=battle(side({yeniceri:60,sipahi:40},newRule),shield)
  assert.equal(infantry.winner,'defender')
  assert.equal(flank.winner,'attacker')
  const fort=side({mizrakci:120,okcu:36},{fieldLevel:10,wall:3300})
  assert.ok(battle(side({yeniceri:70,kocbasi:16},newRule),fort).rounds[0].wall < battle(side({yeniceri:70},newRule),fort).rounds[0].wall)
})

test('1× intelligence preview and actual engagement use the same ranged rule', async () => {
  const { raidForecast } = await import('./raid-forecast')
  const { targetInfo } = await import('./expeditions')
  const { troopList } = await import('./battle')
  const e=initialEmpire(now,'standard-1x'), g=e.cities[0].game
  g.buildings.divan=5; g.buildings.konut=12; g.army.mizrakci=85; g.army.okcu=60
  const id='sahil-kale', n=targetInfo(e,id,now)!, picked={mizrakci:85,okcu:60}
  const head={cityId:e.cities[0].id,npcId:id,time:now-120000,kind:'spy',success:true,title:'İstihbarat'} as const
  const level=`Seviye ${n.level} ${n.kindName}.`
  e.reports=[{...head,id:'g',intel:'garnizon',lines:[level,`Garnizon: ${troopList(n.garrison)}.`]},
    {...head,id:'s',intel:'sur',lines:[level,`Sur canı ${n.wallHp}.`]}]
  const preview=raidForecast(e,id,picked,now)
  assert.equal(preview.state,'estimate')
  if(preview.state!=='estimate')throw Error()
  const send=dispatchRaid(e,id,picked,now)
  assert.equal(send.error,undefined)
  const actual=advanceEmpire(send.empire,send.empire.missions![0].arriveAt+BATTLE_WINDOW_MS)
  const report=actual.reports!.find(r=>r.kind==='raid')!
  const battle=report.battles![0]
  assert.equal(battle.a.ammoRule,'per-volley')
  const result=replayBattle(battle.a,battle.d,battle.joins,battle.retreat)
  assert.deepEqual(preview.ground,{win:result.winner==='attacker',lost:count(result.attackerLost)})
})
