import { capacity, exchangeLimit, exchangeRate, goodAmount, type Game, type Good } from './engine'

/** Minimum integer payment for the largest whole payout that fits. */
function bestPayment(rate: number, budget: number, room: number) {
  const target = Math.min(Math.floor(room), Math.floor(budget / rate))
  if (target < 1) return 0
  // Use the same floor as the command to avoid decimal-rate rounding differences.
  let low = 1, high = budget
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2)
    if (Math.floor(mid / rate) >= target) high = mid
    else low = mid + 1
  }
  return low
}

/** Presentation only; the existing exchange command remains authoritative. */
export function exchangeQuote(game: Game, from: Good, to: Good, input: number) {
  const amount = Math.floor(input), rate = exchangeRate(game), limit = exchangeLimit(game)
  const stock = goodAmount(game, from), room = Math.max(0, capacity(game) - goodAmount(game, to))
  const valid = Number.isSafeInteger(amount) && amount > 0
  const received = valid ? Math.floor(amount / rate) : 0
  const reason = !valid ? 'Pozitif bir miktar gir.' : from === to ? 'İki farklı mal seç.' : game.buildings.kara_pazar < 1 ? 'Takas için Kara Pazar kur.' : amount > limit ? `Parti sınırı ${limit.toLocaleString('tr-TR')} birim.` : stock < amount ? 'Vereceğin malın stoğu yetersiz.' : received > room ? 'Alacağın mal için ambarda yer yok.' : received < 1 ? 'Bu miktar karşılığında hiç mal alamazsın.' : null
  const max = from === to || game.buildings.kara_pazar < 1 ? 0 : bestPayment(rate, Math.min(limit, Math.floor(stock)), room)
  return { amount, received, rate, limit, stock, room, reason, max }
}
