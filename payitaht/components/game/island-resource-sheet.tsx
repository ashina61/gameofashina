'use client'

import { LUXURY_NAMES } from '@/lib/game/engine'
import { islandDepositName } from '@/lib/game/island-point-art'
import { ISLANDS, type IslandId } from '@/lib/game/islands'
import type { Empire } from '@/lib/game/empire'
import { t } from '@/lib/i18n/tr'
import { BottomSheet } from './bottom-sheet'
import { GameButton } from './game-button'
import { MapResourceReadout } from './map-resource-readout'
import { X } from './ui-art'

export function IslandResourceSheet({ empire, islandId, resource, onClose, onManage, onColony }: {
  empire: Empire; islandId: IslandId; resource: 'mine' | 'forest'
  onClose: () => void; onManage: (cityId: string) => void; onColony: (id: IslandId) => void
}) {
  const island = ISLANDS.find(i => i.id === islandId)!
  const city = empire.cities.find(c => c.islandId === islandId)
  const mine = resource === 'mine'
  const name = mine ? islandDepositName(islandId, LUXURY_NAMES[island.luxury]) : 'Ada ormanı'
  const game = city?.game
  return <BottomSheet label={name} onClose={onClose} modeless mapFocus className="bp-atlas bp-royal map-inspection">
    <header className="bp-bar">
      <div className="bp-title"><h1>{name}</h1></div>
      <button type="button" className="bp-back bp-close" onClick={onClose} aria-label={t.action.close}><X /></button>
    </header>
    <div className="bp-scroll wm-sheet">
      <p>{island.name} · {city?.name ?? 'Henüz kolonin yok'}</p>
      <dl className="wm-decision">
        <div><dt>Üretilen mal</dt><dd>{mine ? LUXURY_NAMES[island.luxury] : 'Kereste'}</dd></div>
        {game && <div><dt>Seviye</dt><dd>{mine ? game.mine.level : game.forest.level}</dd></div>}
      </dl>
      {game && <MapResourceReadout game={game} resource={resource} />}
      {game && !mine && <p>Orman hızı şehir bonuslarından önceki temel üretimdir.</p>}
      <p>{city ? 'İşçi atamasını ve geliştirmeyi bu kaynağın yönetiminden düzenle. İşlem için ilgili şehrine geçilir.' : 'Bu kaynağı işletmek için önce bu adaya koloni kurmalısın. Koloni bedelini ve eksik şartları inceleyebilirsin.'}</p>
      <GameButton onClick={() => { onClose(); if (city) onManage(city.id); else onColony(islandId) }}>
        {city ? mine ? 'Madeni yönet' : 'Ormanı yönet' : 'Koloni şartlarını gör'}
      </GameButton>
    </div>
  </BottomSheet>
}
