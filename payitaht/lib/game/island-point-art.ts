import type { IslandId } from './islands'

export function islandDepositName(islandId: IslandId, luxuryName: string): string {
  return islandId === 'mercan' ? 'Kahve terası' : `${luxuryName} madeni`
}

// Mercan is the approved pilot; other islands retain their existing art and copy.
export const MERCAN_WORKPLACES = {
  mine: { art: 'mine-kahve', caption: 'Teraslarda kahve yetiştirilir.' },
  forest: { art: 'forest', caption: 'Oduncular bu açıklıkta kereste hazırlar.' },
} as const
