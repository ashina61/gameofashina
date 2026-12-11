/**
 * GÜNLÜK GÖREVLER VE GİRİŞ ÖDÜLÜ (Ikariam'ın günlük görevleri ve günlük giriş bonusu).
 *
 * Her gün (UTC) görev havuzundan üç görev seçilir; ilerleme, günün başındaki
 * sayaçlarla bugünkü sayaçların farkıdır. Giriş ödülü art arda gelinen gün
 * sayısıyla büyür (en fazla 7 gün).
 */
import { RESEARCH, RESEARCH_IDS, UNITS, UNIT_IDS, capacity, logEvent, type Resource } from './engine'
import { activeCity, type Empire } from './empire'
import { usesStandardPace } from './core/standard-pace'
import { forestDonationQuote } from './core/types'

export const usesStandardGoals = (empire: Empire) => usesStandardPace(empire.cities[0].game)

export type Counters = {
  builds: number; trained: number; researched: number; donated: number
  raids: number; spies: number; piracy: number; shipments: number
}
export type Daily = { day: string; base: Counters; tasks: string[]; claimed: string[]; streak: number; loginDay: string }
export type DailyTask = { id: string; text: string; key: keyof Counters; need: number; reward: Partial<Record<Resource, number>> }

export const DAILY_TASKS: DailyTask[] = [
  { id: 'build2', text: '2 bina yükseltmesini tamamla', key: 'builds', need: 2, reward: { gold: 500, wood: 300 } },
  { id: 'build4', text: '4 bina yükseltmesini tamamla', key: 'builds', need: 4, reward: { gold: 900, wood: 500 } },
  { id: 'train20', text: '20 birlik yetiştir', key: 'trained', need: 20, reward: { gold: 700 } },
  { id: 'research1', text: 'Bir araştırmayı tamamla', key: 'researched', need: 1, reward: { knowledge: 150, gold: 300 } },
  { id: 'donate500', text: 'Adaya 500 kereste bağışla (maden, orman ya da harika)', key: 'donated', need: 500, reward: { gold: 600 } },
  { id: 'raid1', text: 'Bir seferi zaferle bitir', key: 'raids', need: 1, reward: { gold: 800, wood: 400 } },
  { id: 'spy1', text: 'Bir casus görevi gönder', key: 'spies', need: 1, reward: { gold: 400 } },
  { id: 'piracy1', text: 'Bir korsan seferinde gemi ele geçir', key: 'piracy', need: 1, reward: { gold: 900 } },
  { id: 'ship1', text: 'Şehirlerin arasında bir nakliye gönder', key: 'shipments', need: 1, reward: { wood: 500, gold: 300 } },
  // Standard-world tasks keep rewards useful without skipping research or refunding the wood donated.
  { id: 'build2-1x', text: 'Şehirlerinde iki inşaat tamamla', key: 'builds', need: 2, reward: { gold: 300, wood: 80 } },
  { id: 'forest100', text: 'Ada ormanına 100 kereste bağışla', key: 'donated', need: 100, reward: { gold: 150 } },
  { id: 'study1', text: 'Medresede bir araştırmayı tamamla', key: 'researched', need: 1, reward: { gold: 300 } },
]

const STANDARD_DAILY_IDS = ['build2-1x', 'train20', 'study1', 'forest100', 'raid1', 'spy1', 'piracy1', 'ship1']
const NEW_DAILY_IDS = ['build2-1x', 'forest100', 'study1']

export const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10)
const prevDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)

export function counters(empire: Empire): Counters {
  const out: Counters = { builds: 0, trained: 0, researched: 0, donated: 0, raids: 0, spies: 0, piracy: 0, shipments: 0 }
  for (const c of empire.cities) {
    out.builds += c.game.stats.builds; out.trained += c.game.stats.trained
    out.researched += c.game.stats.researched; out.donated += c.game.stats.donated
  }
  const e = empire.stats ?? { raids: 0, spies: 0, piracy: 0, shipments: 0 }
  out.raids = e.raids; out.spies = e.spies; out.piracy = e.piracy; out.shipments = e.shipments
  return out
}
export function dailyTaskAvailable(empire: Empire, task: DailyTask) {
  const games = empire.cities.map(city => city.game)
  const canTrain = (branch: 'kara' | 'deniz') => games.some(game => UNIT_IDS.some(id => {
    const unit = UNITS[id]
    return unit.branch === branch && unit.role !== 'spy' && unit.role !== 'transport'
      && game.buildings[unit.home] >= unit.level && (!unit.tech || game.research.includes(unit.tech))
  }))
  if (task.id === 'forest100') return games.some(game => forestDonationQuote(game, task.need) >= task.need)
  if (usesStandardGoals(empire)) {
    if (task.key === 'spies') return games.some(game => game.army.casus > 0 || game.drills.some(job => job.id === 'casus'))
    if (task.key === 'shipments') return empire.cities.length >= 2 && games.some(game => game.army.nakliye > 0) && games.some(game => game.buildings.liman >= 1)
  }
  switch (task.key) {
    case 'trained': return canTrain('kara') || canTrain('deniz')
    case 'researched': return games.some(game => RESEARCH_IDS.some(id => {
      const research = RESEARCH[id]
      return !game.research.includes(id) && game.buildings.medrese >= research.required
        && (!research.needs || game.research.includes(research.needs))
    }))
    case 'raids': return canTrain('kara')
    case 'spies': return games.some(game => game.buildings.elcilik >= 1)
    case 'piracy': return games.some(game => game.buildings.korsan_kalesi >= 1) && canTrain('deniz')
    case 'shipments': return empire.cities.length >= 2
    default: return true
  }
}

