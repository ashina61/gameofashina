import layout from './island-layout.json'
import type { IslandId } from './islands'

type Point = [number, number]
type Site = { id: string; at: Point; name?: string }

// Terrain anchors use normalized coordinates on the painted image, not on
// the viewport. Resources, NPC mechanics and city-map plots stay independent.
const coastalSites: Partial<Record<IslandId, Site[]>> = {
  mercan: [
    { id: 'yerlesim-1', at: [0.165, 0.360], name: 'Kuzeybatı kıyısı' },
    { id: 'yerlesim-2', at: [0.166, 0.600], name: 'Batı açıklığı' },
    { id: 'yerlesim-3', at: [0.838, 0.360], name: 'Doğu kıyısı' },
    { id: 'yerlesim-4', at: [0.298, 0.793], name: 'Mercan yarımadası' },
    { id: 'yerlesim-5', at: [0.267, 0.170], name: 'Zeytin Burnu' },
    { id: 'yerlesim-6', at: [0.715, 0.185], name: 'Kuzey Sığlığı' },
    { id: 'yerlesim-7', at: [0.842, 0.531], name: 'Doğu Bahçesi' },
    { id: 'yerlesim-8', at: [0.797, 0.805], name: 'Güney Burnu' },
  ],
}
const landmarkOverrides: Partial<Record<IslandId, Record<string, Point>>> = {
  mercan: {
    mine: [0.310, 0.477], forest: [0.604, 0.454], kale: [0.369, 0.315],
    koy: [0.482, 0.580], korsan: [0.636, 0.685],
    rakip1: [0.855, 0.665], rakip2: [0.517, 0.170],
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
