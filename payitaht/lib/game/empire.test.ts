import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execute, freePlots, initialGame, parseSave } from './engine'
import { merchantShipPrice } from './expeditions'
import {
  activeCity, advanceEmpire, buyMerchantShip, colonyBlockers, colonyPreparation, COLONY_COST, foundColony, initialEmpire,
  ISLANDS, parseEmpire, shipResources,
} from './empire'

const now = 1_000_000
function preparedEmpire() {
  const e = initialEmpire(now)
  const capital = e.cities[0].game
  capital.buildings.saray = 2
  capital.placement.saray = freePlots(capital, 'sehir')[0]
  capital.buildings.liman = 1
  capital.placement.liman = freePlots(capital, 'liman')[0]
  capital.army.nakliye = 4
  capital.resources = { gold: 3000, wood: 3000, knowledge: 700 }
  return e
}

test('legacy v3 single-city save migrates without losing buildings, placement, army or resources', () => {
  const legacy = initialGame(now)
  legacy.buildings.divan = 3
  legacy.army.nakliye = 2
  legacy.resources.wood = 211
  const e = parseEmpire(JSON.stringify(legacy))
  assert.equal(e.version, 2)
  assert.equal(e.cities.length, 1)
  assert.deepEqual(e.cities[0].game, parseSave(JSON.stringify(legacy)))
  assert.deepEqual(parseEmpire(JSON.stringify(e)), e)
})

test('new island requires palace, harbour, ships and actual capital resources', () => {
  const e = initialEmpire(now)
  assert.match(foundColony(e, 'zeytin', now).error!, /Saray/)
  e.cities[0].game.buildings.saray = 1
  assert.match(foundColony(e, 'zeytin', now).error!, /Liman/)
  e.cities[0].game.buildings.liman = 1
  e.cities[0].game.army.nakliye = 3
  assert.match(foundColony(e, 'zeytin', now).error!, /kereste/)
  assert.equal(e.cities.length, 1, 'a failed expedition must not change source')
})

test('the atlas names both capital shortages before the player spends anything', () => {
  const e = preparedEmpire()
  const capital = e.cities[0].game
  capital.resources.gold = COLONY_COST.gold - 30.5
  capital.resources.wood = COLONY_COST.wood - 1
  assert.deepEqual(colonyBlockers(e), ['Başkentte 31 akçe eksik.', 'Başkentte 1 kereste eksik.'])
  assert.equal(foundColony(e, 'zeytin', now).error, colonyBlockers(e)[0])
  capital.resources.gold = COLONY_COST.gold
  capital.resources.wood = COLONY_COST.wood
  assert.deepEqual(colonyBlockers(e), [])
  assert.equal(foundColony(e, 'zeytin', now).error, undefined)
})

test('the next colony step follows built, queued and missing capital requirements without spending', () => {
  const e = initialEmpire(now)
  const original = structuredClone(e)
  let capital = e.cities[0].game
  assert.match(colonyPreparation(e).next!, /Divanhane’yi 3.*Saray/)
  assert.deepEqual(e, original)
  assert.equal(colonyPreparation(e).blockers[0], foundColony(e, 'zeytin', now).error)
  capital.buildings.divan = 2
  let result = execute(capital, { type: 'build', id: 'divan' }, now)
  assert.equal(result.error, undefined)
  e.cities[0].game = result.game
  assert.match(colonyPreparation(e).next!, /Divanhane yükseltmesinin bitmesini/)
  const afterDivan = advanceEmpire(e, result.game.queue[0].end)
  capital = afterDivan.cities[0].game
  assert.equal(colonyPreparation(afterDivan).next, 'Başkentte Saray kur.')
  result = execute(capital, { type: 'build', id: 'saray', plot: freePlots(capital, 'sehir')[0] }, capital.updatedAt)
  assert.equal(result.error, undefined)
  afterDivan.cities[0].game = result.game
  assert.match(colonyPreparation(afterDivan).next!, /Saray inşaatının bitmesini/)
  const afterPalace = advanceEmpire(afterDivan, result.game.queue[0].end)
  assert.equal(colonyPreparation(afterPalace).next, 'Başkentte Ticaret Limanı kur.')
  afterPalace.cities[0].game.buildings.liman = 1
  afterPalace.cities[0].game.army.nakliye = 1
  assert.match(colonyPreparation(afterPalace).next!, /bir gemi al.*1\/3/)
  const ready = preparedEmpire()
  ready.cities[0].game.resources.gold = COLONY_COST.gold - 43
  ready.cities[0].game.resources.wood = COLONY_COST.wood - 22
  assert.equal(colonyPreparation(ready).next, 'Başkentte 43 akçe ve 22 kereste biriktir.')
  assert.deepEqual(colonyPreparation(preparedEmpire()), { blockers: [], next: null })
})

