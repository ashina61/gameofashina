'use client'

import { ChevronRight, Gift, Hammer, ScrollText } from './ui-art'
import { flyGoods } from '@/lib/fx'
import { BUILDINGS, OBJECTIVES, formatNumber, timeLeft, type BuildingId, type Game } from '@/lib/game/engine'
import { firstSessionLabels, firstSessionStep, openingWaitReward } from '@/lib/game/first-session'
import { t } from '@/lib/i18n/tr'

export function QuestChip({ game, onOpen, onGo, onClaim, onExplore, placement, onCancelPlacement }: {
  game: Game
  onOpen: () => void
  onExplore?: () => void
  onGo: (id: string) => void
  onClaim: (id: string) => void
  placement: BuildingId | null
  onCancelPlacement: () => void
}) {
  const next = OBJECTIVES.find(objective => !game.claimed.includes(objective.id))
  if (!next) return null
  const guided = firstSessionStep(game)
  const done = next.done(game)
  const labels = guided && firstSessionLabels(guided)
  const title = placement ? `${BUILDINGS[placement].name} için arsa seç` : guided?.title ?? next.description
  const caption = placement ? 'Haritadaki işaretli arsalardan birine dokun.'
    : done ? `Tamamlandı · +${next.reward} akçe`
    : guided?.status ?? labels?.progress ?? next.title
  const waitPay = !placement && onExplore ? openingWaitReward(game, guided) : null
  const action = waitPay !== null ? 'Adayı gör' : placement ? t.action.cancel : labels?.action ?? (done ? 'Ödülü al' : 'Göreve git')
  const Icon = placement ? Hammer : done ? Gift : ScrollText

  return <aside className={`quest-chip${guided ? ' is-guided' : ''}${done ? ' is-done' : ''}${waitPay !== null ? ' is-exploring-wait' : ''}${placement ? ' is-placing' : ''}`} aria-label="Sıradaki hedef">
    <button type="button" className="quest-chip-main" onClick={waitPay !== null ? () => onGo(next.id) : onOpen} aria-label={waitPay !== null ? `${title}. İnşaatı incele` : `${title}. Görev defterini aç`}>
      <span className="quest-chip-icon" aria-hidden="true"><Icon /></span>
      <span className="quest-chip-text">
        <strong>{title}</strong>
        <small>{caption}{guided?.job && <> · <time>{timeLeft(guided.job, game.updatedAt)}</time></>}</small>
        {waitPay !== null && <small className="quest-pending-reward">Bitince ödül: {formatNumber(waitPay)} akçe</small>}
      </span>
    </button>
    <button type="button" className="quest-chip-go" onClick={event => {
      if (placement) onCancelPlacement()
      else if (waitPay !== null) onExplore?.()
      else if (done) { flyGoods(event.currentTarget, { gold: next.reward }); onClaim(next.id) }
      else onGo(next.id)
    }}>
      {action}{!placement && !done && <ChevronRight aria-hidden="true" />}
    </button>
  </aside>
}
