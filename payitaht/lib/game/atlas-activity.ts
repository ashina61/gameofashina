import { shipmentDuration, type Empire } from './empire'
import { ISLANDS, type IslandId } from './islands'
import { targetIsland, targetName } from './expeditions'
import { RIVALS, seaMinutes } from './rivals'
import { RESOURCE_NAMES, LUXURY_NAMES, travelFactor } from './engine'

export type AtlasActivity = {
  id: string; kind: 'cargo' | 'army' | 'war'; title: string; detail: string
  from: IslandId; to: IslandId; progress: number; eta?: number; cityId?: string
}
const progress = (remaining: number, duration: number) => duration > 0 ? Math.max(0, Math.min(1, 1 - remaining / duration)) : 1

/** Display data only: no simulated journeys or changes to the saved economy. */
export function atlasActivities(empire: Empire, now: number): AtlasActivity[] {
  const result: AtlasActivity[] = []
  for (const shipment of empire.shipments) {
    const from = empire.cities.find(c => c.id === shipment.from), to = empire.cities.find(c => c.id === shipment.to)
    if (!from || !to || shipment.eta <= now) continue
    const duration = shipmentDuration({ ...empire, activeCityId: from.id }, to.id, shipment.amount)
    result.push({ id: `cargo:${shipment.id}`, kind: 'cargo', cityId: from.id, from: from.islandId, to: to.islandId,
      progress: progress(shipment.eta - now, duration), eta: shipment.eta,
      title: `${from.name} → ${to.name}`, detail: `${shipment.amount} ${({...RESOURCE_NAMES, ...LUXURY_NAMES})[shipment.resource]} · ${shipment.ships ?? 1} ticaret gemisi` })
  }
  for (const delivery of empire.world?.deliveries ?? []) {
    const from = RIVALS.find(r => r.city === delivery.from), to = empire.cities.find(c => c.id === delivery.cityId)
    if (!from || !to || delivery.eta <= now) continue
    const duration = seaMinutes(from.islandId, to.islandId) * 60_000 * travelFactor(to.game)
    result.push({ id: `delivery:${delivery.id}`, kind: 'cargo', cityId: to.id, from: from.islandId, to: to.islandId,
      progress: progress(delivery.eta - now, duration), eta: delivery.eta,
      title: `${delivery.from} → ${to.name}`, detail: 'Yapay rakipten gelen ticaret yükü' })
  }
  for (const mission of empire.missions ?? []) {
    const city = empire.cities.find(c => c.id === mission.cityId)
    const destination = empire.cities.find(c => c.id === mission.npcId)
    const target = destination?.islandId ?? targetIsland(mission.npcId)
    if (!city || !target) continue
    const returning = mission.resolved && !mission.stationed && !mission.battle
    const waiting = !!mission.stationed || !!mission.battle
    const eta = waiting ? undefined : returning ? mission.returnAt : mission.arriveAt
    if (eta !== undefined && eta <= now) continue
    const duration = returning ? mission.returnAt - mission.arriveAt : mission.arriveAt - mission.departAt
    result.push({ id: `mission:${mission.id}`, kind: 'army', cityId: city.id, from: returning ? target : city.islandId, to: returning ? city.islandId : target,
      progress: waiting ? 1 : progress(eta! - now, duration), eta,
      title: `${city.name} · ${destination?.name ?? targetName(mission.npcId)}`,
      detail: mission.battle ? `Savaş sürüyor · Tur ${mission.battle.state.round}` : mission.stationed ? 'Birlikler hedefte konuşlu' : returning ? 'Birlikler şehre dönüyor' : mission.kind === 'spy' ? 'Casuslar hedefe ilerliyor' : 'Birlikler hedefe ilerliyor' })
  }
  for (const war of empire.world?.wars ?? []) {
    const a = RIVALS.find(r => r.id === war.a), b = RIVALS.find(r => r.id === war.b)
    if (!a || !b) continue
    result.push({ id: `war:${war.id}`, kind: 'war', from: a.islandId, to: b.islandId, progress: .5,
      title: `${a.city} · ${b.city}`, detail: 'Yapay rakipler arasında savaş sürüyor. Tarafların adalarını inceleyebilirsin.' })
  }
  return result
}

/** Markers and their visible route use the same quadratic curve. */
export function atlasRoute(from: IslandId, to: IslandId, progress: number, unit = 44, bend = .18) {
  const a = ISLANDS.find(i => i.id === from)!, b = ISLANDS.find(i => i.id === to)!
  const p = { x: (a.x + .75) * unit, y: (a.y + .75) * unit }, q = { x: (b.x + .75) * unit, y: (b.y + .75) * unit }
  const m = { x: (p.x + q.x) / 2 - (q.y - p.y) * bend, y: (p.y + q.y) / 2 + (q.x - p.x) * bend }
  const t = Math.max(0, Math.min(1, progress)), v = 1 - t
  return { x: v*v*p.x + 2*v*t*m.x + t*t*q.x, y: v*v*p.y + 2*v*t*m.y + t*t*q.y,
    path: `M${p.x} ${p.y} Q${m.x} ${m.y} ${q.x} ${q.y}` }
}
