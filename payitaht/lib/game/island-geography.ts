import layout from './island-layout.json'
import type { IslandId } from './islands'

type Point = [number, number]
type Site = { id: string; at: Point; name?: string }

// Terrain anchors use normalized coordinates on the painted image, not on
// the viewport. Mercan's eight addresses are surveyed at the painted lane
// ends. A flag and its founded town share the same ground coordinate; map art
// revisions keep the saved IDs. Resources stay on their visible work sites.
const coastalSites: Partial<Record<IslandId, Site[]>> = {
  mercan: [
    { id: 'yerlesim-1', at: [0.160, 0.358], name: 'Kuzeybatı kıyısı' },
    { id: 'yerlesim-2', at: [0.160, 0.593], name: 'Batı açıklığı' },
    { id: 'yerlesim-3', at: [0.855, 0.354], name: 'Doğu kıyısı' },
    { id: 'yerlesim-4', at: [0.269, 0.776], name: 'Mercan yarımadası' },
    { id: 'yerlesim-5', at: [0.260, 0.178], name: 'Zeytin Burnu' },
    { id: 'yerlesim-6', at: [0.704, 0.195], name: 'Kuzey Sığlığı' },
    { id: 'yerlesim-7', at: [0.869, 0.535], name: 'Doğu Bahçesi' },
    { id: 'yerlesim-8', at: [0.777, 0.791], name: 'Güney Burnu' },
  ],
}
const landmarkOverrides: Partial<Record<IslandId, Record<string, Point>>> = {
  mercan: {
    mine: [0.308, 0.475], forest: [0.606, 0.446], kale: [0.372, 0.310],
    koy: [0.477, 0.580], korsan: [0.639, 0.682],
    rakip1: [0.844, 0.674], rakip2: [0.517, 0.170],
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


// Rival towns sit on separate terrain points, so don't occupy these player plots.
export function coastalPlotCounts(id: IslandId, ownsCity: boolean) {
  const sites = coastalSites[id]
  return sites ? { vacant: sites.length - Number(ownsCity), total: sites.length } : undefined
}
