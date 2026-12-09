'use client'

import { capacity, forestCapacity, forestProduction, formatRate, LUXURY_NAMES, luxuryProduction, mineCapacity } from '@/lib/game/engine'
import { islandDepositName } from '@/lib/game/island-point-art'
import { ISLANDS, type IslandId } from '@/lib/game/islands'
import type { Empire } from '@/lib/game/empire'
import { t } from '@/lib/i18n/tr'
import { BottomSheet } from './bottom-sheet'
import { GameButton } from './game-button'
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
  const stock = game ? mine ? game.luxury[game.mine.specialty] : game.resources.wood : 0
  return <BottomSheet label={name} onClose={onClose} modeless className="bp-atlas bp-royal map-inspection">
    <header className="bp-bar">
      <div className="bp-title"><h1>{name}</h1></div>
      <button type="button" className="bp-back bp-close" onClick={onClose} aria-label={t.action.close}><X /></button>
    </header>
    <div className="bp-scroll wm-sheet">
      <p>{island.name} · {city?.name ?? 'Henüz kolonin yok'}</p>
      <dl className="wm-decision">
        <div><dt>Üretilen mal</dt><dd>{mine ? LUXURY_NAMES[island.luxury] : 'Kereste'}</dd></div>
        {game && <>
          <div><dt>Seviye</dt><dd>{mine ? game.mine.level : game.forest.level}</dd></div>
          <div><dt>Çalışan / kapasite</dt><dd>{mine ? `${game.mine.miners} / ${mineCapacity(game)}` : `${game.forest.workers} / ${forestCapacity(game)}`}</dd></div>
          <div><dt>{mine ? 'Üretim / dk' : 'Temel üretim / dk'}</dt><dd>{formatRate(mine ? luxuryProduction(game)[game.mine.specialty] : forestProduction(game))}</dd></div>
        </>}
      </dl>
      {game && stock >= capacity(game) && <p>Ambar dolu; yeni üretime yer açmalısın.</p>}
      {game && !mine && <p>Orman hızı şehir bonuslarından önceki temel üretimdir.</p>}
      <p>{city ? 'İşçi atamasını ve geliştirmeyi bu kaynağın yönetiminden düzenle. İşlem için ilgili şehrine geçilir.' : 'Bu kaynağı işletmek için önce bu adaya koloni kurmalısın. Koloni bedelini ve eksik şartları inceleyebilirsin.'}</p>
      <GameButton onClick={() => { onClose(); if (city) onManage(city.id); else onColony(islandId) }}>
        {city ? mine ? 'Madeni yönet' : 'Ormanı yönet' : 'Koloni şartlarını gör'}
      </GameButton>
    </div>
  </BottomSheet>
}
