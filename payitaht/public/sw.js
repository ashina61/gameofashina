const CACHE = 'payitaht-shell-v211'
const PREVIOUS_CACHE = 'payitaht-shell-v210'
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, '')
const p = path => `${BASE}${path.startsWith('/') ? path : `/${path}`}`
const ASSETS = [
  ...['camci','hamam','ormanci','gozlukcu','muze','korsan_kalesi','marangoz'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v10/${id}${size}.webp`))),
  ...['saray','valilik'].flatMap(id => [1,5,10,15,20].map(level => p(`/images/game/buildings/parcel-growth/${id}-${level}-sm.webp`))),
  ...[1,2,3].map(stage => p(`/images/game/buildings/saray-painted-${stage}.webp`)),
  ...[15,20].map(level => p(`/images/game/buildings/parcel-growth/saray-${level}.webp`)),
  ...[5,10,15,20].map(level => p(`/images/game/buildings/parcel-growth/valilik-${level}.webp`)),
  ...['ticaret_merkezi','harita_arsivi','korsan_kalesi'].flatMap(id => [1,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...['siginak','tekke','mabet','karagoz'].flatMap(id => [1,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...['tophane','barutane','depo'].flatMap(id => [1,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...['bagci','mahzen','simyahane'].flatMap(id => [1,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...Object.entries({ormanci:[1,10,15,20],mimar:[1,10,15,20],gozlukcu:[1,10,15,20]}).flatMap(([id,stages]) => stages.flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...Object.entries({muze:[1,5,15,20],carsi:[1,5,10,20],hamam:[1,5,10,20]}).flatMap(([id,stages]) => stages.flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...[1,5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/kahvehane-${level}${size}.webp`))),
  ...[1,5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/kara_pazar-${level}${size}.webp`))),
  ...[1,5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/tasci-${level}${size}.webp`))),
  ...['marangoz','camci'].flatMap(id => [5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/${id}-${level}${size}.webp`)))),
  ...[1,5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/cami-neighborhood-${level}${size}.webp`))),
  ...[1,5,10,15].map(level => p(`/images/game/buildings/parcel-growth/elcilik-${level}-sm.webp`)),
  ...[10,15].map(level => p(`/images/game/buildings/parcel-growth/elcilik-${level}.webp`)),
  ...[1,2].map(level => p(`/images/game/buildings/elcilik-painted-${level}.webp`)),
  ...[1,5,10,15].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/kisla-${level}${size}.webp`))),
  ...[1,5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/medrese-derslik-${level}${size}.webp`))),
  ...[5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/ambar-${level}${size}.webp`))),
  ...[5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/konut-${level}${size}.webp`))),
  ...[5,10,15,20].flatMap(level => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-growth/kereste-${level}${size}.webp`))),
  ...['liman','liman-duz','tersane','tersane-duz'].flatMap(id => [
    ...[1,10,15,20].map(level => p(`/images/game/buildings/parcel-growth/coast-${id}-${level}-sm.webp`)),
    p(`/images/game/buildings/parcel-growth/coast-${id}-20.webp`),
    ...[1,2,3].map(level => p(`/images/game/buildings/${id}-painted-${level}.webp`)),
  ]),
  ...['liman','liman-duz','tersane','tersane-duz'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v9/${id}${size}.webp`))),
  ...['ambar','kereste'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v8/${id}${size}.webp`))),
  ...['ormanci','mimar','gozlukcu','hamam','konut'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v7/${id}${size}.webp`))),
  ...['gate','bastion','stone'].map(id => p(`/images/game/walls/hillside-${id}.webp`)),
  ...['liman','liman-duz','tersane','tersane-duz','korsan_kalesi-iskele','kereste','barutane','harita_arsivi'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v6/${id}${size}.webp`))),
  p('/images/game/walls/aegean-bastion.webp'),
  p('/images/game/walls/aegean-open-gate.webp'),
  ...['divan','medrese','carsi','depo','bagci','elcilik'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v5/${id}${size}.webp`))),
  ...['', '-sm'].map(size => p(`/images/game/buildings/parcel-v4/kisla${size}.webp`)),
  ...[0,1,2].flatMap(row => [0,1,2].map(col => p(`/images/game/terrain/painted-town-v2/${row}-${col}.webp`))),
  ...['', '-sm'].map(size => p(`/images/game/buildings/painted-town-v1/divan${size}.webp`)),
  ...["saray", "elcilik", "konut", "hamam", "carsi", "ambar", "kereste", "medrese", "liman", "liman-duz", "tersane", "tersane-duz", "kahvehane", "cami", "muze", "marangoz", "mimar", "ormanci", "tasci", "tophane", "bagci", "simyahane", "camci", "mahzen", "gozlukcu", "barutane", "depo", "ticaret_merkezi", "harita_arsivi", "valilik", "korsan_kalesi", "kara_pazar", "siginak", "tekke", "mabet", "karagoz"].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/parcel-v2/${id}${size}.webp`))),
  p('/images/game/terrain/parcel-v1/city.webp'),
  ...['', '-sm'].map(size => p(`/images/game/buildings/parcel-v1/kisla${size}.webp`)),
  ...['', '-sm'].map(size => p(`/images/game/buildings/master-v11/kisla${size}.webp`)),
  ...['kisla', 'medrese', 'depo', 'carsi', 'hamam'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/master-v9/${id}${size}.webp`))),
  ...['', '-sm'].map(size => p(`/images/game/buildings/master-v7/kisla${size}.webp`)),
  p('/images/game/terrain/north-forest-v2.webp'),
  p('/images/game/walls/master-span-v2.webp'),
  p('/images/game/walls/master-tower-v2.webp'),
  p('/images/game/walls/master-gate-v2.webp'),
  p('/images/game/terrain/open-sea-v2.webp'),
  ...['divan', 'kisla', 'medrese'].flatMap(id => ['', '-sm'].map(size => p(`/images/game/foundation/v1/${id}${size}.webp`))),
  ...["divan", "kisla", "medrese", "ambar", "carsi", "hamam", "saray", "elcilik", "konut", "kereste", "liman", "tersane", "kahvehane", "cami", "muze", "marangoz", "mimar", "ormanci", "tasci", "tophane", "bagci", "simyahane", "camci", "mahzen", "gozlukcu", "barutane", "depo", "ticaret_merkezi", "harita_arsivi", "valilik", "korsan_kalesi", "kara_pazar", "siginak", "tekke", "mabet", "karagoz"].flatMap(id => ['', '-sm'].map(size => p(`/images/game/buildings/master-v6/${id}${size}.webp`))),
  p('/images/game/terrain/city-unified-v3.webp'),
  ...['nw','ne','sw','se'].map(id => p(`/images/game/terrain/unified-detail-v3/${id}.webp`)),
  p('/images/game/ui/atlas/register.webp'),
  p('/images/game/ui/campaign/command.webp'),
  p('/images/game/ui/campaign/records.webp'),
  p('/images/game/islands/settlement-map-v2.webp'),
  p('/images/game/ui/island/forest.webp'),
  p('/images/game/ui/island/mine.webp'),
  ...['kahve','kristal','kukurt'].map(id => p(`/images/game/ui/island/mine-${id}.webp`)),
  p('/images/game/ui/construction/ustalar.webp'),
  p('/images/game/ui/culture/muze.webp'),
  p('/images/game/ui/culture/karagoz.webp'),
  p('/images/game/ui/devotion/cami.webp'),
  p('/images/game/ui/devotion/tekke.webp'),
  p('/images/game/ui/devotion/mabet.webp'),
  p('/images/game/ui/devotion/imam.webp'),
  p('/images/game/ui/armament/tophane.webp'),
  p('/images/game/ui/armament/korsan_kalesi.webp'),
  p('/images/game/ui/defense/harita_arsivi.webp'),
  p('/images/game/ui/defense/surlar.webp'),
  p('/images/game/ui/defense/siginak.webp'),
  p('/images/game/ui/maritime/harbor.webp'),
  p('/images/game/ui/maritime/shipyard.webp'),
  p('/images/game/ui/exchange/market.webp'),
  p('/images/game/ui/commerce/bazaar.webp'),
  p('/images/game/ui/commerce/caravanserai.webp'),
  p('/images/game/ui/commerce/shopkeeper.webp'),

  p('/images/game/ui/cost/marangoz.webp'),
  p('/images/game/ui/cost/mimar.webp'),
  p('/images/game/ui/cost/mahzen.webp'),
  p('/images/game/ui/cost/gozlukcu.webp'),
  p('/images/game/ui/cost/barutane.webp'),

  p('/images/game/ui/production/lumber.webp'),
  p('/images/game/ui/production/lumberjack.webp'),
  p('/images/game/ui/production/ormanci.webp'),
  p('/images/game/ui/production/bagci.webp'),
  p('/images/game/ui/production/tasci.webp'),
  p('/images/game/ui/production/camci.webp'),
  p('/images/game/ui/production/simyahane.webp'),
  p('/images/game/ui/storage/warehouse.webp'),
  p('/images/game/ui/storage/depot.webp'),
  p('/images/game/ui/storage/storage-icon.webp'),
  p('/images/game/ui/coffeehouse/terrace.webp'),
  p('/images/game/ui/bathhouse/court.webp'),
  p('/images/game/ui/housing/neighborhood.webp'),
  p('/images/game/ui/people/citizen-figure.webp'),
  p('/images/game/ui/people/scholar-figure.webp'),
  p('/images/game/ui/people/citizens.webp'),
  p('/images/game/ui/people/scholar.webp'),
  p('/images/game/icons/res-ilim-v2.webp'),
  p('/images/game/icons/res-sure.webp'),
  p('/images/game/ui/barracks/army-medallion.webp'),
  p('/images/game/ui/medrese/library.webp'),
  p('/images/game/ui/medrese/scholar.webp'),
  p('/images/game/ui/medrese/student.webp'),
  p('/images/game/ui/barracks/minus-button.webp'),
  p('/images/game/ui/barracks/plus-button.webp'),
  p('/images/game/ui/barracks/slider-thumb.webp'),
  p('/images/game/ui/barracks/max-frame.webp'),
  p('/images/game/ui/barracks/development-icon.webp'),
  p('/images/game/ui/barracks/slider-wood.webp'),
  p('/images/game/ui/barracks/slider-gold.webp'),
  p('/images/game/ui/barracks/heading-ornament.webp'),
  p('/images/game/ui/barracks/portrait-topcu.webp'),
  p('/images/game/ui/barracks/portrait-mizrakci.webp'),
  p('/images/game/ui/barracks/portrait-azap.webp'),
  p('/images/game/ui/barracks/portrait-sapanci.webp'),
  p('/images/game/ui/barracks/portrait-tufekci.webp'),
  p('/images/game/ui/barracks/portrait-kocbasi.webp'),
  p('/images/game/ui/barracks/portrait-mancinik.webp'),
  p('/images/game/ui/barracks/portrait-asci.webp'),
  p('/images/game/ui/barracks/portrait-hekim.webp'),
  p('/images/game/ui/barracks/portrait-deli.webp'),
  p('/images/game/ui/barracks/portrait-humbaraci.webp'),
  p('/images/game/ui/barracks/portrait-hezarfen.webp'),
  p('/images/game/ui/barracks/portrait-lagari.webp'),
  p('/images/game/ui/barracks/paper.webp'),
  p('/images/game/ui/barracks/unit-frame.webp'),
  p('/images/game/ui/barracks/portrait-yeniceri.webp'),
  p('/images/game/ui/barracks/portrait-okcu.webp'),
  p('/images/game/ui/barracks/portrait-sipahi.webp'),
  p('/images/game/ui/barracks/recruit-button.webp'),
  p('/images/game/ui/barracks/courtyard.webp'),
  p('/images/game/ui/barracks/red-silk.webp'),
  p('/fonts/tinos-latin-700-normal.woff2'),
  p('/fonts/tinos-latin-ext-700-normal.woff2'),
  p('/images/game/ui/profile-v2/header.webp'),
  p('/images/game/ui/profile-v2/scene.webp'),
  p('/images/game/ui/profile-v2/summary.webp'),
  p('/images/game/ui/profile-v2/edit.webp'),
  p('/images/game/ui/profile-v2/tabs.webp'),
  p('/images/game/ui/profile-v2/title.webp'),
  p('/images/game/ui/profile-v2/ledger.webp'),
  p('/images/game/ui/profile-v2/honours.webp'),
  p('/images/game/ui/profile-v2/footer.webp'),

  p('/images/game/ui/divan/civic-square.webp'),
  p('/images/game/ui/divan/envoy-scene.webp'),
  p('/images/game/ui/divan/vizier-scene.webp'),
  p('/images/game/ui/approved-court/cloth-mask.webp'),
  p('/images/game/ui/approved-court/page-frame.webp'),
  p('/images/game/ui/approved-court/header-frame.webp'),
  p('/images/game/ui/approved-court/gold-button-frame.webp'),
  p('/images/game/ui/approved-court/tab-frame.webp'),
  p('/images/game/ui/approved-court/alim.webp'),
  p('/images/game/ui/approved-court/back.webp'),
  p('/images/game/ui/approved-court/bell.webp'),
  p('/images/game/ui/approved-court/city.webp'),
  p('/images/game/ui/approved-court/close.webp'),
  p('/images/game/ui/approved-court/construction.webp'),
  p('/images/game/ui/approved-court/crown.webp'),
  p('/images/game/ui/approved-court/desk.webp'),
  p('/images/game/ui/approved-court/drum.webp'),
  p('/images/game/ui/approved-court/hourglass.webp'),
  p('/images/game/ui/approved-court/ilk-zafer.webp'),
  p('/images/game/ui/approved-court/kurucu.webp'),
  p('/images/game/ui/approved-court/laurel.webp'),
  p('/images/game/ui/approved-court/military.webp'),
  p('/images/game/ui/approved-court/motion.webp'),
  p('/images/game/ui/approved-court/nav-alliance.webp'),
  p('/images/game/ui/approved-court/nav-city.webp'),
  p('/images/game/ui/approved-court/nav-island.webp'),
  p('/images/game/ui/approved-court/nav-map.webp'),
  p('/images/game/ui/approved-court/nav-quests.webp'),
  p('/images/game/ui/approved-court/olive.webp'),
  p('/images/game/ui/approved-court/oud.webp'),
  p('/images/game/ui/approved-court/paper.webp'),
  p('/images/game/ui/approved-court/profile-scene.webp'),
  p('/images/game/ui/approved-court/science.webp'),
  p('/images/game/ui/approved-court/seal.webp'),
  p('/images/game/ui/approved-court/sky.webp'),
  p('/images/game/ui/approved-court/standard.webp'),
  p('/images/game/ui/approved-court/tempo.webp'),
  p('/images/game/ui/approved-court/trade.webp'),
  p('/images/game/ui/approved-court/vibration.webp'),
  p('/images/game/ui/approved-court/wood.webp'),

  p('/images/game/terrain/town-square.webp'),
  p('/images/game/terrain/island-harbour.webp'),
  p('/images/game/terrain/treasury-room.webp'),
  p('/images/game/terrain/royal-court.webp'),
  p('/images/game/terrain/admin-desk.webp'),
  p('/images/game/terrain/archive-hall.webp'),
  p('/images/game/terrain/mandates-office.webp'),
  p('/images/game/quests/capital.webp'),
  p('/images/game/quests/builders.webp'),
  p('/images/game/quests/scholar.webp'),
  p('/images/game/quests/army.webp'),
  p('/images/game/quests/harbour.webp'),
  p('/images/game/quests/treasury.webp'),
  ...['wood', 'crest', 'card', 'nav', 'city', 'army', 'research', 'diplo'].map(id => p(`/images/game/ui/reference-bars/${id}.webp`)),
  p('/images/game/terrain/barracks-courtyard.webp'),
  p('/images/game/terrain/title-background.webp'),
  p('/images/game/ui/title-plaque.webp'),
  p('/apple-icon.png'),
  ...["research/ekonomi", "research/bilim", "research/askeri", "research/denizcilik", "research/mitoloji", "portraits/gods", "portraits/rivals", "culture/emblems", "culture/wonders", "medals/achievements", "terrain/battle-land", "terrain/battle-sea"].map(id => p(`/images/game/${id}.webp`)),
  ...["sahil", "zeytin", "akcam", "kizil", "akdeniz", "yalcin", "baglik", "atessiz", "mercan", "sakiz", "lodos", "kartal", "poyraz", "fener", "hisarada", "lalezar"].flatMap(id => [p(`/images/game/islands/${id}.webp`), p(`/images/game/islands/map-${id}.webp`)]),
  p('/images/game/terrain/world-sea.webp'),
  ...["walls/segment-1", "walls/segment-2", "walls/segment-3", "walls/tower-1", "walls/tower-2", "walls/tower-3", "walls/gate-1", "walls/gate-2", "walls/gate-3", "buildings/mine-kahve", "buildings/mine-mermer", "buildings/mine-kristal", "buildings/mine-kukurt", "buildings/forest-hero", "buildings/npc-koy", "buildings/npc-korsan", "buildings/npc-kale", "buildings/scaffold", "buildings/site", "buildings/pazar", "buildings/pier", "buildings/surlar-1", "buildings/surlar-2", "buildings/surlar-3", "ships/ship-a", "ships/ship-b", "ships/blockade", "ships/fishing", "siege/checkpoint"].map(id => p(`/images/game/${id}.webp`)),

  ...["yeniceri", "okcu", "sipahi", "topcu", "kadirga", "kalyon", "nakliye", "casus", "mizrakci", "azap", "sapanci", "tufekci", "kocbasi", "mancinik", "asci", "hekim", "ates_gemisi", "mancinik_gemisi", "deli", "humbaraci", "karamursel", "humbara_gemisi", "ikmal_gemisi", "hezarfen", "lagari", "zenberek_gemisi", "dalgic_gemisi", "buharli_koc", "balon_gemisi"].map(id => p(`/images/game/units/${id}.webp`)),
  p('/'),
  p('/manifest.webmanifest'),
  p('/icon-192.png'),
  p('/icon-512.png'),
  ...["olive-tree", "bush", "flower", "rock", "cypress", "cypress-b", "pine", "plane-tree", "poplar", "fruit-tree", "haystack", "well", "woodpile", "beehives", "tulip-bed", "tulip-clump", "cesme", "tezgah", "bostan", "mezarlik", "degirmen", "fig-tree", "orange-tree", "pomegranate-tree", "reed-clump", "dry-grass", "lavender", "terracotta-pots", "grain-sacks", "stone-bench", "coffee-garden"].map(name => p(`/images/game/decor/${name}-sm.webp`)),
  ...["grass", "dirt", "grass-shade", "grass-dry", "plaza-stone", "cobble", "quay-stone", "shore-sand", "water-shallow", "water-deep", "hills"].map(name => p(`/images/game/terrain/${name}.webp`)),
  ...['city', 'army', 'research', 'diplo'].map(id => p(`/images/game/portraits/advisor-${id}.webp`)),
  ...['res-akce', 'res-kereste', 'res-ilim', 'res-kahve', 'res-mermer', 'res-kristal', 'res-kukurt', 'res-nufus', 'res-sefer', 'res-huzur', 'res-yolsuzluk', 'ui-city', 'ui-island', 'ui-map', 'ui-alliance', 'ui-objectives', 'ui-flag', 'ui-harbour', 'ui-divan', 'ui-offer', 'ui-mail', 'ui-week'].map(name => p(`/images/game/icons/${name}.webp`)),
  ...['page-frame', 'walnut-plate', 'button-gold', 'button-parch', 'button-red', 'ribbon-red', 'medal-frame'].map(name => p(`/images/game/ui/${name}.webp`)),
  ...['divan', 'konut', 'kereste', 'ambar', 'medrese'].map(name => p(`/images/game/buildings/${name}-painted-1-sm.webp`)),
]

