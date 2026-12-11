import { shipmentTiming, type Empire } from './empire'
import { ISLANDS, type IslandId } from './islands'
import { targetIsland, targetName } from './expeditions'
import { RIVALS, seaMinutes } from './rivals'
import { RESOURCE_NAMES, LUXURY_NAMES, travelFactor } from './engine'

export type AtlasActivity = {
  id: string; kind: 'cargo' | 'army' | 'war'; title: string; detail: string
  from: IslandId; to: IslandId; progress: number; eta?: number; cityId?: string; settlement?: boolean
}
const progress = (remaining: number, duration: number) => duration > 0 ? Math.max(0, Math.min(1, 1 - remaining / duration)) : 1

/** Display data only: no simulated journeys or changes to the saved economy. */
export function atlasActivities(empire: Empire, now: number): AtlasActivity[] {
  const result: AtlasActivity[] = []
  const voyage = empire.colonyVoyage
  if (voyage && voyage.eta > now) {
    const from = empire.cities.find(c => c.id === voyage.from)
    const to = ISLANDS.find(i => i.id === voyage.islandId)
    if (from && to) result.push({ id: 'colony:voyage', kind: 'cargo', settlement: true, cityId: from.id,
      from: from.islandId, to: to.id, eta: voyage.eta, progress: progress(voyage.eta - now, voyage.eta - voyage.departAt),
      title: `${from.name} → ${to.name}`, detail: `Koloni seferi · ${voyage.ships} gemi` })
  }
  for (const shipment of empire.shipments) {
    const from = empire.cities.find(c => c.id === shipment.from), to = empire.cities.find(c => c.id === shipment.to)
    if (!from || !to || shipment.eta <= now) continue
    const duration = shipment.loadedAt !== undefined ? shipment.eta - shipment.loadedAt
      : shipmentTiming({ ...empire, activeCityId: from.id }, to.id, shipment.amount, true).totalMs
    const loading = shipment.loadedAt !== undefined && now < shipment.loadedAt
    result.push({ id: `cargo:${shipment.id}`, kind: 'cargo', cityId: from.id, from: from.islandId, to: to.islandId,
      progress: progress(shipment.eta - now, duration), eta: shipment.eta,
      title: `${from.name} → ${to.name}`, detail: `${loading ? 'Limanda yükleniyor · ' : ''}${shipment.amount} ${({...RESOURCE_NAMES, ...LUXURY_NAMES})[shipment.resource]} · ${shipment.ships ?? 1} ticaret gemisi` })
  }
  for (const delivery of empire.world?.deliveries ?? []) {
    const from = RIVALS.find(r => r.city === delivery.from), to = empire.cities.find(c => c.id === delivery.cityId)
    if (!from || !to || delivery.eta <= now) continue
    const outward = delivery.turnAt !== undefined && now < delivery.turnAt
    const end = outward ? delivery.turnAt! : delivery.eta
    const start = outward ? delivery.loadedAt : delivery.turnAt ?? delivery.loadedAt
    const duration = start === undefined ? seaMinutes(from.islandId, to.islandId) * 60_000 * travelFactor(to.game) : end - start
    result.push({ id: `delivery:${delivery.id}`, kind: 'cargo', cityId: to.id,
      from: outward ? to.islandId : from.islandId, to: outward ? from.islandId : to.islandId,
      progress: progress(end - now, duration), eta: delivery.eta,
      title: outward ? `${to.name} → ${delivery.from}` : `${delivery.from} → ${to.name}`,
      detail: delivery.loadedAt !== undefined && now < delivery.loadedAt ? 'Limanda yükleniyor'
        : delivery.turnAt !== undefined ? (outward ? 'Satış yükü yolda' : 'Satış bedeli dönüyor') : 'Yapay rakipten gelen ticaret yükü' })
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

type AtlasPoint = { x: number; y: number }
type AtlasMarker = AtlasPoint & { id: string }

/** Connected components of overlapping marker hit areas. Stable across input order. */
export function groupAtlasMarkers<T extends AtlasMarker>(markers: readonly T[], clearance = 54): T[][] {
  const remaining = [...markers].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  const groups: T[][] = []
  const reach = clearance ** 2
  while (remaining.length) {
    const group = [remaining.shift()!]
    for (let i = 0; i < group.length; i++) {
      const a = group[i]
      for (let j = remaining.length - 1; j >= 0; j--) {
        const b = remaining[j]
        if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < reach) group.push(remaining.splice(j, 1)[0])
      }
    }
    groups.push(group)
  }
  return groups
}

/** Keep a counted badge beside the route, without covering island taps or other badges. */
export function atlasBadgePosition(anchor: AtlasPoint, obstacles: readonly AtlasPoint[], width: number, height: number): AtlasPoint {
  const valid = ({ x, y }: AtlasPoint) => x >= 24 && y >= 24 && x <= width - 24 && y <= height - 24
    && obstacles.every(o => (x - o.x) ** 2 + (y - o.y) ** 2 >= 54 ** 2)
  if (valid(anchor)) return anchor
  for (const distance of [54, 78, 108, 150]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [.7, -.7], [-.7, -.7], [0, -1], [.7, .7], [-.7, .7], [0, 1]]) {
      const point = { x: anchor.x + dx * distance, y: anchor.y + dy * distance }
      if (valid(point)) return point
    }
  }
  return anchor
}
