import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LIVE_SLOTS, LIVE_HALL_INDEX, liveSlotByIndex, liveIndexBySlotId, isCoastIndex, isIsletIndex } from './live-adapter'
import { HALL_SLOT_ID, CITY_MAP } from './index'
import { initialGame, parseSave, execute, freePlotsFor, BUILDING_IDS, PLOTS, zoneOf, type BuildingId } from '../engine'

const now = 1_700_000_000_000

test('adaptör: sıralı arsa uzayı (belediye + 24 city + 3 coast + korsan adası)', () => {

  assert.equal(LIVE_SLOTS.length, 29) // 1 belediye + 24 taşınabilir city + 3 coast + 1 ada
  assert.ok(LIVE_SLOTS.every((s, i) => s.index === i), 'indeksler ardışık')
  const sehir = LIVE_SLOTS.filter(s => s.zone === 'sehir')
  const liman = LIVE_SLOTS.filter(s => s.zone === 'liman')
  assert.equal(sehir.length, 25, '1 belediye + 24 taşınabilir')
  assert.equal(liman.length, 4, '3 coast (Ikariam limanı) + korsan adası')
  // Eski kayıtların indeksleri yerinde: ada en sonda.
  assert.equal(LIVE_SLOTS[28].slotId, 'islet_01')
  assert.ok(isIsletIndex(28) && !isIsletIndex(27))
})

test('adaptör: belediye index 0, city_hall, çakılı, merkez (50,70)', () => {
  const hall = LIVE_SLOTS[LIVE_HALL_INDEX]
  assert.equal(hall.index, 0)
  assert.equal(hall.slotId, HALL_SLOT_ID)
  assert.equal(hall.zone, 'sehir')
  assert.equal(hall.fixed, true)
  assert.equal(hall.gx, CITY_MAP.center.gx)
  assert.equal(hall.gy, CITY_MAP.center.gy)
})

test('adaptör: index ↔ slotId gidiş-dönüş tutarlı', () => {
  for (const s of LIVE_SLOTS) {
    assert.equal(liveIndexBySlotId(s.slotId), s.index)
    assert.equal(liveSlotByIndex(s.index)?.slotId, s.slotId)
  }
  assert.equal(liveSlotByIndex(null), undefined)
  assert.equal(liveSlotByIndex(999), undefined)
})

test('adaptör: coast slotları liman bölgesi olarak işaretli', () => {
  assert.ok(LIVE_SLOTS.filter(s => isCoastIndex(s.index)).length === 3, 'ada kıyı iskelesi sayılmaz')
  assert.ok(!isCoastIndex(0))
})

test('adaptör: yüzde konumlar tekil ve (0,100) aralığında', () => {
  const keys = LIVE_SLOTS.map(s => `${s.pct.x.toFixed(2)},${s.pct.y.toFixed(2)}`)
  assert.equal(new Set(keys).size, keys.length, 'yüzde konumlar tekil olmalı')
  assert.ok(LIVE_SLOTS.every(s => s.pct.x > 0 && s.pct.x < 100 && s.pct.y > 0 && s.pct.y < 100))
})

test('motor arsaları adaptörle aynı bölge ve sıradadır', () => {
  // engine PLOTS = layout SLOTS, adaptörden türer.
  assert.equal(PLOTS.length, LIVE_SLOTS.length)
  assert.ok(PLOTS.every((p, i) => p.zone === LIVE_SLOTS[i].zone))
})

/*
 * KAYIT GÖÇÜ (#11): eski düzenden gelen indeksler bina KAYBI/ÇİFTLENMESİ
 * olmadan yeni city slotlarına deterministik biçimde taşınır.
 */
