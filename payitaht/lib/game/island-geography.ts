import layout from './island-layout.json'
import type { IslandId } from './islands'

type Point = [number, number]
type Site = { id: string; at: Point; name?: string }

// Terrain anchors use normalized coordinates on the painted image, not on
// the viewport. Resources, NPC mechanics and city-map plots stay independent.
const coastalSites: Partial<Record<IslandId, Site[]>> = {
  mercan: [
    { id: 'yerlesim-1', at: [0.244, 0.270], name: 'Kuzeybatı koyu' },
    { id: 'yerlesim-2', at: [0.173, 0.592], name: 'Batı burnu' },
    { id: 'yerlesim-3', at: [0.774, 0.350], name: 'Doğu terası' },
    { id: 'yerlesim-4', at: [0.443, 0.798], name: 'Mercan yarımadası' },
  ],
}
const landmarkOverrides: Partial<Record<IslandId, Record<string, Point>>> = {
  mercan: {
    mine: [0.276, 0.389], forest: [0.618, 0.433], kale: [0.444, 0.215],
    koy: [0.260, 0.514], korsan: [0.611, 0.536],
    rakip1: [0.257, 0.830], rakip2: [0.660, 0.186],
  },
}
const defaults = layout.reserved.map(site => ({ id: site.id, at: site.at as Point }))

export function islandReservedSites(id: IslandId): readonly Site[] {
  return coastalSites[id] ?? defaults
}

export function islandLandmark(id: IslandId, key: keyof typeof layout.spots): Point {
  return landmarkOverrides[id]?.[key] ?? layout.spots[key] as Point
}

export function coastalSettlement(id: IslandId, site?: string) {
  const sites = coastalSites[id]
  return site === undefined ? sites?.[0] : sites?.find(s => s.id === site)
}
