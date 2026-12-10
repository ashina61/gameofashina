'use client'

import { constructionWait } from '@/lib/game/construction-wait'
import { durationText, type Game } from '@/lib/game/engine'
import { GameButton } from './game-button'

type WaitAction = 'research' | 'build'
export function ConstructionWait({ game, onAction, showQueueLink = false }: {
  game: Game; onAction?: (target: WaitAction) => void; showQueueLink?: boolean
}) {
  const wait = constructionWait(game)
  if (!wait) return null
  const seconds = wait.remainingSeconds
  return <aside className="construction-wait" aria-label="İnşaat bekleme bilgisi">
    <p><strong>İnşaat sırası dolu.</strong> İlk yuva <b>{wait.name}</b> bitince açılır: <time dateTime={`PT${seconds}S`}>{durationText(seconds)}</time>.</p>
    {onAction && (wait.canResearch || showQueueLink) && <GameButton variant="outline" size="sm" onClick={() => onAction(wait.canResearch ? 'research' : 'build')}>
      {wait.canResearch ? 'Bu sırada araştırmalara bak' : 'İş sırasını gör'}
    </GameButton>}
  </aside>
}
