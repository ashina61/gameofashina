import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duration, durationText, execute, freePlots, initialGame, parseSave, RESEARCH } from './engine'
import { merchantShipPrice } from './expeditions'
import {
  activeCity, advanceEmpire, buyMerchantShip, colonyBlockers, colonyPreparation, COLONY_COST, foundColony, initialEmpire, nextColonyCost,
  ISLANDS, parseEmpire, shipResources,
} from './empire'

const now = 1_000_000
function preparedEmpire() {
  const e = initialEmpire(now)
  const capital = e.cities[0].game
  capital.research.push('pusula', 'genisleme')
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
  assert.match(foundColony(e, 'zeytin', now).error!, /Genişleme/)
  e.cities[0].game.research.push('pusula', 'genisleme')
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
  let capital = e.cities[0].game
  e.cities[0].game.research.push('pusula', 'genisleme')
  const studied = structuredClone(e)
  assert.match(colonyPreparation(e).next!, /Divanhane’yi 3.*Saray/)
  assert.deepEqual(e, studied)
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
  e.cities[0].game.resources = { gold: 3000, wood: 3000, knowledge: 0 }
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

test('only completed Expansion unlocks colonization across islands; the next one needs another built palace level and more supplies', () => {
  let e = preparedEmpire()
  let cap = e.cities[0].game
  cap.buildings.saray = 1
  cap.buildings.divan = 4
  cap.research = ['pusula']
  cap.buildings.medrese = 4
  cap.placement.medrese = freePlots(cap, 'sehir')[0]
  for (const island of ISLANDS.filter(island => island.id !== e.cities[0].islandId)) {
    const blocked = foundColony(e, island.id, now)
    assert.match(blocked.error ?? '', /Genişleme/)
    assert.deepEqual(blocked.empire.cities[0].game.resources, cap.resources)
  }
  const work = execute(cap, { type: 'research', id: 'genisleme' }, now)
  assert.equal(work.error, undefined)
  assert.equal(work.game.study!.end - now, RESEARCH.genisleme.duration * 1000)
  e.cities[0].game = work.game
  const end = work.game.study!.end
  assert.match(foundColony(e, 'zeytin', end - 1).error ?? '', /Genişleme/)
  const founded = foundColony(e, 'zeytin', end)
  assert.equal(founded.error, undefined)
  e = founded.empire
  cap = e.cities[0].game
  cap.resources.gold = 4000
  cap.resources.wood = 4000
  assert.match(foundColony(e, 'sakiz', end).error ?? '', /Saray 2/)
  const original = structuredClone(e)
  const palace = execute(cap, { type: 'build', id: 'saray' }, end)
  assert.equal(palace.error, undefined)
  assert.ok(palace.game.queue[0].end - end >= 2 * 3600_000)
  assert.deepEqual(e, original)
  e.cities[0].game = palace.game
  const finished = palace.game.queue[0].end
  e = parseEmpire(JSON.stringify(e))
  assert.equal(e.cities[0].game.queue[0].end, finished)
  assert.match(foundColony(e, 'sakiz', finished - 1).error ?? '', /Saray 2/)
  const ready = advanceEmpire(e, finished)
  const quote = nextColonyCost(ready)
  assert.deepEqual(quote, { gold: 1650, wood: 2250 })
  ready.cities[0].game.resources = { gold: quote.gold, wood: quote.wood - 1, knowledge: 0 }
  assert.match(foundColony(ready, 'sakiz', finished).error ?? '', /1 kereste eksik/)
  ready.cities[0].game.resources.wood = quote.wood
  const second = foundColony(ready, 'sakiz', finished)
  assert.equal(second.error, undefined)
  assert.deepEqual(second.empire.cities[0].game.resources, { gold: 0, wood: 0, knowledge: 0 })
  assert.equal(parseEmpire(JSON.stringify(second.empire)).cities.length, 3)
})

test('a registered city is not removed if an old save has more cities than its palace allows', () => {
  const e = foundColony(preparedEmpire(), 'zeytin', now).empire
  e.cities[0].game.buildings.saray = 1
  e.cities[0].game.research = []
  e.cities[1].game.research = []
  const restored = parseEmpire(JSON.stringify(e))
  assert.deepEqual(restored.cities.map(city => city.id), e.cities.map(city => city.id))
  assert.match(foundColony(restored, 'sakiz', now).error ?? '', /Genişleme/)
  assert.equal(restored.cities.length, 2)
})

test('Divanhane keeps the opening quick and cannot run from level 10 to 20 within one week', () => {
  const g = initialGame(now)
  assert.equal(duration(g, 'divan'), 30)
  g.research.push('architecture')
  let elapsed = 0
  for (let lv = 10; lv < 20; lv++) {
    g.buildings.divan = lv
    elapsed += duration(g, 'divan')
  }
  assert.ok(elapsed > 7 * 24 * 3600)
})

test('long construction estimates show days and hours instead of overflowing minutes', () => {
  assert.equal(durationText(108 * 3600), '4 g 12 sa')
  assert.equal(durationText(24 * 3600), '1 g')
  assert.equal(durationText(59), '59 sn')
})

test('standard colony pays once, reserves the fleet, and lands at the saved ETA without switching cities', async () => {
  const { colonyVoyageDuration, moveCapital } = await import('./empire')
  const { actionsInUse, idleMerchants } = await import('./expeditions')
  const e = preparedEmpire()
  e.cities[0].game.progressionPace = 'standard-1x'
  const eta = now + colonyVoyageDuration(e, 'zeytin')
  assert.ok(eta > now + 15 * 60_000)
  assert.ok(colonyVoyageDuration(e, 'hisarada') > colonyVoyageDuration(e, 'zeytin'))
  const initiated = foundColony(e, 'zeytin', now)
  assert.equal(initiated.error, undefined)
  const s = initiated.empire
  assert.equal(s.cities.length, 1)
  assert.equal(s.cities[0].game.resources.gold, 3000 - COLONY_COST.gold)
  assert.equal(s.cities[0].game.resources.wood, 3000 - COLONY_COST.wood)
  assert.equal(s.colonyVoyage?.eta, eta)
  assert.equal(idleMerchants(s), 1)
  assert.equal(actionsInUse(s, 'city-1'), 1)
  const { atlasActivities } = await import('./atlas-activity')
  const marker = atlasActivities(s, now).find(it => it.settlement)
  assert.equal(marker?.to, 'zeytin')
  assert.equal(marker?.progress, 0)
  assert.match(foundColony(s,'akcam',now).error ?? '', /yolda/)
  assert.match(moveCapital(s,'city-1',now).error ?? '', /varmadan/)
  const restored = parseEmpire(JSON.stringify(s))
  assert.deepEqual(restored.colonyVoyage,s.colonyVoyage)
  assert.equal(advanceEmpire(restored,eta-1).cities.length,1)
  const arrived = advanceEmpire(restored,eta+60_000)
  assert.equal(arrived.cities.length,2)
  assert.equal(arrived.colonyVoyage,undefined)
  assert.equal(atlasActivities(arrived, eta).some(it => it.settlement), false)
  assert.equal(arrived.cities[1].islandId,'zeytin')
  assert.equal(arrived.cities[1].game.progressionPace,'standard-1x')
  assert.equal(arrived.cities[1].game.updatedAt,eta+60_000)
  assert.equal(arrived.activeCityId,'city-1')
  assert.equal(idleMerchants(arrived),4)
  assert.equal(actionsInUse(arrived,'city-1'),0)
  assert.equal(advanceEmpire(arrived,eta+120_000).cities.length,2)
  assert.throws(() => parseEmpire(JSON.stringify({...s,colonyVoyage:{...s.colonyVoyage,ships:9}})), /Koloni seferi/)
})

test('new 1× colony guidance follows the actual Divanhane, Medrese and Pusula gates without spending', () => {
  const fresh = initialEmpire(now, 'standard-1x')
  const start = structuredClone(fresh)
  assert.match(colonyPreparation(fresh).next!, /Divanhane’yi 2.*Medrese/)
  assert.deepEqual(fresh, start)
  assert.match(colonyPreparation(initialEmpire(now)).next!, /Pusula, ardından Genişleme/)
  const capital = fresh.cities[0].game
  const divan = execute(capital, { type: 'build', id: 'divan' }, now)
  assert.equal(divan.error, undefined)
  fresh.cities[0].game = divan.game
  assert.match(colonyPreparation(fresh).next!, /Divanhane yükseltmesinin bitmesini/)
  const later = advanceEmpire(fresh, divan.game.queue[0].end)
  assert.match(colonyPreparation(later).next!, /Medrese’yi kur.*Pusula/)
  const game = later.cities[0].game
  game.buildings.medrese = 1
  assert.match(colonyPreparation(later).next!, /Medrese’yi 2.*Pusula/)
  game.buildings.medrese = 2
  assert.match(colonyPreparation(later).next!, /Pusula, ardından Genişleme/)
  game.research.push('pusula')
  assert.match(colonyPreparation(later).next!, /Medrese’yi 3.*Genişleme/)
  game.buildings.medrese = 3
  assert.match(colonyPreparation(later).next!, /Denizcilik.*Genişleme/)
})
