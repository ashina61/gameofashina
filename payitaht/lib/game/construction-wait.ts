import { activeJob, BUILDINGS, QUEUE_LIMIT, RESEARCH_IDS, researchReason, type BuildingId, type Game } from './engine'

export function constructionWait(game: Game) {
  const first = activeJob(game)
  if (game.queue.length < QUEUE_LIMIT || !first || first.end <= game.updatedAt) return null
  return {
    name: BUILDINGS[first.id as BuildingId].name,
    remainingSeconds: Math.ceil((first.end - game.updatedAt) / 1000),
    canResearch: !game.study && RESEARCH_IDS.some(id => !researchReason(game, id)),
  }
}
