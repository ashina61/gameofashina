import type { IslandId } from './islands'

export function islandDepositName(islandId: IslandId, luxuryName: string): string {
  return islandId === 'mercan' ? `${luxuryName} yatağı` : `${luxuryName} madeni`
}
