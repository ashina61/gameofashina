import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { advanceEmpire, ISLANDS, MAX_CITIES, parseEmpire } from './empire'
import { GAME_SCHEMA, NEWER_SAVE } from './engine'
import {
  exportStoredEmpire, importStoredEmpire, loadStoredEmpire, peekStoredEmpire,
  saveStoredEmpire, SAVE_BACKUP_KEY, SAVE_CORRUPT_KEY, SAVE_KEY,
} from './save-storage'

type LegacyFixture = { cities: { game: { version: number; buildings: { divan: number } } }[] }

function mixedSave() {
  const dir = join(__dirname, 'fixtures', 'saves')
  const old = JSON.parse(readFileSync(join(dir, '0.20.0.json'), 'utf8')) as LegacyFixture
  const later = JSON.parse(readFileSync(join(dir, '0.48.0.json'), 'utf8')) as LegacyFixture
  return {
    ...old,
    activeCityId: 'city-12',
    capitalId: 'city-4',
    nextId: MAX_CITIES + 1,
    cities: ISLANDS.slice(0, MAX_CITIES).map((island, i) => ({
      ...(i % 2 === 0 ? old : later).cities[0],
      id: `city-${i + 1}`,
      islandId: island.id,
      name: `Sınama ${i + 1}`,
    })),
  }
}

function memory() {
  const slots = new Map<string, string>()
  return {
    slots,
    getItem: (key: string) => slots.get(key) ?? null,
    setItem: (key: string, value: string) => { slots.set(key, value) },
  }
}

test('mixed historical city schemas survive 48 advance/save/load cycles at the 12-city limit', () => {
  const raw = mixedSave()
  const store = memory()
  let empire = importStoredEmpire(store, JSON.stringify(raw))
  const ids = raw.cities.map(city => city.id)
  const start = Math.max(...empire.cities.map(city => city.game.updatedAt))
  for (let i = 0; i < 48; i++) {
    const previous = store.getItem(SAVE_KEY)
    const next = advanceEmpire(empire, start + (i + 1) * 15 * 60_000)
    saveStoredEmpire(store, next)
    assert.equal(store.getItem(SAVE_BACKUP_KEY), previous)
    const loaded = loadStoredEmpire(store)
    assert.equal(loaded.error, undefined)
    assert.deepEqual(loaded.empire, parseEmpire(exportStoredEmpire(next)))
    empire = loaded.empire!
    assert.deepEqual(empire.cities.map(city => city.id), ids)
    assert.equal(empire.activeCityId, 'city-12')
    assert.equal(empire.capitalId, 'city-4')
    for (const [index, city] of empire.cities.entries()) {
      assert.equal(city.game.version, GAME_SCHEMA)
      assert.equal(city.game.mine.specialty, ISLANDS[index].luxury)
      assert.equal(city.game.temple.wonder, ISLANDS[index].wonder)
      assert.ok(city.game.buildings.divan >= raw.cities[index].game.buildings.divan)
    }
  }
})

test('invalid 12th city import leaves all slots byte-identical; later truncation restores the prior generation', () => {
  const store = memory()
  const raw = mixedSave()
  const first = importStoredEmpire(store, JSON.stringify(raw))
  saveStoredEmpire(store, { ...first, activeCityId: 'city-11' })
  const before = [...store.slots]
  raw.cities.at(-1)!.game.version = GAME_SCHEMA + 1
  assert.throws(() => importStoredEmpire(store, JSON.stringify(raw)), { message: NEWER_SAVE })
  assert.deepEqual([...store.slots], before)
  const broken = store.getItem(SAVE_KEY)!.slice(0, -30)
  store.setItem(SAVE_KEY, broken)
  assert.equal(peekStoredEmpire(store).empire?.activeCityId, 'city-12')
  assert.equal(store.getItem(SAVE_KEY), broken)
  assert.equal(store.getItem(SAVE_CORRUPT_KEY), null)
  const recovered = loadStoredEmpire(store)
  assert.equal(recovered.recovered, true)
  assert.deepEqual(recovered.empire, first)
  assert.equal(store.getItem(SAVE_CORRUPT_KEY), broken)
  assert.equal(store.getItem(SAVE_KEY), store.getItem(SAVE_BACKUP_KEY))
})
