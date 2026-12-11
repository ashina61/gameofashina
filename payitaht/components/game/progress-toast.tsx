'use client'

import { toast } from 'sonner'
import { play } from '@/lib/sfx'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { BUILDINGS, type BuildingId } from '@/lib/game/engine'
import { ApprovedArt } from './approved-court-art'

type ProgressEvent = { kind: 'build'; id: BuildingId; level: number } | { kind: 'achievement'; title: string }

/** Shares the ordinary toast stack; only the decorative seal moves, never the layout. */
export function showProgress(event: ProgressEvent) {
  const build = event.kind === 'build'
  const message = build ? `${BUILDINGS[event.id].name} tamamlandı · Seviye ${event.level}` : `Nişan kazanıldı · ${event.title}`
  play(build ? 'fanfare' : 'coin')
  toast.success(message, {
    id: message,
    className: 'game-progress-toast',
    icon: <span aria-hidden="true" className="game-progress-seal" data-progress={event.kind}>
      {build ? <img alt="" src={cityBuildingImage(event.id, event.level)} width={24} height={24} /> : <ApprovedArt name="laurel" />}
    </span>,
  })
}
