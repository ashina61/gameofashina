'use client'

import { LUXURY_NAMES } from '@/lib/game/engine'
import { asset } from '@/lib/asset'
import { islandDepositName, MERCAN_WORKPLACES } from '@/lib/game/island-point-art'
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
  const workplace = islandId === 'mercan' ? MERCAN_WORKPLACES[resource] : undefined
  const game = city?.game
  return <BottomSheet label={name} onClose={onClose} modeless mapFocus className="bp-atlas bp-royal map-inspection">
    <header className="bp-bar">
      <div className="bp-title"><h1>{name}</h1></div>
      <button type="button" className="bp-back bp-close" onClick={onClose} aria-label={t.action.close}><X /></button>
    </header>
    <div className="bp-scroll wm-sheet">
      <p>{island.name} · {city?.name ?? 'Henüz kolonin yok'}</p>
      {workplace && <figure className="island-workplace-portrait">
        <img src={asset(`/images/game/ui/island/${workplace.art}.webp`)} alt="" width={960} height={320} />
        <figcaption>{workplace.caption}</figcaption>
      </figure>}
      <dl className="wm-decision">
        <div><dt>Üretilen mal</dt><dd>{mine ? LUXURY_NAMES[island.luxury] : 'Kereste'}</dd></div>
        {game && <div><dt>Seviye</dt><dd>{mine ? game.mine.level : game.forest.level}</dd></div>}
      </dl>
      {game && <MapResourceReadout game={game} resource={resource} terrace={islandId === 'mercan' && mine} />}
      {game && !mine && <p>Orman hızı şehir bonuslarından önceki temel üretimdir.</p>}
      <p>{city ? 'İşçi atamasını ve geliştirmeyi bu kaynağın yönetiminden düzenle. İşlem için ilgili şehrine geçilir.' : 'Bu kaynağı işletmek için önce bu adaya koloni kurmalısın. Koloni bedelini ve eksik şartları inceleyebilirsin.'}</p>
      <GameButton onClick={() => { onClose(); if (city) onManage(city.id); else onColony(islandId) }}>
        {city ? mine ? (workplace ? 'Kahve terasını yönet' : 'Madeni yönet') : 'Ormanı yönet' : 'Koloni şartlarını gör'}
      </GameButton>
    </div>
  </BottomSheet>
}
