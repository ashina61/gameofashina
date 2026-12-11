/** Repeatable tenable expansion paths, using the same commands as the live game. */
import { ISLANDS, advanceEmpire, buyMerchantShip, colonyBlockers, foundColony, initialEmpire, nextColonyCost, syncShared } from '../lib/game/empire'
import { setPace } from '../lib/game/ai'
import { idleMerchants } from '../lib/game/expeditions'
import { execute, freePlotsFor, researchReason, type BuildingId } from '../lib/game/engine'
import { botTurn, loginTimes, type Profile } from '../lib/game/pace'

const profiles: Profile[] = ['aktif', 'gunde3', 'gunde1']
for (const worldPace of ['normal', 'sakin'] as const) for (const profile of profiles) {
  let empire = setPace(initialEmpire(0), worldPace, 0).empire
  const achieved: Record<string, number> = {}
  const slipped: Array<{ day: number; error: string }> = []
  const targets = ISLANDS.map(island => island.id).filter(id => id !== empire.cities[0].islandId).slice(0, 11)
  for (let day = 0; day < 30; day++) for (const at of loginTimes(profile, day)) {
    empire = advanceEmpire(empire, at)
    const cap = empire.cities[0]
    if (cap.game.research.includes('genisleme')) achieved.expansion ??= day + 1
    const site = targets[empire.cities.length - 1]
    if (site && !colonyBlockers(empire).length) {
      const result = foundColony(empire, site, at)
      empire = result.empire
      if (result.error) slipped.push({ day: day + 1, error: result.error })
      else {
        empire.activeCityId = cap.id
        achieved['koloni-' + (empire.cities.length - 1)] = day + 1
      }
    }
    if (site && idleMerchants(empire) < 3 && empire.cities[0].game.buildings.liman > 0) {
      const bought = buyMerchantShip(empire, at)
      if (!bought.error) empire = bought.empire
    }
    const next = empire.cities[0]
    const attempt = (id: BuildingId, level: number) => {
      if (next.game.buildings[id] >= level) return
      const plot = next.game.buildings[id] === 0 ? freePlotsFor(next.game, id)[0] : undefined
      const result = execute(next.game, { type: 'build', id, plot }, at)
      if (!result.error) next.game = result.game
    }
    attempt('divan', 5)
    attempt('medrese', 3)
    attempt('liman', 1)
    attempt('saray', Math.min(empire.cities.length, targets.length))
    for (const id of ['pusula', 'genisleme'] as const) {
      if (researchReason(next.game, id)) continue
      next.game = execute(next.game, { type: 'research', id }, at).game
      break
    }
    const budget = nextColonyCost(empire)
    const shouldSave = site && next.game.research.includes('genisleme') && next.game.buildings.saray >= empire.cities.length &&
      idleMerchants(empire) >= 3 && (next.game.resources.gold < budget.gold || next.game.resources.wood < budget.wood)
    if (!shouldSave) next.game = botTurn(next.game, at)
    syncShared(empire, at)
  }
  const firstWeek = Object.entries(achieved).filter(([id,day]) => id.startsWith('koloni-') && day <= 7).length
  console.log(JSON.stringify({ worldPace, profile, achieved, firstWeek, slipped, divan30: empire.cities[0].game.buildings.divan, next: colonyBlockers(empire) }))
}
