import type { Empire } from './empire'
import { UNITS, UNIT_IDS } from './engine'
import type { Mission } from './expeditions'

export type HarbourCue = { direction: 'out' | 'in'; kind: 'merchant' | 'warship'; id: string }
type VoyageState = Pick<Empire, 'activeCityId' | 'missions' | 'shipments'>
const LIVE_WINDOW_MS = 15_000

function vessel(m: Mission): HarbourCue['kind'] | null {
  // No verified sea lane for the islet dock yet. Do not use the town pier.
  if (m.kind === 'piracy' || m.kind === 'spy') return null
  if (UNIT_IDS.some(id => id !== 'nakliye' && UNITS[id].branch === 'deniz' && (m.units[id] ?? 0) > 0)) return 'warship'
  return (m.units.nakliye ?? 0) > 0 ? 'merchant' : null
}

function liveCity(before: VoyageState | null, next: VoyageState, then: number, now: number): before is VoyageState {
  return !!before && before.activeCityId === next.activeCityId && now >= then && now - then <= LIVE_WINDOW_MS
}

function returned(before: VoyageState, next: VoyageState, then: number, now: number) {
  const remaining = new Set(next.missions?.map(m => m.id))
  return (before.missions ?? []).filter(m => m.cityId === next.activeCityId &&
    m.resolved && !m.stationed && !m.battle && then < m.returnAt && m.returnAt <= now && !remaining.has(m.id))
}

export function landArmyReturned(before: VoyageState | null, next: VoyageState, then: number, now: number) {
  return liveCity(before, next, then, now) && returned(before, next, then, now).some(m =>
    m.kind !== 'spy' && m.kind !== 'piracy' && !vessel(m) && Object.values(m.units).some(n => n > 0))
}

/** Presentation only. A comparison spans one live update to the same town. */
export function harbourCues(before: VoyageState | null, next: VoyageState, then: number, now: number): HarbourCue[] {
  const city = next.activeCityId
  if (!liveCity(before, next, then, now)) return []
  const cues: HarbourCue[] = []
  const previousCargo = new Set(before.shipments.map(s => s.id))
  for (const s of next.shipments) {
    if (s.from === city && !previousCargo.has(s.id) && s.eta > now && (s.ships ?? 0) > 0) {
      cues.push({ direction: 'out', kind: 'merchant', id: s.id })
    }
  }
  for (const s of before.shipments) {
    // ETA is first arrival, even when the cargo must wait for warehouse space.
    // The shared pool freeing after unloading is not a modeled return voyage.
    if (s.to === city && then < s.eta && s.eta <= now && (s.ships ?? 0) > 0) {
      cues.push({ direction: 'in', kind: 'merchant', id: s.id })
    }
  }
  const previousMissions = new Set(before.missions?.map(m => m.id))
  for (const m of next.missions ?? []) {
    const kind = m.cityId === city && vessel(m)
    if (kind && !previousMissions.has(m.id) && !m.resolved && !m.battle && m.departAt >= then && m.arriveAt > now) {
      cues.push({ direction: 'out', kind, id: m.id })
    }
  }
  for (const m of returned(before, next, then, now)) {
    const kind = vessel(m)
    if (kind) cues.push({ direction: 'in', kind, id: m.id })
  }
  return cues
}
