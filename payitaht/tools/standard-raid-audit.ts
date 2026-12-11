import assert from 'node:assert/strict'
import {advanceEmpire, initialEmpire} from '../lib/game/empire'
import {availableUnits, dispatchRaid} from '../lib/game/expeditions'
import {rates} from '../lib/game/engine'
const start = Date.UTC(2026,11,11,8), H = 3600e3
for(const hours of [1,8,24]) for(const developed of [false,true]) {
 let e=initialEmpire(start,'standard-1x')
 const g=e.cities[0].game
 g.buildings.divan=developed?7:3;g.buildings.kisla=developed?5:1;g.buildings.ambar=6
 g.army.mizrakci=developed?75:25;g.army.yeniceri=developed?45:0
 g.workers.kereste=15;g.forest.workers=15
 const results:{wood:number;gold:number}[]=[]
 let blocked=0
 for(let off=0;off<7*24;off+=hours) {
  const at=start+off*H
  e=advanceEmpire(e,at)
  const units=availableUnits(e,'city-1')
  if(units.mizrakci+units.yeniceri<10){blocked++;continue}
  const s=dispatchRaid(e,'sahil-koy',{mizrakci:units.mizrakci,yeniceri:units.yeniceri},at)
  if(s.error){blocked++;continue}
  e=advanceEmpire(s.empire,at+0.9*H)
  const report=e.reports?.find(r=>r.time>=at&&r.lines.some(l=>l.startsWith('Ganimet (taşıma ')))
  const found=report?.lines.join('\n').match(/Ganimet.*: (\d+) akçe, (\d+) kereste/)
  if(found) results.push({gold:Number(found[1]),wood:Number(found[2])})
 }
 assert.ok(results.length>0)
 const wood=results.slice(1).reduce((n,x)=>n+x.wood,0),gold=results.slice(1).reduce((n,x)=>n+x.gold,0)
 console.log(JSON.stringify({hours,developed,one:results[0],wins:results.length,blocked,repeatWood:wood,repeatGold:gold,forestryPerHour:60*rates(g).wood,stock:e.cities[0].game.resources.wood}))
}
