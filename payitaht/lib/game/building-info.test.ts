import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BUILDING_IDS, MAX_LEVEL, advance, capacity, initialGame, housing, landPlotsOpen, rates, unitDuration, type Game } from './engine'
import { effectLines, upgradeReturn } from './building-info'

const now = 1_000_000

test('every building shows at least one effect and each upgrade changes something', () => {
  const g = initialGame(now)
  for (const id of BUILDING_IDS) {
    const a = effectLines(g, id, 2), b = effectLines(g, id, 3)
    assert.ok(a.length > 0, id)
    assert.notDeepEqual(a, b, `${id} yükseltmesi hiçbir şeyi değiştirmiyor`)
  }
})

test('divan, saray, kışla give real per-level bonuses', () => {
  const g = initialGame(now)
  const h = housing(g), gold = rates(g).gold
  g.buildings.divan = 3
  assert.equal(housing(g), h + 40)
  g.buildings.saray = 2
  assert.ok(rates(g).gold > gold)
  g.buildings.kisla = 1
  const slow = unitDuration(g, 'yeniceri', 10)
  g.buildings.kisla = 5
  assert.equal(unitDuration(g, 'yeniceri', 10), Math.round(slow * (1 - 0.12) / 1))
})

test('upgrade preview matches a real completed level for all five city panels', () => {
  const g = initialGame(now)
  Object.assign(g.buildings, { divan: 3, konut: 2, ambar: 1, kereste: 1, medrese: 1, hamam: 4, depo: 2 })
  g.workers.kereste = 4; g.workers.medrese = 3; g.forest.workers = 9
  g.citizens = 90
  g.research.push('tools', 'storage', 'ambar_teknigi', 'alimler', 'burokrasi')
  const before = structuredClone(g)
  const measures = [
    ['divan', 'Açık kara arsası', landPlotsOpen],
    ['ambar', 'Mal başına kapasite', capacity],
    ['kereste', 'Kereste üretim hızı', (c: Game) => rates(c).wood],
    ['medrese', 'İlim üretim hızı', (c: Game) => rates(c).knowledge],
    ['konut', 'Barınma kapasitesi', housing],
  ] as const
  for (const [id, label, metric] of measures) {
    const result = upgradeReturn(g, id)!
    const finished = advance({...g, queue: [{id,kind:'build',start:now,end:now+1}]}, now+1)
    assert.equal(result.metrics[0].label, label)
    assert.ok(Math.abs(result.metrics[0].now - metric(g)) < 1e-9, id)
    assert.ok(Math.abs(result.metrics[0].next - metric(finished)) < 1e-9, id)
  }
  assert.deepEqual(g,before,'preview must not mutate the save')
})

test('worker scarcity, colony modifiers and full stock are not presented as guaranteed profit', () => {
  const g = initialGame(now)
  g.empire = { capital: false, cities: 5 }
  g.buildings.kereste = 1
  g.citizens = 2
  g.workers.kereste = 2
  g.resources.wood = capacity(g)
  const a = upgradeReturn(g, 'kereste')!
  assert.equal(a.metrics[0].now,a.metrics[0].next)
  assert.equal(a.metrics[1].next - a.metrics[1].now,20)
  assert.match(a.note ?? '',/Stok dolu/)
  g.resources.wood = 10
  assert.match(upgradeReturn(g,'kereste')?.note ?? '',/üretim artmaz/)
  g.citizens = 60
  const b = upgradeReturn(g,'kereste')!
  assert.ok(b.metrics[0].next>b.metrics[0].now)
  const finished = advance({...g,queue:[{id:'kereste',kind:'build',start:now,end:now+1}]},now+1)
  assert.equal(b.metrics[0].next,rates(finished).wood)
})

test('housing without contentment does not increase population; completed warehouse cap is respected', () => {
  const g = initialGame(now)
  g.buildings.konut = 4
  const h = upgradeReturn(g,'konut')!
  assert.ok(h.metrics[0].next>h.metrics[0].now)
  assert.equal(h.metrics[1].next,h.metrics[1].now)
  assert.match(h.note ?? '',/nüfus tavanı değişmez/)
  g.buildings.ambar = 18
  const a = upgradeReturn(g,'ambar')!
  assert.deepEqual([a.metrics[1].now,a.metrics[1].next],[24,24])
  g.buildings.ambar = MAX_LEVEL.ambar
  assert.equal(upgradeReturn(g,'ambar'),null)
})

test('1× building effects disclose hourly base yields rather than legacy per-minute promises', () => {
  const g = initialGame(now,'standard-1x')
  const base = (id: 'medrese' | 'kereste' | 'carsi', level: number) => effectLines(g,id,level)[1].value
  assert.equal(base('medrese',1),'20 ilim/saat')
  assert.equal(base('medrese',2),'40 ilim/saat')
  assert.equal(base('kereste',1),'20 kereste/saat')
  assert.equal(base('carsi',1),'20 akçe/saat')
  assert.deepEqual(effectLines(g,'konut',1)[1],{label:'Boşta kişi başına temel vergi',value:'3 akçe/saat'})
  assert.equal(effectLines(initialGame(now),'medrese',1)[1].value,'+8/dk')
  g.buildings.medrese = 1
  g.workers.medrese = 4
  const real = upgradeReturn(g,'medrese')!.metrics
  assert.equal(real[0].unit,'ilim/saat')
  assert.ok(Math.abs(real[0].now - rates(g).knowledge * 60) < 1e-9)
  assert.equal(real[3].unit,'akçe/saat')
})
