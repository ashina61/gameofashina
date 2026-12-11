import { battle, battleAmmoRules, type BattleResult, type Troops } from './battle'
import { UNITS, UNIT_IDS, type UnitId } from './engine'
import { activeCity, type Empire } from './empire'
import { targetCheck } from './missions/dispatch'
import { multipliers, only } from './missions/resolve'
import { availableUnits, hasTroops, liveBattleAt, RAID_UNITS, transportsNeeded, WARSHIPS, type Report, type SpyType } from './missions/world'
import { rivalAttackMul } from './rivals'

export const FORECAST_INTEL_MAX_AGE = 60 * 60_000
const unitByName = new Map(UNIT_IDS.map(id => [UNITS[id].name, id]))
function readTroops(line: string | undefined, label: string, allowed: readonly UnitId[]): Troops | null {
  if (!line?.startsWith(label) || !line.endsWith('.')) return null
  const rest = line.slice(label.length, -1)
  if (rest === 'yok') return {}
  const troops: Troops = {}
  for (const part of rest.split(', ')) {
    const match = part.match(/^(\d+) (.+)$/)
    const id = match && unitByName.get(match[2])
    const n = match ? Number(match[1]) : 0
    if (!id || !allowed.includes(id) || troops[id] !== undefined || !Number.isSafeInteger(n) || n < 1 || n > 100_000) return null
    troops[id] = n
  }
  return troops
}
const sum = (troops: Troops) => Object.values(troops).reduce((a, b) => a + b, 0)
const stage = (result: BattleResult) => ({ win: result.winner === 'attacker', lost: sum(result.attackerLost) })

/** Same game engine, but only intelligence actually disclosed to the departure city can inform it. */
export function raidForecast(empire: Empire, targetId: string, picked: Troops, now: number) {
  const land = only(picked, RAID_UNITS)
  if (!hasTroops(land)) return { state: 'pick' } as const
  if (liveBattleAt(empire, targetId)) return { state: 'blocked', reason: 'Süren savaşa takviye katılabilir; kayıp tahmini verilemez.' } as const
  const check = targetCheck(empire, targetId, 'raid', now)
  if ('error' in check) return { state: 'blocked', reason: check.error! } as const
  const { city, npc } = check
  const overseas = npc.islandId !== city.islandId
  const free = availableUnits(empire, activeCity(empire).id)
  const fleet = only(picked, WARSHIPS)
  if (Object.entries({ ...land, ...fleet }).some(([id, n]) => !Number.isSafeInteger(n) || n > free[id as UnitId])) {
    return { state: 'blocked', reason: 'Seçimde artık boşta olmayan birlik var.' } as const
  }
  if (overseas && transportsNeeded(picked) > free.nakliye) {
    return { state: 'blocked', reason: 'Seçilen birliklere yetecek boş nakliye gemisi yok.' } as const
  }
  const reports = (empire.reports ?? []).filter(r => r.kind === 'spy' && r.success && r.cityId === city.id && r.npcId === targetId)
  const recent = (type: SpyType): Report | undefined => {
    const known = reports.filter(r => r.intel === type).sort((a,b) => b.time - a.time)[0]
    if (!known || !Number.isFinite(known.time) || known.time > now || now - known.time > FORECAST_INTEL_MAX_AGE ||
      !known.lines.some(line => line.startsWith(`Seviye ${npc.level} `))) return
    return known
  }
  const garrisonReport = recent('garnizon'), wallReport = recent('sur'), fleetReport = overseas ? recent('donanma') : undefined
  const garrison = readTroops(garrisonReport?.lines.find(line=>line.startsWith('Garnizon: ')), 'Garnizon: ', RAID_UNITS)
  const wallLine = wallReport?.lines.find(line => /^Sur(?:: seviye \d+, can | canı )\d+\.$/.test(line))
  const wall = wallLine ? Number(wallLine.match(/(\d+)\.$/)?.[1]) : NaN
  const defense = wallReport?.lines.map(line => line.match(/^Toplam savunma (\d+)\.$/)).find(Boolean)
  const navy = overseas ? readTroops(fleetReport?.lines.find(line=>line.startsWith('Donanma: ')), 'Donanma: ', WARSHIPS) : {}
  const missing = [!garrison && 'Garnizon', !Number.isSafeInteger(wall) && 'Sur', !navy && 'Donanma'].filter(Boolean)
  if (!garrison || !Number.isSafeInteger(wall) || !navy) return { state:'intel', missing, outdated: reports.length > 0 } as const
  const oldest = Math.min(garrisonReport!.time, wallReport!.time, ...(fleetReport ? [fleetReport.time] : []))
  // Their multiplier is a function of the public target level; troops and wall are not read from the target.
  const mul = rivalAttackMul(npc.level)
  const defendedFleet = overseas && hasTroops(navy) && !(empire.missions ?? []).some(m => m.npcId === targetId && m.kind === 'blockade' && m.stationed)
  const sea = !defendedFleet ? null : !hasTroops(fleet) ? { win: false, lost: 0 } : stage(battle(
    { troops:fleet, ...multipliers(city.game, fleet, 'deniz'), ...battleAmmoRules(city.game) },
    { troops:navy, attackMul:mul, defenseMul:mul, fieldLevel:npc.field, naval:true },
  ))
  const ground = sea && !sea.win ? null : stage(battle(
    { troops:land, ...multipliers(city.game, land, 'kara'), ...battleAmmoRules(city.game) },
    { troops:garrison, attackMul:mul, defenseMul:mul, fieldLevel:npc.field, wall },
  ))
  return { state: 'estimate', ground, sea, oldest, defense: defense ? Number(defense[1]) : null, noEscort: defendedFleet && !hasTroops(fleet) } as const
}