test('the fleet guide uses the live ship price and does not spend a colony budget', () => {
  const e = preparedEmpire()
  const g = e.cities[0].game
  g.army.nakliye = 1
  const oneShip = merchantShipPrice(1)
  g.resources.gold = oneShip - 43.2
  const saved = structuredClone(e)
  assert.equal(colonyPreparation(e).next, 'Bir sonraki gemi için başkentte 44 akçe daha biriktir.')
  assert.equal(buyMerchantShip(e, now).error, `${oneShip} akçe gerekli.`)
  assert.deepEqual(e, saved)
  g.resources.gold = oneShip
  assert.match(colonyPreparation(e).next!, /bir gemi al.*1\/3/)
  const bought = buyMerchantShip(e, now)
  assert.equal(bought.error, undefined)
  assert.equal(bought.empire.cities[0].game.resources.gold, 0)
  assert.equal(bought.empire.cities[0].game.army.nakliye, 2)
  assert.equal(colonyPreparation(bought.empire).next, `Bir sonraki gemi için başkentte ${merchantShipPrice(2).toLocaleString('tr-TR')} akçe daha biriktir.`)
})

test('the colony guide waits for a busy fleet instead of asking for extra ships', () => {
  const e = foundColony(preparedEmpire(), 'zeytin', now).empire
  e.activeCityId = 'city-1'
  e.cities[0].game.army.nakliye = 3
  const dispatched = shipResources(e, 'city-2', 'wood', 180, now)
  assert.equal(dispatched.error, undefined)
  assert.match(colonyPreparation(dispatched.empire).next!, /gemi.*dönmesini bekle/)
  const arrived = advanceEmpire(dispatched.empire, dispatched.empire.shipments[0].eta)
  assert.equal(colonyPreparation(arrived).next, null)
})

test('colonies are independent playable cities; each island holds at most one city', () => {
  const e = preparedEmpire()
  const result = foundColony(e, 'zeytin', now)
  assert.equal(result.error, undefined)
  const world = result.empire
  assert.equal(world.cities.length, 2)
  assert.equal(activeCity(world).islandId, 'zeytin')
  assert.equal(world.cities[0].game.resources.wood, 3000 - COLONY_COST.wood)
  assert.equal(world.cities[1].game.resources.wood, 400)
  assert.notEqual(world.cities[0].game, world.cities[1].game)
  assert.equal(foundColony(world, 'zeytin', now).error, 'Bu adada zaten bir şehrin var.')
  const second = execute(world.cities[1].game, { type:'build', id:'divan' }, now)
  assert.equal(second.error, undefined)
  world.cities[1].game = second.game
  assert.equal(world.cities[0].game.queue.length, 0, 'colony building cannot affect capital queue')
  assert.equal(world.cities[1].game.queue.length, 1)
  assert.equal(ISLANDS.length, 16)
  assert.deepEqual(parseEmpire(JSON.stringify(world)), world)
})

test('one sender cannot use the same ships twice; cargo debits only sender', () => {
  const e = foundColony(preparedEmpire(), 'zeytin', now).empire
  e.activeCityId = 'city-1'
  const before = e.cities[1].game.resources.wood
  const result = shipResources(e, 'city-2', 'wood', 160, now)
  assert.equal(result.error, undefined)
  assert.equal(result.empire.cities[0].game.resources.wood, e.cities[0].game.resources.wood - 160)
  assert.equal(result.empire.cities[1].game.resources.wood, before)
  assert.match(shipResources(result.empire, 'city-2', 'wood', 100, now).error!, /seferde/)
  assert.equal(shipResources(e, 'city-2', 'wood', 5000, now).error !== undefined, true)
  const arrival = result.empire.shipments[0].eta
  const delivered = advanceEmpire(result.empire, arrival)
  assert.equal(delivered.shipments.length, 0)
  // Kolonide Valilik yokken %25 yolsuzluk: 120 kereste/dk yerine 90.
  assert.equal(delivered.cities[1].game.resources.wood,
    Math.min(4500, before + 160 + (arrival - now) / 60000 * 90))
  assert.deepEqual(parseEmpire(JSON.stringify(delivered)), delivered)
})

test('full destination stores cargo in the harbour instead of deleting it', () => {
  const e = foundColony(preparedEmpire(), 'zeytin', now).empire
  e.activeCityId = 'city-1'
  const destination = e.cities[1].game
  destination.resources.wood = 4495
  // Disable production for predictable warehouse occupancy.
  destination.workers.kereste = 0
  if (destination.forest) destination.forest.workers = 0
  const started = shipResources(e, 'city-2', 'wood', 100, now).empire
  const arrival = started.shipments[0].eta
  let delivered = advanceEmpire(started, arrival)
  assert.equal(delivered.cities[1].game.resources.wood, 4500)
  assert.equal(delivered.shipments[0].amount, 95)
  delivered.cities[1].game.resources.wood -= 95
  delivered = advanceEmpire(delivered, arrival + 1000)
  assert.equal(delivered.shipments.length, 0)
  assert.equal(delivered.cities[1].game.resources.wood, 4500)
})