function pick(day: string, pool: DailyTask[], count = 3) {
  let h = 0
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  pool = [...pool]
  const out: string[] = []
  while (out.length < count && pool.length) { h = (h * 1103515245 + 12345) >>> 0; out.push(pool.splice(h % pool.length, 1)[0].id) }
  return out
}
/** Gün değiştiyse yeni görevleri kurar (advanceEmpire çağırır). */
export function ensureDaily(empire: Empire, now: number) {
  const day = dayKey(now)
  const standard = usesStandardGoals(empire)
  const existingDay = empire.daily?.day === day
  // Never swap a newly assigned standard task mid-day, even if a ship or its city is lost.
  if (existingDay && standard) return
  const available = DAILY_TASKS.filter(task => (
    standard && !existingDay ? STANDARD_DAILY_IDS.includes(task.id) : !NEW_DAILY_IDS.includes(task.id)
  ) && dailyTaskAvailable(empire, task))
  if (existingDay && empire.daily) {
    // Repair inaccessible tasks in older saves while retaining earned rewards
    // and the original counter baseline. Never reroll a claimed task.
    const daily = empire.daily
    const keep = daily.tasks.filter(id => {
      const task = DAILY_TASKS.find(task => task.id === id)!
      return daily.claimed.includes(id) || taskProgress(empire, id) >= task.need
        || available.some(candidate => candidate.id === id)
    })
    const replacements = pick(day, available.filter(task => !keep.includes(task.id) && !daily.claimed.includes(task.id)), 3 - keep.length)
    daily.tasks = [...keep, ...replacements]
    return
  }
  empire.daily = {
    day, base: counters(empire), tasks: pick(day, available), claimed: [],
    streak: empire.daily?.streak ?? 0, loginDay: empire.daily?.loginDay ?? '',
  }
}
export function taskProgress(empire: Empire, id: string) {
  const t = DAILY_TASKS.find(x => x.id === id)!
  const now = counters(empire)[t.key] - (empire.daily?.base[t.key] ?? 0)
  return Math.max(0, Math.min(t.need, now))
}
function pay(empire: Empire, reward: Partial<Record<Resource, number>>, now: number, text: string) {
  const g = activeCity(empire).game
  for (const [r, n] of Object.entries(reward) as [Resource, number][]) g.resources[r] = Math.min(capacity(g), g.resources[r] + n)
  logEvent(g, text, now)
}
export function claimTask(empire: Empire, id: string, now: number): string | undefined {
  ensureDaily(empire, now)
  const d = empire.daily!
  const t = DAILY_TASKS.find(x => x.id === id)
  if (!t || !d.tasks.includes(id)) return 'Bugünün görevi değil.'
  if (d.claimed.includes(id)) return 'Ödül zaten alındı.'
  if (taskProgress(empire, id) < t.need) return 'Görev henüz bitmedi.'
  d.claimed.push(id)
  pay(empire, t.reward, now, `Günlük görev ödülü: ${t.text}.`)
}
export const loginReward = (streak: number) => ({ gold: 250 * Math.min(7, streak), wood: 150 * Math.min(7, streak) })
export function claimLogin(empire: Empire, now: number): string | undefined {
  ensureDaily(empire, now)
  const d = empire.daily!
  if (d.loginDay === d.day) return 'Bugünün giriş ödülü alındı.'
  d.streak = d.loginDay === prevDay(d.day) ? d.streak + 1 : 1
  d.loginDay = d.day
  pay(empire, loginReward(d.streak), now, `Günlük giriş ödülü (${d.streak}. gün).`)
}
export function parseDaily(raw: unknown): Daily | undefined {
  if (raw === undefined) return undefined
  const d = raw as Daily
  const ok = !!d && typeof d.day === 'string' && typeof d.loginDay === 'string' && Number.isInteger(d.streak) && d.streak >= 0 &&
    Array.isArray(d.tasks) && d.tasks.every(t => DAILY_TASKS.some(x => x.id === t)) && Array.isArray(d.claimed) &&
    d.claimed.every(t => typeof t === 'string') && !!d.base &&
    (Object.keys(counters({ cities: [], stats: undefined } as unknown as Empire)) as (keyof Counters)[]).every(k => Number.isFinite(d.base[k]))
  if (!ok) throw new Error('Günlük görev kaydı okunamadı.')
  return { ...d, base: { ...d.base }, tasks: [...d.tasks], claimed: [...d.claimed] }
}