// Only the title shell is eagerly fetched; a visited city is cached on demand.
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/images/game/terrain/title-background.webp'].map(p)
const OFFLINE_MARKER = p('/.payitaht-offline-ready')
const LEGACY_PREFIX = 'payitaht-shell-'
const ASSET_PATHS = new Set(ASSETS)

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // Keep the previous installed release as a last resort during the transition.
      .then(keys => Promise.all(keys.filter(key => key.startsWith(LEGACY_PREFIX) && key !== CACHE && key !== PREVIOUS_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

function observedAssets(urls) {
  const nextStatic = p('/_next/static/')
  const gameImages = p('/images/game/')
  return (Array.isArray(urls) ? urls : []).filter(value => {
    try {
      const url = new URL(value)
      return url.origin === self.location.origin &&
        (url.pathname.startsWith(nextStatic) || url.pathname.startsWith(gameImages))
    } catch { return false }
  })
}

async function fillCache(cache, urls, strict) {
  const unique = [...new Set(urls.map(url => new URL(url, self.location.origin).href))]
  for (let offset = 0; offset < unique.length; offset += 16) {
    const sameBatch = unique.slice(offset, offset + 16)
    const missing = (await Promise.all(sameBatch.map(async url => (await cache.match(url)) ? null : url))).filter(Boolean)
    if (!missing.length) continue
    if (strict) await cache.addAll(missing)
    else await Promise.allSettled(missing.map(url => cache.add(url)))
  }
}

function cacheMatch(request, options) {
  return caches.match(request, { ...options, cacheName: CACHE })
    .then(response => response || caches.match(request, { ...options, cacheName: PREVIOUS_CACHE }))
}

// Installing a worker caches fresh HTML before any of the release's hashed chunks
// have been used. Never serve that shell offline ahead of a complete older shell.
async function offlineShell() {
  const root = p('/')
  const staticPrefix = p('/_next/static/')
  const fallbackOrder = [CACHE, PREVIOUS_CACHE]
  for (const cacheName of fallbackOrder) {
    const response = await caches.match(root, { cacheName })
    if (!response?.ok) continue
    const html = await response.clone().text()
    const bootPaths = new Set()
    for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
      // Modern browsers with service-worker support skip the legacy polyfill.
      if (/\snomodule(?:\s|=|>)/i.test(tag)) continue
      const value = tag.match(/\s(?:src|href)="([^"]+)"/i)?.[1]
      if (!value) continue
      let url
      try { url = new URL(value, self.location.origin) } catch { continue }
      if (url.origin === self.location.origin && url.pathname.startsWith(staticPrefix) && /\.(?:js|css)$/.test(url.pathname)) {
        bootPaths.add(url.href)
      }
    }
    if (bootPaths.size && (await Promise.all([...bootPaths].map(url => cacheMatch(url)))).every(asset => asset?.ok)) return response
  }
}

let preparingOffline
self.addEventListener('message', event => {
  const data = event.data
  if (!data || !['CACHE_ASSETS', 'OFFLINE_STATUS', 'PREPARE_OFFLINE'].includes(data.type)) return
  const reply = result => event.ports?.[0]?.postMessage(result)
  const urls = observedAssets(data.urls)
  const work = async () => {
    const cache = await caches.open(CACHE)
    if (data.type === 'CACHE_ASSETS') return fillCache(cache, urls, false)
    if (data.type === 'OFFLINE_STATUS') return reply((await cache.match(OFFLINE_MARKER)) ? 'ready' : 'idle')
    if (!preparingOffline) {
      preparingOffline = (async () => {
        await fillCache(cache, [...urls, ...ASSETS], true)
        await cache.put(OFFLINE_MARKER, new Response('ready'))
      })().finally(() => { preparingOffline = undefined })
    }
    await preparingOffline
    reply('ready')
  }
  event.waitUntil(work().catch(() => reply('error')))
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.get('rsc') === '1') return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && url.pathname === p('/')) {
            const copy = response.clone()
            event.waitUntil(caches.open(CACHE).then(cache => cache.put(p('/'), copy)))
          }
          return response
        })
        .catch(async () => (await offlineShell()) || new Response(
          'Oyunu ilk kez açmak için internet bağlantısı gerekiyor.',
          { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
        )),
    )
    return
  }

  const nextStatic = p('/_next/static/')
  const gameImages = p('/images/game/')

  // Next statik dosyaları hash'li: cache-first güvenli.
  if (url.pathname.startsWith(nextStatic)) {
    event.respondWith(
      cacheMatch(request).then(cached => cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone()
          event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)))
        }
        return response
      })),
    )
    return
  }

  // Oyun görselleri hash'li değil. Yeni deploy'da eski görsel kalmasın:
  // network-first, çevrimdışında cache fallback.
  if (url.pathname.startsWith(gameImages) || ASSET_PATHS.has(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone()
            event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)))
          }
          return response
        })
        .catch(() => cacheMatch(request).then(cached => cached || (ASSET_PATHS.has(url.pathname) ? cacheMatch(url.pathname) : undefined)).then(cached => cached || Response.error())),
    )
  }
})

// Bildirime dokununca oyunu öne getir (açık değilse aç).
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(list => (list[0] ? list[0].focus() : self.clients.openWindow(p('/')))))
})