test('invalid multi-city payload never replaces the stored city with a guessed one', () => {
  const e = preparedEmpire()
  assert.throws(() => parseEmpire(JSON.stringify({ ...e, activeCityId: 'city-404' })), /Başkent/)
  assert.throws(() => parseEmpire(JSON.stringify({ ...e, cities: [e.cities[0], e.cities[0]] })), /Şehir/)
})

test('a colony mines its own island luxury and can ship it home', () => {
  const e = preparedEmpire()
  const founded = foundColony(e, 'zeytin', now)
  assert.equal(founded.error, undefined)
  const colony = activeCity(founded.empire)
  assert.equal(colony.game.mine.specialty, 'kahve')
  assert.equal(founded.empire.cities[0].game.mine.specialty, 'mermer')
  // Koloniye kahve koy, liman + gemi ver ve başkente gönder.
  colony.game.luxury.kahve = 300
  colony.game.buildings.liman = 1
  colony.game.placement.liman = freePlots(colony.game, 'liman')[0]
  colony.game.army.nakliye = 2
  const shipped = shipResources(founded.empire, 'city-1', 'kahve', 200, now)
  assert.equal(shipped.error, undefined)
  assert.equal(activeCity(shipped.empire).game.luxury.kahve, 100)
  const arrived = advanceEmpire(shipped.empire, shipped.empire.shipments[0].eta)
  assert.equal(arrived.cities[0].game.luxury.kahve, 200)
  // Kayıt gidiş-dönüşünde maden kaynağı adadan gelir.
  assert.equal(parseEmpire(JSON.stringify(arrived)).cities[1].game.mine.specialty, 'kahve')
})

test('0.42 göçü: yoldaki taş ve ilim sahibine döner, taş takasları düşer', () => {
  const e = foundColony(preparedEmpire(), 'zeytin', now).empire
  const raw = JSON.parse(JSON.stringify(e))
  raw.version = 1
  const gold = e.cities[0].game.resources.gold, know = e.cities[1].game.resources.knowledge
  raw.shipments = [
    { id: 's-1', from: 'city-1', to: 'city-2', resource: 'stone', amount: 300, eta: now + 1000 },
    { id: 's-2', from: 'city-2', to: 'city-1', resource: 'knowledge', amount: 40, eta: now + 1000 },
  ]
  raw.world = { start: now, slot: 0, alliance: null, allianceAt: 0, rivals: {}, messages: [], traded: [],
    offers: [{ id: 'o-1', cityId: 'city-1', good: 'stone', amount: 500, left: 200, price: 3, since: now, tick: now }],
    deliveries: [{ id: 'd-1', cityId: 'city-1', good: 'stone', amount: 50, eta: now + 1000, from: 'X' }] }
  const parsed = parseEmpire(JSON.stringify(raw))
  assert.equal(parsed.shipments.length, 0)
  assert.equal(parsed.cities[0].game.resources.gold, gold + 300 + 200 + 50)
  assert.equal(parsed.cities[1].game.resources.knowledge, know + 40)
  assert.deepEqual(parsed.world!.offers, [])
  assert.deepEqual(parsed.world!.deliveries, [])
  assert.doesNotMatch(JSON.stringify(parsed), /"stone"|"tas"/)
})

test('Mercan keeps the chosen coastal settlement across save and rejects unrelated sites before spending', () => {
  const e = preparedEmpire()
  for (const [island, site] of [['mercan', 'bad'], ['mercan', ''], ['zeytin', 'yerlesim-4']] as const) {
    const bad = foundColony(e, island, now, site)
    assert.match(bad.error ?? '', /yerleşimi/)
    assert.equal(bad.empire.cities.length, 1)
    assert.equal(bad.empire.cities[0].game.resources.wood, e.cities[0].game.resources.wood)
  }
  const founded = foundColony(e, 'mercan', now, 'yerlesim-4')
  assert.equal(founded.error, undefined)
  const reopened = parseEmpire(JSON.stringify(founded.empire))
  assert.equal(reopened.cities.find(city => city.islandId === 'mercan')?.coastalSite, 'yerlesim-4')
  assert.match(foundColony(reopened, 'mercan', now, 'yerlesim-1').error ?? '', /zaten/)
})


test('all eight Mercan coastal plots are real founding choices, not additional city capacity', () => {
  for (let index = 1; index <= 8; index++) {
    const site = `yerlesim-${index}`
    const result = foundColony(preparedEmpire(), 'mercan', now, site)
    assert.equal(result.error, undefined, site)
    const reopened = parseEmpire(JSON.stringify(result.empire))
    assert.equal(reopened.cities.find(city => city.islandId === 'mercan')?.coastalSite, site)
    assert.match(foundColony(reopened, 'mercan', now, 'yerlesim-1').error ?? '', /zaten/)
  }
  assert.match(foundColony(preparedEmpire(), 'mercan', now, 'yerlesim-9').error ?? '', /yerleşimi/)
})
