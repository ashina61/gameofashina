import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { CITY_WALL_ART, cityBuildingImage } from './game/city-map/building-art-catalogue'
import { BUILDING_VISUAL_MILESTONES } from './game/city-map/building-visual-milestones'

test('service worker Pages base path altında kaydolur', () => {
  const hook = readFileSync('hooks/use-pwa.ts', 'utf8')
  assert.match(hook, /register\(asset\('\/sw\.js'\)/)
  assert.match(hook, /scope = asset\('\/'\)/)
  assert.doesNotMatch(hook, /register\('\/sw\.js'\)/)
})

test('service worker cache sürümü ve asset yenileme stratejisi güncel', () => {
  const sw = readFileSync('public/sw.js', 'utf8')
  const revision = Number(sw.match(/const CACHE = 'payitaht-shell-v(\d+)'/)?.[1])
  assert.ok(revision >= 179)
  assert.ok(sw.includes(`const PREVIOUS_CACHE = 'payitaht-shell-v${revision - 1}'`))
  assert.match(sw, /self\.registration\.scope/)
  assert.match(sw, /url\.pathname\.startsWith\(gameImages\)/)
  // Yalnızca JavaScript sözdizimini derle; self çağrıları çalıştırılmaz.
  assert.doesNotThrow(() => new Function(sw))
})

type Listener = (event: {
  data?: { type: string; urls?: string[] }
  ports?: { postMessage: (value: unknown) => void }[]
  waitUntil: (promise: Promise<unknown>) => void
}) => void

function workerFixture() {
  const origin = 'https://example.test', base = '/gameofashina/'
  const listeners = new Map<string, Listener>()
  const cachesByName = new Map<string, Map<string, Response>>()
  const fetched: string[] = [], replies: unknown[] = []
  const key = (url: string) => new URL(url, origin).href
  let broken: string | undefined
  const open = async (name: string) => {
    const store = cachesByName.get(name) ?? new Map<string, Response>()
    cachesByName.set(name, store)
    const addAll = async (urls: string[]) => {
      fetched.push(...urls)
      const unavailable = broken
      if (unavailable && urls.some(url => key(url) === key(unavailable))) throw new Error('asset unavailable')
      for (const url of urls) store.set(key(url), new Response('cached'))
    }
    return {
      addAll, add: (url: string) => addAll([url]),
      match: async (url: string) => store.get(key(url)),
      put: async (url: string, value: Response) => { store.set(key(url), value) },
    }
  }
  const sw = readFileSync('public/sw.js', 'utf8')
  const context = {
    URL, Response, self: {
      registration: { scope: origin + base }, location: { origin },
      addEventListener: (name: string, fn: Listener) => { listeners.set(name, fn) },
      skipWaiting() {}, clients: { claim() {} },
    },
    caches: { open, match: async (url: string, options: { cacheName: string }) => cachesByName.get(options.cacheName)?.get(key(url))?.clone(), keys: async () => [...cachesByName.keys()], delete: async (name: string) => cachesByName.delete(name) },
  }
  const paths = runInNewContext(sw + '\n;({ full: Array.from(ASSETS), shell: Array.from(SHELL), current: CACHE, previous: PREVIOUS_CACHE, offlineShell })', context) as { full: string[]; shell: string[]; current: string; previous: string; offlineShell: () => Promise<Response | undefined> }
  async function event(name: string, data?: { type: string; urls?: string[] }) {
    const work: Promise<unknown>[] = []
    const listen = listeners.get(name)
    assert.ok(listen)
    listen({ data, ports: [{ postMessage: value => replies.push(value) }], waitUntil: promise => work.push(promise) })
    await Promise.all(work)
  }
  return { origin, base, paths, event, open, fetched, replies, cachesByName, breakUrl: (url?: string) => { broken = url } }
}

test('install downloads only a small core and observed assets never claim the full package is ready', async () => {
  const f = workerFixture()
  await f.event('install')
  assert.deepEqual(f.fetched, Array.from(f.paths.shell))
  assert.ok(f.paths.shell.length <= 8)
  const coreBytes = f.paths.shell.reduce((sum, request) => {
    const file = request.slice(f.base.length)
    if (!file || file === 'manifest.webmanifest') return sum
    return sum + readFileSync('public/' + file).byteLength
  }, 0)
  assert.ok(coreBytes < 700_000)
  assert.ok(f.paths.full.length > 600)
  assert.ok(!f.fetched.some(url => url.includes('/parcel-growth/')))
  const local = f.origin + f.base + '_next/static/chunks/played.js'
  await f.event('message', { type: 'CACHE_ASSETS', urls: [local, local, 'https://foreign.test/gameofashina/images/game/not-local.webp'] })
  assert.equal(f.fetched.filter(url => url === local).length, 1)
  assert.ok(!f.fetched.some(url => url.includes('foreign.test')))
  await f.event('message', { type: 'OFFLINE_STATUS' })
  assert.equal(f.replies.at(-1), 'idle')
})

test('explicit full preparation reports failure, retries missing files, and persists readiness', async () => {
  const f = workerFixture()
  await f.event('install')
  const gameChunk = f.origin + f.base + '_next/static/chunks/game.js'
  const missing = f.paths.full[8]
  f.breakUrl(missing)
  await f.event('message', { type: 'PREPARE_OFFLINE', urls: [gameChunk] })
  assert.equal(f.replies.at(-1), 'error')
  await f.event('message', { type: 'OFFLINE_STATUS' })
  assert.equal(f.replies.at(-1), 'idle')
  f.breakUrl()
  await f.event('message', { type: 'PREPARE_OFFLINE', urls: [gameChunk] })
  assert.equal(f.replies.at(-1), 'ready')
  const cache = await f.open(f.paths.current)
  assert.ok(await cache.match(gameChunk))
  for (const route of f.paths.full) assert.ok(await cache.match(route), route)
  await f.event('message', { type: 'OFFLINE_STATUS' })
  assert.equal(f.replies.at(-1), 'ready')
})

test('an updated worker keeps the playable offline shell until its new boot assets are cached', async () => {
  const f = workerFixture()
  const older = await f.open(f.paths.previous)
  const current = await f.open(f.paths.current)
  const js = (hash: string) => f.base + '_next/static/chunks/page-' + hash + '.js'
  const css = f.base + '_next/static/css/common.css'
  const shell = (hash: string) => new Response(`<!doctype html><link rel="stylesheet" href="${css}"><script src="${js(hash)}"></script><script src="${js('legacy')}" noModule=""></script><title>${hash}</title>`)
  await current.put(f.base, shell('new'))
  await older.put(f.base, shell('old'))
  await older.put(js('old'), new Response('old code'))
  await older.put(css, new Response('shared style'))

  assert.match(await (await f.paths.offlineShell())!.text(), /<title>old<\/title>/)
  await current.put(js('new'), new Response('missing', { status: 404 }))
  assert.match(await (await f.paths.offlineShell())!.text(), /<title>old<\/title>/)
  await current.put(js('new'), new Response('new code'))
  assert.match(await (await f.paths.offlineShell())!.text(), /<title>new<\/title>/)

  await f.cachesByName.get(f.paths.previous)!.delete(new URL(css, f.origin).href)
  assert.equal(await f.paths.offlineShell(), undefined)
})

test('migration preserves the previous offline package but clears older game caches', async () => {
  const f = workerFixture()
  for (const name of [f.paths.current, f.paths.previous, 'payitaht-shell-v175', 'other-app']) await f.open(name)
  await f.event('activate')
  assert.deepEqual([...f.cachesByName.keys()], [f.paths.current, f.paths.previous, 'other-app'])
})

test('all coast stages and orientations are optional offline assets', () => {
  const f = workerFixture()
  for (const id of ['liman','tersane']) for (const facing of ['left','straight'] as const)
    for (const level of BUILDING_VISUAL_MILESTONES) for (const size of ['sm','full'] as const) {
      const src = f.base.replace(/\/$/, '') + cityBuildingImage(id, level, facing, size)
      assert.ok(f.paths.full.includes(src), src)
      assert.ok(!f.paths.shell.includes(src), src + ' should not be in the welcome download')
    }
})


test('five-stage civic and cultural buildings stay in the optional offline assets', () => {
  const f = workerFixture()
  for (const id of ['elcilik','cami','saray','valilik','medrese','kahvehane','kara_pazar','tasci','marangoz','camci','muze','carsi','hamam','ormanci','mimar','gozlukcu','bagci','mahzen','simyahane','tophane','barutane','depo','ticaret_merkezi','harita_arsivi','korsan_kalesi','siginak','tekke','mabet','karagoz']) for (const level of BUILDING_VISUAL_MILESTONES) for (const size of ['sm','full'] as const) {
    const src = f.base.replace(/\/$/, '') + cityBuildingImage(id, level, undefined, size)
    assert.ok(f.paths.full.includes(src), src)
    assert.ok(!f.paths.shell.includes(src), src + ' should not be in the welcome download')
  }
})

test('the groundless street sprites stay available offline without increasing the welcome download', () => {
  const f = workerFixture()
  for (const [id,stage] of [['camci',1],['hamam',15],['ormanci',5],['gozlukcu',5],['muze',10],['korsan_kalesi',5]] as const) for (const size of ['sm','full'] as const) {
    const src = f.base.replace(/\/$/, '') + cityBuildingImage(id, stage, undefined, size)
    assert.match(src, /\/parcel-v10\//)
    assert.ok(f.paths.full.includes(src), src)
    assert.ok(!f.paths.shell.includes(src), src)
  }
})


test('the worker catalogue is current and all Divanhane art is optional', () => {
  const f = workerFixture()
  assert.doesNotThrow(() => execFileSync(process.execPath, ['--import', 'tsx', 'tools/art/sync-building-catalogue.cjs']))
  for (const file of Object.values(CITY_WALL_ART)) {
    const src = f.base.replace(/\/$/, '') + file
    assert.ok(f.paths.full.includes(src), src)
    assert.ok(!f.paths.shell.includes(src), src)
  }
  for (const level of BUILDING_VISUAL_MILESTONES) for (const size of ['sm', 'full'] as const) {
    const src = f.base.replace(/\/$/, '') + cityBuildingImage('divan', level, undefined, size)
    assert.ok(f.paths.full.includes(src), src)
    assert.ok(!f.paths.shell.includes(src), src)
  }
})
