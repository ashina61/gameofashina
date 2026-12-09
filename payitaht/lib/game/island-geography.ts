import layout from './island-layout.json'
import type { IslandId } from './islands'

type Point = [number, number]
type Site = { id: string; at: Point; name?: string }

// Terrain anchors use normalized coordinates on the painted image, not on
// the viewport. Resources, NPC mechanics and city-map plots stay independent.
const coastalSites: Partial<Record<IslandId, Site[]>> = {
  mercan: [
    { id: 'yerlesim-1', at: [0.320, 0.274], name: 'Kuzeybatı koyu' },
    { id: 'yerlesim-2', at: [0.153, 0.718], name: 'Batı burnu' },
    { id: 'yerlesim-3', at: [0.889, 0.594], name: 'Doğu terası' },
    { id: 'yerlesim-4', at: [0.269, 0.852], name: 'Mercan yarımadası' },
  ],
}
const landmarkOverrides: Partial<Record<IslandId, Record<string, Point>>> = {
  mercan: {
    mine: [0.248, 0.485], forest: [0.778, 0.450], kale: [0.168, 0.129],
    koy: [0.524, 0.292], korsan: [0.734, 0.614],
    rakip1: [0.826, 0.766], rakip2: [0.461, 0.377],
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
