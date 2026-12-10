'use client'

import { constructionWait } from '@/lib/game/construction-wait'
import type { Game } from '@/lib/game/engine'
import { GameButton } from './game-button'

type WaitAction = 'research' | 'build'
export function ConstructionWait({ game, onAction, showQueueLink = false }: {
  game: Game; onAction?: (target: WaitAction) => void; showQueueLink?: boolean
}) {
  const wait = constructionWait(game)
  if (!wait) return null
  const seconds = wait.remainingSeconds
  const time = seconds >= 3600 ? `${Math.floor(seconds / 3600)} sa ${Math.floor(seconds / 60) % 60} dk`
    : seconds >= 60 ? `${Math.floor(seconds / 60)} dk ${seconds % 60} sn` : `${seconds} sn`
  return <aside className="construction-wait" aria-label="İnşaat bekleme bilgisi">
    <p><strong>İnşaat sırası dolu.</strong> İlk yuva <b>{wait.name}</b> bitince açılır: <time dateTime={`PT${seconds}S`}>{time}</time>.</p>
    {onAction && (wait.canResearch || showQueueLink) && <GameButton variant="outline" size="sm" onClick={() => onAction(wait.canResearch ? 'research' : 'build')}>
      {wait.canResearch ? 'Bu sırada araştırmalara bak' : 'İş sırasını gör'}
    </GameButton>}
  </aside>
}
