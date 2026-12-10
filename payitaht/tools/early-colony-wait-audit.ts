import { COLONY_COST, COLONY_SHIPS, advanceEmpire, buyMerchantShip, colonyBlockers, foundColony, initialEmpire, syncShared, type IslandId } from '../lib/game/empire'
import { MAX_LEVEL, QUEUE_LIMIT, RESEARCH_IDS, buildReason, cost, divanSupplyBlocker, execute, freePlotsFor, luxuryCost, researchReason, type Game } from '../lib/game/engine'
import { idleMerchants } from '../lib/game/expeditions'
import { materialForecast } from '../lib/game/material-forecast'
import { botTurn, loginTimes, type Profile } from '../lib/game/pace'

const DAY = 86_400_000
function earlyColonyAudit(profile: Profile, target: IslandId, mode: 'baseline' | 'colony' | 'supply') {
  let empire = initialEmpire(0), founded: number | null = null
  const beforeFound = { palace: 0, port: 0, ships: 0, coins: 0, wood: 0 }
  const colony = { logins: 0, upgradeLogins: 0, coins: 0, wood: 0, marble: 0, divanQueued: 0, fullQueue: 0, researchBusy: 0, researchKnowledge: 0, protectedBuys: 0 }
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
      for (const city of empire.cities) {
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
            if (city.game.buildings.saray > 0 && city.game.buildings.liman > 0) continue
          }
        } else {
          noteColony(city.game)
          if (mode === 'supply') {
            const f = materialForecast(city.game, 'divan', 'mermer')
            if (!divanSupplyBlocker(city.game) && f.fits && f.affordable > 0) {
              const bought = execute(city.game, { type: 'trade', id: 'mermer', side: 'buy', amount: f.affordable, reserveDivan: true }, at)
              if (!bought.error) { city.game = bought.game; colony.protectedBuys++ }
            }
          }
        }
        city.game = botTurn(city.game, at)
        syncShared(empire, at)
      }
    }
  }
  const end = advanceEmpire(empire, 30 * DAY)
  return { profile, target, mode, founded, beforeFound, colony, capital30: end.cities[0].game.buildings.divan, colony30: end.cities[1]?.game.buildings.divan ?? null, research30: end.cities[0].game.research.length, colonyBlock30: end.cities[1] ? buildReason(end.cities[1].game, 'divan') : null }
}

for (const profile of ['gunde1', 'gunde3', 'aktif'] as const) {
  for (const target of ['akdeniz', 'hisarada'] as const) {
    for (const mode of ['baseline', 'colony', 'supply'] as const) console.log(JSON.stringify(earlyColonyAudit(profile, target, mode)))
  }
}
