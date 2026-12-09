/** Visual clock, derived only from the actual head job. It never mutates the queue. */
export function constructionCue(start: number, end: number, now: number) {
  if (![start, end, now].every(Number.isFinite) || end <= start || now < start || now >= end) return null
  const percent = Math.min(99, Math.floor((now - start) * 100 / (end - start)))
  const left = Math.ceil((end - now) / 1000)
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), sec = left % 60
  const label = h > 0 ? `${h}sa ${m}dk` : m > 0 ? `${m}dk ${sec}sn` : `${sec}sn`
  return { percent, caption: `${label} · %${percent}` }
}
/** A short swing with a long rest. Reduced motion/lite keeps the tool at rest. */
export function constructionHammer(elapsed: number, still: boolean) {
  const rest = -.34
  if (still || !Number.isFinite(elapsed) || elapsed < 0) return rest
  const cycle = elapsed % 1800
  if (cycle >= 660) return rest
  const t = cycle / 660
  return rest + Math.sin(t * Math.PI) ** 2 * .52
}