test('göç: eski liman indeksleri (23/24) yeni coast slotuna taşınır, kayıp yok', () => {
  const g = initialGame(now)
  g.buildings.divan = 3
  g.buildings.liman = 1
  g.buildings.tersane = 1
  // Eski düzende 23/24 liman iskeleleriydi; yeni düzende bunlar KARA (sehir)
  // slotları — fillMissing bunları boş bir coast slotuna taşımalı.
  g.placement.liman = 23
  g.placement.tersane = 24
  const parsed = parseSave(JSON.stringify(g))

  // Hiçbir bina kaybolmadı: seviyesi>0 olan her yapı hâlâ yerleşik.
  for (const id of BUILDING_IDS) {
    if (g.buildings[id] > 0 && id !== 'surlar') {
      assert.notEqual(parsed.placement[id], null, `${id} yerleşimi kaybolmamalı`)
    }
  }
  // Liman/tersane artık liman (coast) bölgesinde.
  assert.equal(PLOTS[parsed.placement.liman!].zone, 'liman')
  assert.equal(PLOTS[parsed.placement.tersane!].zone, 'liman')
  // Belediye hâlâ merkez arsada (0).
  assert.equal(parsed.placement.divan, 0)
  // Çiftlenme yok: her arsa en fazla bir binada.
  const placed = BUILDING_IDS.map(id => parsed.placement[id]).filter((p): p is number => p !== null)
  assert.equal(new Set(placed).size, placed.length)
})

test('göç: yeni düzen kaydı olduğu gibi yeniden yüklenir (idempotent)', () => {
  const g = initialGame(now)
  const parsed = parseSave(JSON.stringify(g))
  assert.deepEqual(parsed.placement, g.placement)
  // Kara başlangıç binaları sehir, hiçbiri liman değil.
  const land: BuildingId[] = ['divan', 'konut', 'kereste', 'ambar']
  for (const id of land) assert.equal(PLOTS[g.placement[id]!].zone, zoneOf(id))
})

/*
 * KORSAN ADASI: liman ağzındaki kayalık. Yalnız Korsan Kalesi kurulur; Korsan
 * Kalesi kıyı iskelelerine kurulamaz.
 */
test('korsan adası: yalnız Korsan Kalesi ve yalnızca adaya', () => {
  const g = initialGame(now)
  assert.deepEqual(freePlotsFor(g, 'korsan_kalesi'), [28])
  assert.ok(!freePlotsFor(g, 'liman').includes(28))
  assert.ok(!freePlotsFor(g, 'tersane').includes(28))
  g.buildings.divan = 3
  g.resources = { ...g.resources, gold: 1e6, wood: 1e6 }
  const r = execute(g, { type: 'build', id: 'liman', plot: 28 }, now)
  assert.match(r.error ?? '', /Korsan adasına yalnız Korsan Kalesi/)
  g.buildings.tersane = 2
  g.placement.tersane = 26
  const wrong = execute(g, { type: 'build', id: 'korsan_kalesi', plot: 25 }, now)
  assert.match(wrong.error ?? '', /yalnız Korsan Adası/)
  const build = execute(g, { type: 'build', id: 'korsan_kalesi', plot: 28 }, now)
  assert.equal(build.error, undefined)
  assert.equal(build.game.placement.korsan_kalesi, 28)
  const wrongMove = execute(build.game, { type: 'move', id: 'korsan_kalesi', plot: 25 }, now)
  assert.match(wrongMove.error ?? '', /yalnız Korsan Adası/)
})

test('göç: adaya düşen başka yapı kıyıya taşınır, Korsan Kalesi adada kalır', () => {
  const g = initialGame(now)
  g.buildings.liman = 1
  g.buildings.korsan_kalesi = 1
  g.placement.liman = 28
  g.placement.korsan_kalesi = 26
  const parsed = parseSave(JSON.stringify(g))
  assert.ok(isCoastIndex(parsed.placement.liman!), 'liman bir kıyı iskelesine taşınır')
  assert.equal(parsed.placement.korsan_kalesi, 28, 'kıyıdaki korsan kalesi adaya taşınır')
  assert.equal(parsed.buildings.korsan_kalesi, 1)
  assert.deepEqual(parsed.resources, g.resources)
  const moved = parseSave(JSON.stringify({ ...g, placement: { ...g.placement, liman: 25, korsan_kalesi: 28 } }))
  assert.equal(moved.placement.korsan_kalesi, 28)
})


test('göç: ilk kale inşaatı adaya taşınır ve kuyruğu değişmez', () => {
  const g = initialGame(now)
  g.placement.korsan_kalesi = 27
  g.buildings.tersane = 2
  g.placement.tersane = 26
  g.queue = [{ id: 'korsan_kalesi', kind: 'build', start: now, end: now + 90_000 }]
  const parsed = parseSave(JSON.stringify(g))
  assert.equal(parsed.placement.korsan_kalesi, 28)
  assert.equal(parsed.placement.tersane, 26)
  assert.equal(parsed.buildings.korsan_kalesi, 0)
  assert.deepEqual(parsed.queue, g.queue)
})
