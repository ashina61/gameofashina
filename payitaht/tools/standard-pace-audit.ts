import { ISLANDS, advanceEmpire, foundColony, initialEmpire, buyMerchantShip, nextColonyCost, colonyBlockers, syncShared } from '../lib/game/empire'
import { setPace } from '../lib/game/ai'
import { idleMerchants } from '../lib/game/expeditions'
import { buildReason, execute, freePlotsFor, workerCapacity, rates, capacity, OBJECTIVES, objectiveDone, researchReason, type BuildingId, type WorkerId, type ResearchId } from '../lib/game/engine'
import type { ProgressionPace } from '../lib/game/core/standard-pace'
import { loginTimes, type Profile } from '../lib/game/pace'
const DAY = 86_400_000
const start = Date.UTC(2026, 11, 10)
const profiles: Profile[] = ['aktif','gunde3','gunde1']
const launch: ResearchId[] = ['tools','pusula','genisleme','storage','ormancilik','tascilik','alimler','ticaret','geometri','architecture']
function audit(profile: Profile, pace?: ProgressionPace, startAt = start, strategy: 'city-first' | 'reserve' = 'city-first') {
  let empire = setPace(initialEmpire(startAt, pace), 'normal', startAt).empire
  const reached: Record<string, number> = {}
  const actualLandingDays: Record<string, number> = {}
  const snapshots = new Map<number, unknown>()
  const targetIslands = ISLANDS.filter(i => i.id !== empire.cities[0].islandId)
  let failed = 0
  const third = { logins: 0, gold: 0, wood: 0, palace: 0, fleet: 0, siege: 0, rejected: 0, storage: 0, neither: 0 }
  const thirdDaily: Record<number, unknown> = {}
  for (let day = 0; day < 30; day++) {
    for (const offset of loginTimes(profile, day)) {
      const at = startAt + offset
      const citiesBeforeArrival = empire.cities.length
      const incoming = empire.colonyVoyage
      empire = advanceEmpire(empire, at)
      if (empire.cities.length > citiesBeforeArrival) {
        reached['colony-'+(empire.cities.length-1)] ??= day + 1
        if (incoming) actualLandingDays['colony-'+(empire.cities.length-1)] = (incoming.eta - startAt) / DAY + 1
      }
      const home = empire.cities[0]
      const homeId = home.id
      const target = targetIslands[empire.cities.length - 1]
      if (empire.cities.length === 3 && !empire.colonyVoyage) {
        const cost = nextColonyCost(empire), g = home.game
        const gold = Math.max(0, Math.ceil(cost.gold - g.resources.gold)), wood = Math.max(0, Math.ceil(cost.wood - g.resources.wood))
        const palace = g.buildings.saray < 3, fleet = idleMerchants(empire) < 3
        const siege = (empire.sieges ?? []).some(s => s.cityId === homeId)
        third.logins++
        third.gold += Number(gold > 0); third.wood += Number(wood > 0)
        third.palace += Number(palace); third.fleet += Number(fleet); third.siege += Number(siege)
        third.storage += Number(capacity(g) < cost.wood || capacity(g) < cost.gold)
        third.neither += Number(!gold && !wood && !palace && !fleet)
        thirdDaily[day + 1] ??= { gold, wood, palace, fleet, siege, warehouse: g.buildings.ambar, goldRate: +((rates(g).gold)*60).toFixed(1) }
      }
      for (const tier of [5, 10, 15, 20, 32]) if (home.game.buildings.divan >= tier) reached['divan-'+tier] ??= day+1
      if (home.game.research.includes('genisleme')) reached.expansion ??= day + 1
      if (target && !colonyBlockers(empire).length) {
        const before = empire.cities.length
        const result = foundColony(empire, target.id, at)
        empire = result.empire
        if (result.error) {
          if (empire.cities.length === 3) third.rejected++
          failed++
        }
        else if (empire.cities.length > before) {
          reached['colony-'+(empire.cities.length-1)] ??= day + 1
          empire.activeCityId = homeId
        }
      }
      if (!empire.colonyVoyage && empire.cities[0].game.buildings.liman > 0 && idleMerchants(empire) < 3) {
        const r = buyMerchantShip(empire, at)
        if (!r.error) empire = r.empire
      }
      const cap = empire.cities[0]
      const run = (cmd: Parameters<typeof execute>[1]) => {
        const r = execute(cap.game, cmd, at)
        if (r.error) return false
        cap.game = r.game
        return true
      }
      if (process.argv.includes('--claim-city-goals')) {
        for (const objective of OBJECTIVES) if (!cap.game.claimed.includes(objective.id) && objectiveDone(cap.game, objective.id)) run({type:'claim',id:objective.id})
      }
      // Same active actions in both modes; reserve townspeople for tax income.
      const staffing = { kereste: 35, medrese: cap.game.research.includes('genisleme') ? 12 : 20, carsi: 0 }
      for (const id of ['kereste','medrese','carsi'] as WorkerId[]) run({type:'workers',id,value:Math.min(staffing[id],workerCapacity(cap.game,id))})
      run({type:'miners',value:pace ? 25 : 12})
      run({type:'foresters',value:pace ? 20 : 8})
      if (pace) {
        // Keep enough taxable population to pay current upkeep and build a reserve.
        const floor = (strategy === 'reserve' && empire.cities.length === 3 ? 90 : 45) / 60
        for (let i=0; i<100 && rates(cap.game).gold < floor; i++) {
          if (cap.game.workers.medrese > 5) run({type:'workers',id:'medrese',value:cap.game.workers.medrese-1})
          else if (cap.game.mine.miners > 5) run({type:'miners',value:cap.game.mine.miners-1})
          else if (cap.game.forest.workers > 5) run({type:'foresters',value:cap.game.forest.workers-1})
          else break
        }
      }
      const researchOrder = pace && !cap.game.research.includes('genisleme')
        ? launch.slice(0,3).filter(id => !cap.game.research.includes(id)).slice(0,1) : launch
      for (const id of researchOrder) if (!researchReason(cap.game,id) && run({type:'research',id})) break
      const goals: Array<[BuildingId, number]> = cap.game.buildings.divan < 3
        ? [['medrese',2],['divan',3],['kereste',2]]
        : [['medrese',3],['liman',1],['saray',Math.min(3,empire.cities.length)],['kereste',4],['ambar',6],['divan',32],['konut',6],['carsi',3],['depo',3]]
      for (let i=0;i<3 && cap.game.queue.length<3;i++) {
        const needsSaving = cap.game.research.includes('genisleme') && cap.game.buildings.saray >= empire.cities.length &&
          cap.game.buildings.liman > 0 && idleMerchants(empire) >= 3 && cap.game.resources.wood < nextColonyCost(empire).wood
        const order = goals.find(([id, level]) => !needsSaving && cap.game.buildings[id] < level && !buildReason(cap.game,id))
        if (!order) break
        const id = order[0]
        const plot = cap.game.buildings[id] ? undefined : freePlotsFor(cap.game,id)[0]
        if (!run({type:'build',id,plot})) break
      }
      syncShared(empire,at)
    }
    if ([0,2,6,13,29].includes(day)) {
      const s = advanceEmpire(empire, startAt + (day+1)*DAY)
      const g = s.cities[0].game
      snapshots.set(day+1,{divan:g.buildings.divan,research:g.research.length,cities:s.cities.length,wood:Math.floor(g.resources.wood),marble:Math.floor(g.luxury.mermer),gold:Math.floor(g.resources.gold)})
    }
  }
  return { profile, strategy, start: new Date(startAt).toISOString().slice(0,10), third, thirdDaily, actualLandingDays, pace: pace ?? 'accelerated', reached, snapshots:Object.fromEntries(snapshots), failed, next: colonyBlockers(empire) }
}
if (process.argv.includes('--colony-diagnostics')) {
  for (const day of [1, 5, 10, 15, 20]) for (const profile of profiles) {
    for (const strategy of ['city-first', 'reserve'] as const) console.log(JSON.stringify(audit(profile, 'standard-1x', Date.UTC(2026,11,day), strategy)))
  }
} else for (const profile of profiles) for (const pace of [undefined,'standard-1x'] as const) console.log(JSON.stringify(audit(profile,pace)))
