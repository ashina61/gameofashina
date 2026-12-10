import { capacity, execute, freePlotsFor, luxuryCost, tradeCapacity, type BuildingId, type Game } from '../lib/game/engine'
import { advanceEmpire, foundColony, initialEmpire, shipResources, type Empire, type IslandId } from '../lib/game/empire'
import { idleMerchants, shipCargo } from '../lib/game/expeditions'
import { botTurn, dayReached, loginTimes } from '../lib/game/pace'
import { materialForecast } from '../lib/game/material-forecast'
// Reproducible mid-game test fixture, not live player measurements.
const DAY = 86_400_000
function seed(island: IslandId) {
  const e=initialEmpire(0), home=e.cities[0].game
  function set(g: Game, id: BuildingId, level: number) {
    if (g.placement[id] === null) g.placement[id] = freePlotsFor(g,id)[0] ?? null
    g.buildings[id] = level
  }
  set(home,'divan',14); set(home,'saray',2); set(home,'liman',3); set(home,'carsi',5); set(home,'ambar',10); set(home,'konut',8)
  home.army.nakliye=4; home.resources={gold:18000,wood:18000,knowledge:700}
  home.research.push('pusula', 'genisleme')
  const result=foundColony(e,island,0)
  if(result.error) throw new Error(result.error)
  const colony=result.empire.cities[1].game
  set(colony,'divan',14); set(colony,'valilik',2); set(colony,'carsi',5); set(colony,'ambar',10); set(colony,'konut',8)
  colony.resources={gold:18000,wood:18000,knowledge:700}
  colony.luxury.mermer=0
  return result.empire
}
function aid(e: Empire, now: number) {
  const from=e.cities[0], to=e.cities[1], quote=materialForecast(to.game,'divan','mermer')
  const reserve=luxuryCost(from.game,'divan').mermer??0
  const amount=Math.floor(Math.min(quote.missing,(capacity(to.game)-to.game.luxury.mermer), from.game.luxury.mermer-reserve,
    idleMerchants(e)*shipCargo(from.game),tradeCapacity(from.game)))
  if(!quote.fits || amount<1) return { e, sent:0 }
  e.activeCityId=from.id
  const res=shipResources(e,to.id,'mermer',amount,now)
  return res.error ? {e, sent:0} : {e:res.empire,sent:amount}
}
for (const island of ['zeytin','hisarada'] as const) for (const p of ['gunde1','gunde3'] as const) {
  for (const strategy of ['normal','kismi','nakliye'] as const) {
    let e=seed(island), sent=0, sends=0
    const c:number[]=[], h:number[]=[]
    for(let day=0;day<30;day++){
      for (const at of loginTimes(p,day)) {
        e=advanceEmpire(e,at)
        if(strategy!=='normal'){
          if(strategy==='nakliye') { const a=aid(e,at);e=a.e;sent+=a.sent;sends+=Number(a.sent>0) }
          const to=e.cities[1], f=materialForecast(to.game,'divan','mermer')
          if(f.fits && f.affordable>0) {
            const order=execute(to.game,{type:'trade',id:'mermer',side:'buy',amount:f.affordable,reserveDivan:true},at)
            if(!order.error)to.game=order.game
          }
        }
        for(const city of e.cities) city.game=botTurn(city.game,at)
      }
      // A report snapshot never gets written back as a new session.
      const observed=advanceEmpire(e,(day+1)*DAY)
      c.push(observed.cities[1].game.buildings.divan); h.push(observed.cities[0].game.buildings.divan)
    }
    console.log(JSON.stringify({island,p,strategy,home20:dayReached(h,20),colony20:dayReached(c,20),home30:h.at(-1),colony30:c.at(-1),sent,sends}))
  }
}
