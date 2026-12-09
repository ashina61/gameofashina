import { asset } from '@/lib/asset'
import type { IslandId } from './islands'

type PointArt = 'city' | 'rival' | 'mine' | 'forest' | 'kale' | 'koy' | 'korsan'

export function islandPointArt(islandId: IslandId, point: PointArt, fallback: string): string {
  return islandId === 'mercan' ? asset(`/images/game/islands/mercan-points/${point}.webp`) : fallback
}

export function islandDepositName(islandId: IslandId, luxuryName: string): string {
  return islandId === 'mercan' ? `${luxuryName} yatağı` : `${luxuryName} madeni`
}
