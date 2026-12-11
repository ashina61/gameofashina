import { capacity, offlineCapHours, rates, RESEARCH, type Game, type ResearchId } from './engine'
import { usesStandardPace } from './core/standard-pace'

/** A passive estimate only: no spending, level-ups, or new assignments. */
export function researchReadout(game: Game, id: ResearchId) {
  const study = RESEARCH[id]
  if (game.research.includes(id) || game.study || game.empire?.studying?.includes(id) ||
      (study.needs && !game.research.includes(study.needs)) || game.buildings.medrese < study.required) return null
  return researchPointReadout(game, study.cost)
}

export function researchPointReadout(game: Game, cost: number) {
  const missing = Math.max(0, cost - game.resources.knowledge)
  if (!missing) return null
  const limit = capacity(game)
  if (cost > limit) return { kind: 'storage', limit } as const
  const rate = rates(game).knowledge
  if (rate <= 0) return { kind: 'scholars' } as const
  const minutes = Math.ceil(missing / rate)
  return { kind: 'estimate', minutes, limited: !usesStandardPace(game) && minutes > offlineCapHours(game) * 60 } as const
}
