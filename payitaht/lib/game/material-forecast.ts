import {
  capacity, cost, luxuryCost, luxuryRates, merchantBuyPrice, merchantLimit,
  type BuildingId, type Game, type Luxury,
} from './engine'

/** Read-only comparison of local production with immediate merchant batches.
 * ETA assumes the displayed production rate stays constant; away time remains subject to Ambar.
 */
export function materialForecast(game: Game, building: BuildingId, good: Luxury) {
  const required = luxuryCost(game, building)[good] ?? 0
  const missing = Math.max(0, Math.ceil(required - game.luxury[good]))
  const rate = game.mine.specialty === good ? luxuryRates(game)[good] : 0
  const minutes = missing > 0 && rate > 0 ? Math.ceil(missing / rate) : null
  const batchLimit = merchantLimit(game)
  const unitPrice = merchantBuyPrice(game)
  const batch = Math.max(0, Math.min(missing, batchLimit, Math.floor(capacity(game) - game.luxury[good])))
  const reserved = cost(game, building).gold
  const budget = Math.max(0, game.resources.gold - reserved)
  const affordable = Math.min(batch, Math.floor(budget / unitPrice))
  const batches = missing > 0 && batchLimit > 0 ? Math.ceil(missing / batchLimit) : 0
  // Merchant rounds each order up, so the total can exceed calculating a single order.
  const last = batches > 0 ? missing - (batches - 1) * batchLimit : 0
  const totalCost = batches > 0 ? (batches - 1) * Math.ceil(batchLimit * unitPrice) + Math.ceil(last * unitPrice) : 0
  const fits = required <= capacity(game)
  return { required, missing, minutes: fits ? minutes : null, fits, rate, batches, totalCost, affordable, batchCost: Math.ceil(affordable * unitPrice) }
}
