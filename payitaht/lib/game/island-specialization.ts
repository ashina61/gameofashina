import { LOCAL_PRODUCTION_RESOURCE } from './core/data'
import { buildReason, luxuryProduction, MAX_LEVEL, mineCapacity, type BuildingId, type Game, type Luxury } from './engine'

/** Rates are the engine's gross amount per minute; the UI converts the unit. */
export function localWorkshopQuote(game: Game, resource: Luxury = game.mine.specialty) {
  if (resource !== game.mine.specialty) return null
  const match = (Object.entries(LOCAL_PRODUCTION_RESOURCE) as [BuildingId, Luxury][]).find(([, value]) => value === resource)
  if (!match) return null
  const [id] = match, level = game.buildings[id]
  const production = (n: number) => luxuryProduction({ ...game, buildings: { ...game.buildings, [id]: n } })[resource]
  const base = production(0), current = luxuryProduction(game)[resource]
  const next = level < MAX_LEVEL[id] ? production(level + 1) : null
  return {
    id, level, resource, current, next, workers: Math.min(game.mine.miners, mineCapacity(game)),
    currentBenefit: Math.max(0, current - base),
    nextBenefit: next === null ? null : Math.max(0, next - current),
    blocker: next === null ? null : buildReason(game, id),
  }
}
