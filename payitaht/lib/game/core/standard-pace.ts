import type { BuildingId, Game } from './types'

export type ProgressionPace = 'standard-1x'
/** Early official sawmill capacity anchors; higher values use a smooth solo-world approximation. */
export function standardIslandSlots(level: number) {
  const early = [0, 30, 40, 52, 66]
  return early[level] ?? Math.round(66 * 1.19 ** (Math.min(level, 20) - 4))
}

export const usesStandardPace = (game: Pick<Game, 'progressionPace'>) => game.progressionPace === 'standard-1x'

/** Engine rates are per minute; this adapter only changes the display unit. */
export function displayRateBasis(game: Pick<Game, 'progressionPace'>) {
  return usesStandardPace(game)
    ? { factor: 60, unit: 'saat', period: 'saatte' } as const
    : { factor: 1, unit: 'dk', period: 'dakikada' } as const
}

/** Realm baseline (no speed-world, premium or temporary bonus). */
export const STANDARD = {
  woodPerWorkerHour: 1,
  luxuryPerMinerHour: 1,
  researchPerScholarHour: 1,
  goldPerIdleHour: 3,
  scholarMaintenanceHour: 6,
} as const

/**
 * Town Hall, Gameforge Infinite Horizons Milestone 2. Each entry is destination
 * level minus one: [wood, marble, construction seconds], before modifiers.
 * Payitaht's separate Akçe budget is retained.
 */
const TOWN = [
  [0,0,0],[119,0,458],[249,0,698],[423,0,998],[652,267,1371],[953,445,1832],
  [1343,689,2397],[1847,1023,3086],[2493,1475,3924],[3317,2085,4938],
  [4364,2904,6162],[5689,3997,7633],[7360,5450,9399],[9462,7377,11511],
  [12099,9922,14033],[15397,13276,17038],[19515,17685,20611],[24645,23467,24853],
  [31025,31033,29882],[38944,40916,35833],[48759,53802,42867],[60907,70578,51171],
  [75921,92385,60962],[94454,120693,72493],[117304,157393,86060],[145447,204916,102008],
  [180072,266385,120736],[222631,345810,142711],[274896,448337,168475],
  [339024,580563,198657],[417644,750942,233990],[513958,970305,275325],
] as const

export function standardTownUpgrade(currentLevel: number) {
  const [wood, marble, seconds] = TOWN[Math.max(0, Math.min(currentLevel, TOWN.length - 1))]
  return { wood, marble, seconds }
}

/** Shared time scale for Payitaht-only buildings, not an Ikariam fact table. */
const SCALE: Partial<Record<BuildingId, number>> = {
  medrese: 1.65, saray: 1.20, valilik: 1.20, ambar: 0.72, depo: 0.88,
  kereste: 0.67, konut: 0.7, carsi: 0.76, liman: 0.73, simyahane: 0.88,
  kisla: 0.9, surlar: 1.08, tersane: 1.05,
}
export function standardBuildSeconds(id: BuildingId, currentLevel: number) {
  if (id === 'divan') return standardTownUpgrade(currentLevel).seconds
  if (id === 'saray' || id === 'valilik') {
    const first = [120, 360, 675, 1250, 2230]
    return first[currentLevel] ?? Math.round(2230 * 1.45 ** (currentLevel - 4))
  }
  const seconds = currentLevel === 0 ? 75 : standardTownUpgrade(currentLevel).seconds *
    (currentLevel > 31 ? 1.17 ** (currentLevel - 31) : 1)
  return Math.round(seconds * (SCALE[id] ?? 0.86))
}

/** A build flag enables only the separate QA candidate, never the existing live build. */
export function newSettlementPace(): ProgressionPace | undefined {
  return process.env.NEXT_PUBLIC_PAYITAHT_STANDARD_1X === '1' ? 'standard-1x' : undefined
}
