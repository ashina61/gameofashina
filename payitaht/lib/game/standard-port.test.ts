import test from 'node:test'
import assert from 'node:assert/strict'
import { duration, freePlotsFor, initialGame, loadingSpeed } from './engine'
import { advanceEmpire, colonyVoyageDuration, initialEmpire, nextColonyCost, parseEmpire, shipResources, shipmentDuration, shipmentTiming } from './empire'
import { atlasActivities } from './atlas-activity'
import { idleMerchants } from './expeditions'
const now = Date.UTC(2026, 11, 11, 8)
const MIN = 60_000
function fleet(standard = true) {
  const pace = standard ? 'standard-1x' : undefined
  const e = initialEmpire(now, pace), g = e.cities[0].game
  g.buildings.divan = 4
  g.buildings.liman = 1; g.placement.liman = freePlotsFor(g, 'liman')[0]
  g.resources.wood = 2500; g.army.nakliye = 4
  g.workers.kereste = 0; g.forest.workers = 0
  e.cities.push(
    { id:'city-2', islandId:'zeytin', name:'Zeytin', game:initialGame(now, pace) },
    { id:'city-3', islandId:'akcam', name:'Akçam', game:initialGame(now, pace) })
  for (const city of e.cities) { city.game.workers.kereste = 0; city.game.forest.workers = 0 }
  return e
}
test('1× port uses the reported first seven construction times and loading speeds', () => {
  const g = fleet().cities[0].game
  for (const [i, expected] of [120,1386,1821,2321,2895,3557,4318].entries()) {
    g.buildings.liman = i
    assert.equal(duration(g,'liman'),expected)
  }
  for (const [i, expected] of [30,60,93,129,169,213,261].entries()) {
    g.buildings.liman = i + 1
    assert.equal(loadingSpeed(g),expected)
  }
  g.buildings.liman = 8
  assert.ok(loadingSpeed(g)>261)
  assert.ok(duration(g,'liman')>4318)
  assert.equal(loadingSpeed(fleet(false).cities[0].game),300)
})
test('1× navigation shortens sailing, while upgraded port shortens only loading', () => {
  const e = fleet(), g = e.cities[0].game
  const base = shipmentTiming(e,'city-2',300), other = shipmentTiming(e,'city-3',300)
  assert.equal(base.loadingMs,10*MIN)
  assert.ok(base.sailingMs > 0 && base.sailingMs !== other.sailingMs)
  const colonyBase = colonyVoyageDuration(e,'zeytin')
  g.research.push('haritacilik')
  const mapped = shipmentTiming(e,'city-2',300)
  assert.equal(mapped.loadingMs,base.loadingMs)
  assert.ok(mapped.sailingMs<base.sailingMs)
  const colonyMapped = colonyVoyageDuration(e,'zeytin')
  g.buildings.liman = 2
  const upgraded = shipmentTiming(e,'city-2',300)
  assert.equal(upgraded.loadingMs,5*MIN)
  assert.equal(upgraded.sailingMs,mapped.sailingMs)
  assert.ok(colonyBase>colonyMapped)
  assert.equal(colonyMapped-colonyVoyageDuration(e,'zeytin'),nextColonyCost(e).wood * (1/30 - 1/60) * MIN)
})
test('1× shipment loads once, keeps its ETA through a port upgrade, and delivers once after reopen', () => {
  const e = fleet(), stock = e.cities[1].game.resources.wood
  const t = shipmentTiming(e,'city-2',300), result = shipResources(e,'city-2','wood',300,now)
  assert.equal(result.error,undefined)
  assert.equal(result.empire.cities[0].game.resources.wood,2200)
  const ship = result.empire.shipments[0]
  assert.equal(ship.loadedAt,now+t.loadingMs)
  assert.equal(ship.eta,now+t.totalMs)
  assert.ok(idleMerchants(result.empire)<4)
  assert.match(atlasActivities(result.empire,now)[0].detail,/yükleniyor/)
  assert.equal(atlasActivities(result.empire,now)[0].progress,0)
  assert.match(shipResources(result.empire,'city-3','wood',100,now).error!,/seferde/)
  const reopened = parseEmpire(JSON.stringify(result.empire))
  reopened.cities[0].game.buildings.liman = 2
  const atMidSea = ship.loadedAt! + (ship.eta-ship.loadedAt!)/2
  const mid = advanceEmpire(reopened,atMidSea)
  assert.equal(mid.shipments[0].eta,ship.eta)
  assert.equal(mid.cities[1].game.resources.wood,stock)
  assert.equal(atlasActivities(mid,atMidSea)[0].progress,.5)
  const arrived = advanceEmpire(parseEmpire(JSON.stringify(mid)),ship.eta+1)
  assert.equal(arrived.shipments.length,0)
  assert.equal(arrived.cities[1].game.resources.wood,stock+300)
  assert.equal(idleMerchants(arrived),4)
  assert.equal(advanceEmpire(arrived,ship.eta+10*MIN).cities[1].game.resources.wood,stock+300)
})
test('legacy shipment keeps the previous duration and never acquires a loading timestamp', () => {
  const e = fleet(false), t = shipmentDuration(e,'city-2',300)
  const result = shipResources(e,'city-2','wood',300,now)
  assert.equal(result.error,undefined)
  assert.equal(result.empire.shipments[0].eta,now+t)
  assert.equal(result.empire.shipments[0].loadedAt,undefined)
  assert.equal(new Set([t,shipmentTiming(fleet(),'city-2',300,true).totalMs]).size,1)
})
