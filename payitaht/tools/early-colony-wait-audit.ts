import { COLONY_COST, COLONY_SHIPS, advanceEmpire, buyMerchantShip, colonyBlockers, foundColony, initialEmpire, shipResources, syncShared, type Empire, type IslandId } from '../lib/game/empire'
import { MAX_LEVEL, QUEUE_LIMIT, RESEARCH_IDS, buildReason, capacity, cost, divanSupplyBlocker, execute, freePlotsFor, luxuryCost, merchantBuyPrice, researchReason, tradeCapacity, type Game } from '../lib/game/engine'
import { idleMerchants, shipCargo } from '../lib/game/expeditions'
import { materialForecast } from '../lib/game/material-forecast'
import { botTurn, loginTimes, type Profile } from '../lib/game/pace'

const DAY = 86_400_000
const MODES = ['baseline', 'colony', 'supply', 'reserve', 'skip-queued', 'reserve-and-skip', 'shipment'] as const
type Mode = typeof MODES[number]

function protectedShipment(empire: Empire, at: number) {
  const [from, to] = empire.cities
  if (!to || divanSupplyBlocker(to.game)) return null
  if (empire.shipments.some(s => s.to === to.id && s.resource === 'mermer')) return null
  const quote = materialForecast(to.game, 'divan', 'mermer')
  const reserve = (luxuryCost(from.game, 'divan').mermer ?? 0)
  const amount = Math.floor(Math.min(
    quote.missing, capacity(to.game) - to.game.luxury.mermer, from.game.luxury.mermer - reserve,
    idleMerchants(empire) * shipCargo(from.game), tradeCapacity(from.game),
  ))
  if (!quote.fits || amount < 1 || empire.activeCityId !== from.id) return null
  const sent = shipResources(empire, to.id, 'mermer', amount, at)
  return sent.error ? null : { empire: sent.empire, amount }
}
function earlyColonyAudit(profile: Profile, target: IslandId, mode: Mode) {
  let empire = initialEmpire(0), founded: number | null = null
  const beforeFound = { palace: 0, port: 0, ships: 0, coins: 0, wood: 0 }
  const colony = { logins: 0, upgradeLogins: 0, coins: 0, wood: 0, marble: 0, divanQueued: 0, fullQueue: 0, researchBusy: 0, researchKnowledge: 0, protectedBuys: 0 }
  const cargo = { sent: 0, orders: 0 }
  const trade = { legacyAkce: 0, legacyOrders: 0, queuedOrCappedAkce: 0, declinedOrReduced: 0, protectedAkce: 0 }
  const noteColony = (game: Game) => {
    const needed = cost(game, 'divan')
    colony.logins++
    if (game.buildings.divan < MAX_LEVEL.divan) {
      colony.upgradeLogins++
      colony.coins += Number(game.resources.gold < needed.gold)
      colony.wood += Number(game.resources.wood < needed.wood)
      colony.marble += Number(game.luxury.mermer < (luxuryCost(game, 'divan').mermer ?? 0))
    }
    colony.divanQueued += Number(game.queue.some(order => order.id === 'divan'))
    colony.fullQueue += Number(game.queue.length >= QUEUE_LIMIT)
    colony.researchBusy += Number(!!game.study)
    colony.researchKnowledge += Number(!game.study && RESEARCH_IDS.some(id => researchReason(game, id) === 'Yeterli ilim puanı yok.'))
  }
  for (let day = 0; day < 30; day++) {
    for (const at of loginTimes(profile, day)) {
      empire = advanceEmpire(empire, at)
      const capital = empire.cities[0]
      if (founded === null) {
        beforeFound.palace += Number(capital.game.buildings.saray < 1)
        beforeFound.port += Number(capital.game.buildings.liman < 1)
        beforeFound.ships += Number(idleMerchants(empire) < COLONY_SHIPS)
        beforeFound.coins += Number(capital.game.resources.gold < COLONY_COST.gold)
        beforeFound.wood += Number(capital.game.resources.wood < COLONY_COST.wood)
        while (idleMerchants(empire) < COLONY_SHIPS && empire.cities[0].game.buildings.liman > 0) {
          const purchase = buyMerchantShip(empire, at)
          if (purchase.error) break
          empire = purchase.empire
        }
        if (!colonyBlockers(empire).length) {
          const result = foundColony(empire, target, at)
          if (result.error) throw new Error(result.error)
          empire = result.empire
          founded = day + 1
        }
      }
      if (mode === 'shipment') {
        const sent = protectedShipment(empire, at)
        if (sent) { empire = sent.empire; cargo.sent += sent.amount; cargo.orders++ }
      }
      for (const city of empire.cities) {
        const incoming = mode === 'shipment' && city.id !== empire.cities[0].id
          ? empire.shipments.filter(s => s.to === city.id && s.resource === 'mermer').reduce((sum, s) => sum + s.amount, 0) : 0
        if (city.id === empire.cities[0].id) {
          if (mode !== 'baseline' && founded === null) {
            for (const id of ['divan', 'saray', 'liman'] as const) {
              const game = city.game
              if (game.buildings[id] >= (id === 'divan' ? 3 : 1)) continue
              const plot = id === 'divan' ? undefined : freePlotsFor(game, id)[0]
              if (id !== 'divan' && plot === undefined) continue
              const order = execute(game, { type: 'build', id, plot }, at)
              if (!order.error) city.game = order.game
            }
            if (city.game.buildings.saray > 0 && city.game.buildings.liman > 0 && city.game.research.includes('genisleme')) continue
          }
        } else {
          noteColony(city.game)
          if (mode !== 'baseline' && mode !== 'colony' && incoming === 0) {
            const f = materialForecast(city.game, 'divan', 'mermer')
            if (!divanSupplyBlocker(city.game) && f.fits && f.affordable > 0) {
              const bought = execute(city.game, { type: 'trade', id: 'mermer', side: 'buy', amount: f.affordable, reserveDivan: true }, at)
              if (!bought.error) {
                trade.protectedAkce += city.game.resources.gold - bought.game.resources.gold
                city.game = bought.game
                colony.protectedBuys++
              }
            }
          }
        }
        if (city.id === empire.cities[0].id) city.game = botTurn(city.game, at)
        else {
          const colonyBefore = city.game
          city.game = botTurn(colonyBefore, at, {
            limit: (g, order) => {
              const skipQueued = mode === 'skip-queued' || mode === 'reserve-and-skip'
              const reserveGold = mode === 'reserve' || mode === 'reserve-and-skip'
              const alreadyOrdered = g.queue.some(q => q.id === order.building) || g.buildings[order.building] >= MAX_LEVEL[order.building]
              const reserve = g.buildings.divan < MAX_LEVEL.divan && !g.queue.some(q => q.id === 'divan') ? cost(g, 'divan').gold : 0
              let allowed = order.amount
              if (incoming > 0 && order.resource === 'mermer') allowed = 0
              if (skipQueued && alreadyOrdered) allowed = 0
              if (reserveGold) allowed = Math.min(allowed, Math.max(0, Math.floor((g.resources.gold - reserve) / merchantBuyPrice(g))))
              if (allowed < order.amount) trade.declinedOrReduced++
              return allowed
            },
            bought: (order, paid) => {
              trade.legacyAkce += paid
              trade.legacyOrders++
              if (colonyBefore.queue.some(q => q.id === order.building) || colonyBefore.buildings[order.building] >= MAX_LEVEL[order.building]) trade.queuedOrCappedAkce += paid
            },
          })
        }
        syncShared(empire, at)
      }
    }
  }
  const end = advanceEmpire(empire, 30 * DAY)
  return { profile, target, mode, founded, beforeFound, colony, trade, cargo, capital30: end.cities[0].game.buildings.divan, colony30: end.cities[1]?.game.buildings.divan ?? null, research30: end.cities[0].game.research.length, colonyBlock30: end.cities[1] ? buildReason(end.cities[1].game, 'divan') : null }
}

for (const profile of ['gunde1', 'gunde3', 'aktif'] as const) {
  for (const target of ['akdeniz', 'hisarada'] as const) {
    for (const mode of MODES) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(mode)) continue
      console.log(JSON.stringify(earlyColonyAudit(profile, target, mode)))
    }
  }
}
