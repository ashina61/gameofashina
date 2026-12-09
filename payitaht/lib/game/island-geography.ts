import layout from './island-layout.json'
import type { IslandId } from './islands'

// Places on the island overview are presentation only. The city-per-island
// rule, resource coordinates and saved island IDs do not depend on them.
const reservedByIsland: Partial<Record<IslandId, Record<string, [number, number]>>> = {
  mercan: {
    'yerlesim-2': [0.35, 0.80],
    'yerlesim-4': [0.57, 0.85],
  },
}

export function islandReservedSites(id: IslandId) {
  const positions = reservedByIsland[id]
  return positions ? layout.reserved.map(site => ({ ...site, at: positions[site.id] ?? site.at })) : layout.reserved
}
