import layout from './island-layout.json'
import type { IslandId } from './islands'

type Point = [number, number]
type Site = { id: string; at: Point; name?: string }

// Terrain anchors use normalized coordinates on the painted image, not on
// the viewport. Resources, NPC mechanics and city-map plots stay independent.
const coastalSites: Partial<Record<IslandId, Site[]>> = {
  mercan: [
    { id: 'yerlesim-1', at: [0.160, 0.335], name: 'Kuzeybatı kıyısı' },
    { id: 'yerlesim-2', at: [0.162, 0.652], name: 'Batı açıklığı' },
    { id: 'yerlesim-3', at: [0.850, 0.444], name: 'Doğu kıyısı' },
    { id: 'yerlesim-4', at: [0.321, 0.751], name: 'Mercan yarımadası' },
  ],
}
const landmarkOverrides: Partial<Record<IslandId, Record<string, Point>>> = {
  mercan: {
    mine: [0.315, 0.461], forest: [0.650, 0.403], kale: [0.326, 0.236],
    koy: [0.489, 0.506], korsan: [0.675, 0.626],
    rakip1: [0.814, 0.721], rakip2: [0.540, 0.229],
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
