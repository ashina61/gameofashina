/** Divanhane blockers on real simulated logins. Does not change production or game state. */
import { advance, buildReason, cost, initialGame, luxuryCost, QUEUE_LIMIT, RESEARCH_IDS, researchReason } from './engine'
import { botTurn, loginTimes, type Profile } from './pace'

const HOUR = 3_600_000
const idleMs = (from: number, to: number, busyUntil = from) => Math.max(0, to - Math.max(from, busyUntil))

export function paceAudit(profile: Profile, days = 30, targetLevel = 20) {
  let played = initialGame(0)
  const tally = { logins: 0, ready: 0, woodShort: 0, coinsShort: 0, marbleShort: 0,
    divanQueued: 0, constructionFull: 0, researchBusy: 0, researchKnowledgeShort: 0,
    constructionIdleHours: 0, researchIdleHours: 0 }
  let constructionIdle = 0, researchIdle = 0
  for (let day = 0; day < days; day++) {
    for (const at of loginTimes(profile, day)) {
      const before = advance(played, at)
      if (before.buildings.divan >= targetLevel) return tally
      tally.logins++
      const c = cost(before, 'divan'), marble = luxuryCost(before,'divan').mermer ?? 0
      tally.woodShort += Number(before.resources.wood < c.wood)
      tally.coinsShort += Number(before.resources.gold < c.gold)
      tally.marbleShort += Number(before.luxury.mermer < marble)
      tally.divanQueued += Number(before.queue.some(j => j.id === 'divan'))
      tally.constructionFull += Number(before.queue.length >= QUEUE_LIMIT)
      tally.researchBusy += Number(!!before.study)
      tally.researchKnowledgeShort += Number(!before.study && RESEARCH_IDS.some(id => researchReason(before, id) === 'Yeterli ilim puanı yok.'))
      tally.ready += Number(!buildReason(before, 'divan'))
      constructionIdle += idleMs(played.updatedAt, at, played.queue.at(-1)?.end)
      researchIdle += idleMs(played.updatedAt, at, played.study?.end)
      tally.constructionIdleHours = constructionIdle / HOUR
      tally.researchIdleHours = researchIdle / HOUR
      played = botTurn(played, at)
    }
  }
  return tally
}
