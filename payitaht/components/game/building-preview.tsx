'use client'

import { useEffect, useRef } from 'react'
import { BUILDINGS, MAX_LEVEL, type BuildingId, type Game } from '@/lib/game/engine'
import { effectLines } from '@/lib/game/building-info'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { UpgradeDock } from './building-page'
import { BuildingEffects } from './game-panels'
import { GameButton } from './game-button'
import { ChevronRight, X } from './ui-art'

const coreInspectorBuildings = new Set<BuildingId>(['divan', 'konut', 'ambar', 'kereste', 'medrese'])

function CoreBuildingEffects({ game, id, level }: { game: Game; id: BuildingId; level: number }) {
  const now = level > 0 ? effectLines(game, id, level) : []
  const next = level < MAX_LEVEL[id] ? effectLines(game, id, level + 1) : []
  return <section aria-label="Seviye etkisi" className="building-inspector-comparison">
    <p className="building-inspector-levels">{next.length
      ? level > 0 ? `Seviye ${level} → ${level + 1}` : 'Kurulunca · Seviye 1'
      : `Seviye ${level} · Son seviye`}</p>
    <dl>
      {(next.length ? next : now).map((line, i) => <div key={line.label}>
        <dt>{line.label}</dt>
        <dd>{now[i] && next[i]
          ? <><span>{now[i].value}</span><span className="building-inspector-arrow">{' → '}</span><strong>{next[i].value}</strong></>
          : <strong>{line.value}</strong>}</dd>
      </div>)}
    </dl>
  </section>
}

/** Modeless building inspector: the city remains animated and touchable. */
export function BuildingPreview({ game, id, plot, onClose, onDetails, onBuild }: {
  game: Game; id: BuildingId; plot?: number
  onClose: () => void; onDetails: () => void; onBuild: () => void
}) {
  const building = BUILDINGS[id]
  const level = game.buildings[id]
  const core = coreInspectorBuildings.has(id)
  const description = id === 'ambar'
    ? 'Ambar seviyeleri ilerledikçe kaynak başına kapasite ve çevrimdışı üretim süresi artar. Kapasite seviye ile hızlanarak büyür; araştırma ve depo katkıları tabloda hesaba katılır.'
    : building.description
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const previous = document.activeElement
    const close = closeButton.current
    close?.focus({ preventScroll: true })
    return () => {
      // Do not steal focus from another building, navigation, or a detail page.
      if (previous instanceof HTMLElement && previous.isConnected &&
        (document.activeElement === document.body || document.activeElement === close)) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [])
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  const facing = id === 'liman' || id === 'tersane' ? game.coastFacing[id] : undefined
  return <section className={`building-inspector${core ? ' building-inspector-core' : ''}`} data-building={id} data-site={plot} role="dialog" aria-modal="false" aria-labelledby="building-inspector-title">
    <header className="building-inspector-header">
      <div>
        <small>{building.category} · {plot !== undefined ? `Arsa ${plot}` : level ? `Seviye ${level}` : 'Kurulmadı'}</small>
        <h2 id="building-inspector-title">{building.name}</h2>
      </div>
      <button ref={closeButton} type="button" className="building-inspector-close" onClick={onClose} aria-label="Binayı kapat"><X /></button>
    </header>
    <div className="building-inspector-content">
      {core ? <>
        <CoreBuildingEffects game={game} id={id} level={level} />
        <details className="building-inspector-context">
          <summary>Yapı bilgisi</summary>
          <div className="building-inspector-summary">
            {building.art && <img src={cityBuildingImage(id, Math.max(1, level), facing)} alt="" width={112} height={112} decoding="async" />}
            <p>{description}</p>
          </div>
        </details>
      </> : <>
        <div className="building-inspector-summary">
          {building.art && <img src={cityBuildingImage(id, Math.max(1, level), facing)} alt="" width={112} height={112} decoding="async" />}
          <p>{building.description}</p>
        </div>
        {level ? <BuildingEffects game={game} id={id} level={level} max={MAX_LEVEL[id]} /> : <details className="building-inspector-effects">
          <summary>Yapının katkısını incele</summary>
          <BuildingEffects game={game} id={id} level={level} max={MAX_LEVEL[id]} />
        </details>}
      </>}
    </div>
    {core && <UpgradeDock game={game} id={id} onBuild={onBuild} />}
    {plot === undefined && <GameButton variant="ghost" className="building-inspector-details" onClick={onDetails}>
      Yapıyı yönet <ChevronRight aria-hidden="true" />
    </GameButton>}
    {!core && <UpgradeDock game={game} id={id} onBuild={onBuild} />}
  </section>
}
