import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, initialGame, WORKERS_PER_LEVEL } from './engine'

const now = Date.UTC(2026, 11, 6)

test('offline return log describes the same local cap used for production', () => {
  const g = initialGame(now)
  g.buildings.ambar = 1
  g.buildings.medrese = 1
  g.workers.medrese = WORKERS_PER_LEVEL
  g.resources.knowledge = 0
  const minute = 60_000
  const hour = 60 * minute
  const cases = [
    { elapsed: 8 * hour + 30 * minute, produced: 510, text: '8 saat 30 dakika boyunca üretim hesaplandı.' },
    { elapsed: 9 * hour, produced: 540, text: '9 saat boyunca üretim hesaplandı.' },
    { elapsed: 9 * hour + 1, produced: 540, text: 'ilk 9 saat için üretim hesaplandı (Ambar sınırı: 9 saat).' },
  ]
  for (const { elapsed, produced, text } of cases) {
    const next = advance(g, now + elapsed)
    assert.equal(next.resources.knowledge, 8 * produced)
    assert.equal(next.log[0].text, 'Hoş geldin! Yokluğunda ' + text)
    const again = advance(next, now + elapsed + minute)
    assert.equal(again.log.filter(l => l.text.startsWith('Hoş geldin!')).length, 1)
  }
  assert.equal(advance(g, now + 5 * minute).log[0].time, now)

  g.buildings.ambar = 16
  const capped = advance(g, now + 26 * hour)
  assert.equal(capped.resources.knowledge, 8 * 24 * 60)
  assert.match(capped.log[0].text, /ilk 24 saat.*Ambar sınırı: 24 saat/)
})

test('offline return log uses the opening warehouse level if an upgrade completes while away', () => {
  const g = initialGame(now)
  g.buildings.ambar = 1
  g.queue.push({ kind: 'build', id: 'ambar', start: now, end: now + 3600_000 })
  const advanced = advance(g, now + 10 * 3600_000)
  assert.equal(advanced.buildings.ambar, 2)
  assert.match(advanced.log[0].text, /ilk 9 saat.*Ambar sınırı: 9 saat/)
})
