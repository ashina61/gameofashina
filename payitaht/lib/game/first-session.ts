import { GUIDED_STEPS, OBJECTIVES, UNITS, UNIT_IDS, type BuildingId, type Game, type UnitId } from './engine'
import { usesStandardPace } from './core/standard-pace'

type Step = { title: string; action: string; building?: BuildingId; choosePlot?: boolean }

const STEPS: Record<string, Step> = {
  'first-upgrade': { title: 'Divanhaneyi yükselt', action: 'Divanhaneyi aç', building: 'divan' },
  'first-academy': { title: 'Medreseyi kur', action: 'Arsa seç', building: 'medrese', choosePlot: true },
  'first-worker': { title: 'İlk âlimini ata', action: 'Medreseyi aç' },
  'first-research': { title: 'İlk araştırmanı tamamla', action: 'Araştırmaya git' },
  barracks: { title: 'Kışlayı kur', action: 'Arsa seç', building: 'kisla', choosePlot: true },
  walls: { title: 'Şehir surlarını inşa et', action: 'Surları aç', building: 'surlar' },
  troops: { title: 'Beş kara askeri yetiştir', action: 'Asker eğit' },
  'first-raid': { title: 'Köye ilk seferini gönder', action: 'Adaya git' },
}

const isSoldier = (id: UnitId) => UNITS[id]?.branch === 'kara' && UNITS[id].role !== 'spy'

export function firstSessionStep(game: Game) {
  const index = OBJECTIVES.findIndex(objective => !game.claimed.includes(objective.id))
  if (index < 0 || index >= GUIDED_STEPS) return null

  const objective = OBJECTIVES[index]
  const step = STEPS[objective.id]
  const done = objective.done(game)
  const build = !done && step.building ? game.queue.find(job => job.id === step.building) : undefined
  const study = !done && objective.id === 'first-research' ? game.study : null
  let training
  if (!done && objective.id === 'troops') {
    let soldiers = UNIT_IDS.reduce((total, id) => total + (isSoldier(id) ? game.army[id] : 0), 0)
    for (const job of game.drills) {
      if (!isSoldier(job.id as UnitId)) continue
      soldiers += job.count ?? 0
      if (soldiers >= 5) { training = job; break }
    }
  }

  const job = build ?? study ?? training
  const status = build ? build.start > game.updatedAt ? 'İnşaat sırasında' : 'İnşaat sürüyor'
    : study ? 'Araştırma sürüyor' : training ? 'Eğitim sürüyor' : null
  return { ...step, objective, index, done, job, status }
}

/** Shared presentation for the city's guide and the matching objective card. */
export function firstSessionLabels(step: NonNullable<ReturnType<typeof firstSessionStep>>) {
  return {
    progress: `İlk adımlar · ${step.index + 1}/${GUIDED_STEPS}`,
    status: step.done ? 'Ödül hazır' : step.status ?? 'Sıradaki hedef',
    action: step.done ? 'Ödülü al' : step.job ? 'İncele' : step.action,
  }
}

/** A read-only alternative during the two introductory 1× construction jobs. */
export function openingWaitReward(game: Game, step: ReturnType<typeof firstSessionStep>) {
  if (!usesStandardPace(game) || !step || step.done || !step.job ||
      (step.objective.id !== 'first-upgrade' && step.objective.id !== 'first-academy') ||
      step.job.kind !== 'build' || step.job.start > game.updatedAt || step.job.end <= game.updatedAt) return null
  return step.objective.reward
}
