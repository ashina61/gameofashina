import type { BuildingId, Game } from './types'

export type ProgressionPace = 'standard-1x'
/** Luxury-site capacity is a Payitaht curve, not the sawmill table. */
export function standardIslandSlots(level: number) {
  const early = [0, 30, 40, 52, 66]
  return early[level] ?? Math.round(66 * 1.19 ** (Math.min(level, 20) - 4))
}

// Gameforge 13.0.0 FAQ, Sawmill – Forest, new columns (level 1 through 25).
// These are published reference values; current in-game values can differ.
const FOREST_1X = {
  workers: [30, 40, 52, 66, 81, 97, 115, 134, 154, 174, 196, 218, 241, 264, 289, 314, 340, 366, 393, 420, 449, 477, 506, 536, 566],
  wood: [0, 499, 906, 1463, 2216, 3220, 4550, 6299, 8582, 11550, 15388, 20333, 26679, 34799, 45159, 58342, 75080, 96286, 123100, 156945, 199595, 253260, 320690, 405305, 511358],
  seconds: [0, 1457, 2056, 2742, 3524, 4412, 5420, 6558, 7843, 9289, 10915, 12737, 14779, 17062, 19611, 22454, 25621, 29146, 33063, 37413, 42240, 47590, 53516, 60075, 67328],
} as const
export function standardForestLevel(level: number) {
  const i = Math.max(0, Math.min(Math.floor(level) - 1, FOREST_1X.wood.length - 1))
  return { workers: FOREST_1X.workers[i], wood: FOREST_1X.wood[i], seconds: FOREST_1X.seconds[i] }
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
  marketGoldPerWorkerHour: 1,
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
  kereste: 0.67, konut: 0.7, carsi: 0.76, simyahane: 0.88,
  kisla: 0.9, surlar: 1.08, tersane: 1.05,
}
// Gameforge normal-server example: level 1–7. Above 7 these are Payitaht extrapolations.
const PORT_SECONDS = [120,1386,1821,2321,2895,3557,4318] as const
const PORT_LOADING = [30,60,93,129,169,213,261] as const
export function standardPortLoading(level: number) {
  const i = Math.max(0, level - 1)
  if (i < PORT_LOADING.length) return PORT_LOADING[i]
  const more = i - (PORT_LOADING.length - 1)
  return 261 + 48 * more + 2 * more * (more + 1)
}
export const standardSailingMs = (distance: number, factor = 1) => Math.round((6 + distance * 3) * 60_000 * factor)

export function standardBuildSeconds(id: BuildingId, currentLevel: number) {
  if (id === 'divan') return standardTownUpgrade(currentLevel).seconds
  if (id === 'liman') return PORT_SECONDS[currentLevel] ?? Math.round(4318 * 1.20 ** (currentLevel - 6))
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
