import { capacity, cost, goodAmount, luxuryCost, MAX_LEVEL, tradeCapacity, type Game } from './engine'
import { activeCity, shipmentReason, type Cargo, type Empire } from './empire'
import { idleMerchants, shipCargo } from './expeditions'

function nextDivanMaterials(game: Game, resource: Cargo): number {
  if (game.buildings.divan >= MAX_LEVEL.divan || game.queue.some(job => job.id === 'divan')) return 0
  if (resource === 'wood') return cost(game, 'divan').wood
  if (resource === 'mermer') return luxuryCost(game, 'divan').mermer ?? 0
  return 0
}

/** An estimate using current storage, not a reservation or a prediction of production during the trip. */
export function cargoPlan(empire: Empire, target: string, resource: Cargo) {
  const from = activeCity(empire)
  const to = empire.cities.find(city => city.id === target && city.id !== from.id)
  if (!to) return null
  const stock = goodAmount(to.game, resource)
  const room = Math.max(0, Math.floor(capacity(to.game) - stock))
  const incoming = empire.shipments.filter(s => s.to === to.id && s.resource === resource).reduce((total, s) => total + s.amount, 0)
  const uncommittedRoom = Math.max(0, room - incoming)
  const stockAtOrigin = goodAmount(from.game, resource)
  const fit = Math.max(0, Math.floor(Math.min(uncommittedRoom, stockAtOrigin, idleMerchants(empire) * shipCargo(from.game), tradeCapacity(from.game))))
  const targetCost = nextDivanMaterials(to.game, resource)
  const missing = Math.max(0, Math.ceil(targetCost - stock - incoming))
  const keep = nextDivanMaterials(from.game, resource)
  const suggested = Math.max(0, Math.min(fit, missing, Math.floor(stockAtOrigin - keep)))
  return { room, incoming, uncommittedRoom, fit, missing, keep, suggested: suggested > 0 && !shipmentReason(empire, target, resource, suggested) ? suggested : 0 }
}
