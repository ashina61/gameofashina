/** Şehir örtüsü ve hava simgesi aynı yerel saat paletini kullanır. */
const KEY = 'payitaht-gece'
const listeners = new Set<() => void>()
let sessionPreference: boolean | undefined

export function dayNightEnabled(): boolean {
  try { return typeof localStorage === 'undefined' || localStorage.getItem(KEY) !== 'kapali' }
  catch { return sessionPreference ?? true }
}
export function setDayNight(on: boolean) {
  sessionPreference = on
  try { localStorage.setItem(KEY, on ? 'acik' : 'kapali') } catch { /* oturumluk */ }
  for (const notify of listeners) notify()
}
export function onDayNightChange(notify: () => void) {
  listeners.add(notify)
  return () => { listeners.delete(notify) }
}

type Palette = { color: number; alpha: number; night: number }
type Phase = 'dawn' | 'day' | 'dusk' | 'night'
const DAY: Palette = { color: 0xffffff, alpha: 0, night: 0 }
const NIGHT: Palette = { color: 0x4a5a9a, alpha: 0.3, night: 1 }
const SUNRISE: Palette = { color: 0xd9a08a, alpha: 0.16, night: 0.4 }
const SUNSET: Palette = { color: 0xe0955a, alpha: 0.15, night: 0.12 }
const BLUE_HOUR: Palette = { color: 0x6a5a9a, alpha: 0.24, night: 0.68 }

function blend(a: Palette, b: Palette, k: number): Palette {
  // Smoothstep softens the joins between painted color keys.
  const t = k * k * (3 - 2 * k)
  const mix = (x: number, y: number) => x + (y - x) * t
  const ch = (s: number) => Math.round(mix((a.color >> s) & 255, (b.color >> s) & 255))
  return { color: (ch(16) << 16) | (ch(8) << 8) | ch(0), alpha: mix(a.alpha, b.alpha), night: mix(a.night, b.night) }
}

/** Limit multiply tint to 30% so the terrain and buildings remain readable. */
export function skyTint(date: Date, enabled = dayNightEnabled()): Palette & { phase: Phase } {
  const h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  if (!enabled || !Number.isFinite(h)) return { ...DAY, phase: 'day' }
  if (h < 5 || h >= 21) return { ...NIGHT, phase: 'night' }
  if (h < 6) return { ...blend(NIGHT, SUNRISE, h - 5), phase: 'dawn' }
  if (h < 7) return { ...blend(SUNRISE, DAY, h - 6), phase: 'dawn' }
  if (h < 17.5) return { ...DAY, phase: 'day' }
  if (h < 18.75) return { ...blend(DAY, SUNSET, (h - 17.5) / 1.25), phase: 'dusk' }
  if (h < 20) return { ...blend(SUNSET, BLUE_HOUR, (h - 18.75) / 1.25), phase: 'dusk' }
  return { ...blend(BLUE_HOUR, NIGHT, h - 20), phase: 'dusk' }
}
