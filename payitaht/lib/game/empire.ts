import { standardSailingMs, usesStandardPace, type ProgressionPace } from './core/standard-pace'
import { parseProfile, type Profile } from './profile'
import {
  advance, actionPoints, capacity, freePlots, logEvent, initialGame, parseSave, NEWER_SAVE, tradeCapacity, travelFactor, loadingSpeed,
  BUILDINGS, LUXURY_IDS, LUXURY_NAMES, RESEARCH, RESEARCH_BRANCHES, RESOURCE_NAMES, type Game, type Luxury, type ResearchId, type TradeGood, type UnitId, TRADE_GOODS,
} from './engine'

/** Nakliyeyle taşınabilen her mal: akçe, kereste ve lüks kaynaklar (ilim taşınmaz). */
export type Cargo = TradeGood
export const CARGO_IDS: readonly Cargo[] = TRADE_GOODS
export const CARGO_NAMES = { ...RESOURCE_NAMES, ...LUXURY_NAMES } as Record<Cargo, string>
const isLuxury = (c: Cargo): c is Luxury => (LUXURY_IDS as readonly string[]).includes(c)
function stock(g: Game, c: Cargo) { return isLuxury(c) ? g.luxury[c] : g.resources[c] }
function addStock(g: Game, c: Cargo, n: number) { if (isLuxury(c)) g.luxury[c] += n; else g.resources[c] += n }

/**
 * First playable multi-city foundation. Each city owns a complete, independent
 * Game state; the existing city engine remains the single source of truth for
 * production, buildings, troops, research and plot positions.
 */
export { ISLANDS, type IslandId } from './islands'
import { ISLANDS, type IslandId } from './islands'
import { coastalSettlement } from './island-geography'
import { ensureDaily, parseDaily, type Daily } from './daily'
import { parseMilestones } from './milestones'
import { advanceWorld, parseWorld, type World } from './rivals'
import { worldNews } from './ai'
import { SEASONS, seasonChanges } from './events'
import { actionsInUse, advanceMissions, advanceSieges, advanceThreats, idleMerchants, siegeBlock, type Siege, merchantShipPrice, parseMissionState, shipCargo, totalMerchants, type Mission, type NpcState, type Report, type Threat } from './expeditions'
export const COLONY_COST = { gold: 1100, wood: 1500 } as const
export const COLONY_START_RESOURCES = { gold: 250, wood: 400, knowledge: 0 } as const
export const COLONY_SHIPS = 3
export const MAX_CITIES = 12
const CITY_NAMES = ['Yeni Sahil', 'Akçaşehir', 'Yeni Liman', 'Yelkenhisar', 'Kervansaray', 'Yeni Hisar', 'Mavikent']

export type CityRecord = { id: string; islandId: IslandId; name: string; game: Game; emblem?: EmblemId; coastalSite?: string }
/** ŞEHİR NİŞANI (Ikariam'daki şehir nişanı): adada şehrin üstünde dalgalanır; Divanhane seviyesiyle açılır. */
export const EMBLEMS = {
  sancak: { name: 'Al sancak', divan: 1 }, lale: { name: 'Lale', divan: 1 }, zeytin: { name: 'Zeytin dalı', divan: 3 },
  gemi: { name: 'Kadırga', divan: 5 }, kule: { name: 'Burç', divan: 7 }, kartal: { name: 'Çift başlı kartal', divan: 10 },
  yildiz: { name: 'Sekiz köşe yıldız', divan: 12 }, tugra: { name: 'Tuğra', divan: 15 },
} as const
export type EmblemId = keyof typeof EMBLEMS
export const EMBLEM_IDS = Object.keys(EMBLEMS) as EmblemId[]
export function setCityEmblem(source: Empire, cityId: string, emblem: EmblemId, now: number): { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const city = empire.cities.find(c => c.id === cityId)
  if (!city || !EMBLEMS[emblem]) return { empire, error: 'Bilinmeyen nişan.' }
  if (city.game.buildings.divan < EMBLEMS[emblem].divan) return { empire, error: `Bu nişan için Divanhane ${EMBLEMS[emblem].divan}. seviye gerekli.` }
  city.emblem = emblem
  logEvent(city.game, `${city.name} yeni nişanını astı: ${EMBLEMS[emblem].name}.`, now)
  return { empire }
}
export type Shipment = {
  id: string; from: string; to: string; resource: Cargo
  amount: number; eta: number
  /** Only new 1× shipments store a fixed end of loading. */
  loadedAt?: number
  /** Yükü taşıyan gemi sayısı (ortak ticaret filosundan). */
  ships?: number
}
/** İmparatorluk kaydının şema sürümü (şehir kayıtlarınınki engine.ts'te GAME_SCHEMA). */
export const EMPIRE_SCHEMA = 2
/**
 * İmparatorluk kaydı göçü (ham JSON üzerinde, şehirler ayrıştırılmadan önce):
 *   1 → 2 (0.42): lüks kaynak "uzum" (üzüm) → "kahve". Kimlik kayıtta yalnız
 *   lüks kaynak adı olarak geçer (stok, maden, nakliye, teklif, birlik bedeli).
 * Aynı sürümde ilim nakliyeden, taş oyundan çıktı; yoldaki o mallar
 * dropRemovedGoods ile sahibine döner (taş 1:1 akçe olarak).
 */
function migrateEmpireRaw(raw: string, version: number | undefined): string {
  if (version === undefined || version < 2) raw = raw.replace(/"uzum"/g, '"kahve"')
  return raw
}
export type ColonyVoyage = { from: string; islandId: IslandId; coastalSite?: string; departAt: number; eta: number; ships: number }
export type Empire = {
  version: 2; activeCityId: string; cities: CityRecord[]
  shipments: Shipment[]; nextId: number
  /** Optional in standard worlds: one settlement expedition paid for at departure. */
  colonyVoyage?: ColonyVoyage
  /** Adadaki yerleşimlere giden casus/sefer görevleri. */
  missions?: Mission[]
  /** Savaş ve casusluk raporları (en yeni başta, en fazla 30). */
  reports?: Report[]
  /** Bağımsız yerleşimlerin seviyesi ve son yağma zamanı. */
  npcs?: Record<string, NpcState>
  /** Şehirlere yaklaşan korsan baskınları. */
  threats?: Threat[]
  /** Her şehrin bir sonraki baskın zamanı (acemi koruması bitince). */
  nextThreat?: Record<string, number>
  /** İmparatorluk sayaçları (günlük görevler). */
  stats?: { raids: number; spies: number; piracy: number; shipments: number }
  /** Günlük görevler ve giriş serisi. */
  daily?: Daily
  /** Ödülü alınmış büyük hedefler (lib/game/milestones). */
  milestones?: string[]
  /** Yapay rakip hükümdarlar, ittifak, mesajlar, pazar. */
  world?: World
  /** Hükümdar profili: ad, arma, düstur. */
  profile?: Profile
  /** Yapay rakiplerin işgal ettiği şehirler ve abluka ettiği limanlar. */
  sieges?: Siege[]
  /** Başkentin kimliği (yoksa ilk şehir, city-1). Saray taşınınca değişir. */
  capitalId?: string
  /** Başkentin son taşındığı an (bekleme süresi için). */
  capitalMovedAt?: number
}

export function initialEmpire(now: number, pace?: ProgressionPace): Empire {
  return {
    version: 2, activeCityId: 'city-1',
    cities: [{ id: 'city-1', islandId: 'sahil', name: 'Sahilhisar', game: initialGame(now, pace) }],
    shipments: [], nextId: 2, missions: [], reports: [], npcs: {}, threats: [], nextThreat: {},
  }
}
/** Başkentin kimliği ve kaydı (Saray yalnız burada kurulur). */
export function capitalId(empire: Empire) { return empire.capitalId ?? 'city-1' }
export function capitalCity(empire: Empire): CityRecord {
  return empire.cities.find(c => c.id === capitalId(empire)) ?? empire.cities[0]
}
export const CAPITAL_MOVE_COOLDOWN_MS = 24 * 3600_000
export function activeCity(empire: Empire): CityRecord {
  return empire.cities.find(city => city.id === empire.activeCityId) ?? empire.cities[0]
}
export function islandOf(city: CityRecord) {
  return ISLANDS.find(island => island.id === city.islandId)!
}
const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0

/** Legacy single-city saves become an empire without modifying the saved city. */
type Loose = { good?: string; resource?: string; amount?: number; left?: number; cityId?: string; from?: string }
/**
 * 0.42 öncesi kayıtlarda yolda kalan ilim ve taş: gemideki ilim çıktığı şehre,
 * taş (sevkiyat, pazar teklifi, rakip teslimatı, ganimet) akçe olarak sahibine döner.
 * Rakip önerilerindeki taş takası düşer. Eski mal yoksa hiçbir şeye dokunmaz.
 */
function dropRemovedGoods(obj: Empire, cities: CityRecord[]) {
  const n = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0
  const give = (cityId: unknown, key: 'gold' | 'knowledge', amount: number) => {
    const city = cities.find(c => c.id === cityId)
    if (city && amount > 0) city.game.resources[key] += amount
  }
  obj.shipments = obj.shipments.filter(s => {
    const r = (s as Loose | null)?.resource
    if (r === 'knowledge') give(s.from, 'knowledge', n(s.amount))
    else if (r === 'stone') give(s.from, 'gold', n(s.amount))
    else return true
    return false
  })
  const w = obj.world as unknown as { offers?: Loose[]; deliveries?: Loose[]; proposals?: { give?: Loose; want?: Loose }[] } | undefined
  if (w && typeof w === 'object') {
    if (Array.isArray(w.offers)) w.offers = w.offers.filter(o => o?.good !== 'stone' || (give(o.cityId, 'gold', n(o.left)), false))
    if (Array.isArray(w.deliveries)) w.deliveries = w.deliveries.filter(d => d?.good !== 'stone' || (give(d.cityId, 'gold', n(d.amount)), false))
    if (Array.isArray(w.proposals)) w.proposals = w.proposals.filter(p => p?.give?.good !== 'stone' && p?.want?.good !== 'stone')
  }
  for (const m of (obj.missions ?? []) as unknown as { loot?: Record<string, number> }[]) {
    if (m?.loot && 'stone' in m.loot) {
      m.loot.gold = (Number.isFinite(m.loot.gold) ? m.loot.gold : 0) + n(m.loot.stone)
      delete m.loot.stone
    }
  }
}

export function parseEmpire(source: string): Empire {
  const first: unknown = JSON.parse(source)
  if (!first || typeof first !== 'object') throw new Error('Kayıt okunamadı.')
  const isEmpire = 'cities' in first && 'version' in first && typeof first.version === 'number'
  // İmparatorluk şeması EMPIRE_SCHEMA; şehir kayıtları ayrıca kendi zincirinden geçer.
  if (isEmpire && (first.version as number) > EMPIRE_SCHEMA) throw new Error(NEWER_SAVE)
  const raw = migrateEmpireRaw(source, isEmpire ? first.version as number : undefined)
  const parsed = JSON.parse(raw) as object
  if (!isEmpire) {
    const legacy = parseSave(raw)
    return { ...initialEmpire(legacy.updatedAt), cities: [
      { id: 'city-1', islandId: 'sahil', name: 'Sahilhisar', game: legacy },
    ] }
  }
  const obj = parsed as Empire
  if (!Array.isArray(obj.cities) || obj.cities.length < 1 || obj.cities.length > MAX_CITIES ||
      !Number.isSafeInteger(obj.nextId) || obj.nextId < 2 ||
      !Array.isArray(obj.shipments) || obj.shipments.length > MAX_CITIES ||
      typeof obj.activeCityId !== 'string') throw new Error('Şehir kayıtları okunamadı.')
  const ids = new Set<string>(), islandIds = new Set<string>()
  const cities: CityRecord[] = obj.cities.map(city => {
    if (!city || typeof city.id !== 'string' || !/^city-[1-9]\d*$/.test(city.id) ||
        ids.has(city.id) || islandIds.has(city.islandId) ||
        !ISLANDS.some(island => island.id === city.islandId) ||
        typeof city.name !== 'string' || city.name.length < 1 || city.name.length > 40 ||
        (city.emblem !== undefined && !EMBLEM_IDS.includes(city.emblem)) ||
        (city.coastalSite !== undefined && (typeof city.coastalSite !== 'string' || !coastalSettlement(city.islandId, city.coastalSite))) ||
        !city.game || typeof city.game !== 'object') throw new Error('Şehir kayıtları okunamadı.')
    ids.add(city.id); islandIds.add(city.islandId)
    // Run the existing save migration and validations for EVERY city.
    const game = parseSave(JSON.stringify(city.game))
    // Madenin kaynağı adadan gelir (eski kayıtlarda alan yoktu).
    const island = ISLANDS.find(island => island.id === city.islandId)!
    game.mine.specialty = island.luxury
    game.temple.wonder = island.wonder
    return { ...city, game }
  })
  const cap = obj.capitalId ?? 'city-1'
  if (!ids.has(obj.activeCityId) || typeof cap !== 'string' || !ids.has(cap) ||
      (obj.capitalMovedAt !== undefined && !finite(obj.capitalMovedAt))) {
    throw new Error('Başkent kaydı okunamadı.')
  }
  const voyage = obj.colonyVoyage
  if (voyage !== undefined && (!voyage || typeof voyage !== 'object' ||
      voyage.from !== cap || !cities.find(c => c.id === cap && usesStandardPace(c.game)) ||
      cities.length >= MAX_CITIES || cities.some(c => c.islandId === voyage.islandId) ||
      !ISLANDS.some(i => i.id === voyage.islandId) ||
      (voyage.coastalSite !== undefined && (typeof voyage.coastalSite !== 'string' || !coastalSettlement(voyage.islandId, voyage.coastalSite))) ||
      !Number.isSafeInteger(voyage.departAt) || voyage.departAt < 0 || !Number.isSafeInteger(voyage.eta) || voyage.eta <= voyage.departAt ||
      voyage.eta <= Math.max(...cities.map(c => c.game.updatedAt)) || voyage.ships !== COLONY_SHIPS)) {
    throw new Error('Koloni seferi kaydı okunamadı.')
  }
  dropRemovedGoods(obj, cities)
  const shipments: Shipment[] = obj.shipments.map(s => {
    if (!s || typeof s.id !== 'string' || s.id.length > 80 || !ids.has(s.from) || !ids.has(s.to) ||
        s.from === s.to || !CARGO_IDS.includes(s.resource) ||
        !Number.isInteger(s.amount) || s.amount <= 0 || s.amount > 100_000 ||
        !finite(s.eta) || (s.loadedAt !== undefined && (!Number.isSafeInteger(s.loadedAt) || s.loadedAt < 0 || s.loadedAt >= s.eta)) ||
        (s.ships !== undefined && (!Number.isInteger(s.ships) || s.ships < 0))) throw new Error('Nakliye kaydı okunamadı.')
    return { ...s }
  })
  if (new Set(shipments.map(s => s.from)).size !== shipments.length ||
      new Set(shipments.map(s => s.id)).size !== shipments.length) throw new Error('Nakliye kaydı okunamadı.')
  const extra = parseMissionState(obj as unknown as Record<string, unknown>, ids)
  const st = obj.stats
  if (st !== undefined && !(['raids', 'spies', 'piracy', 'shipments'] as const).every(k => finite(st?.[k]))) throw new Error('Sayaç kaydı okunamadı.')
  const daily = parseDaily(obj.daily)
  const milestones = parseMilestones(obj.milestones)
  const worldState = parseWorld(obj.world, ids)
  const profile = parseProfile(obj.profile)
  return {
    version: 2, activeCityId: obj.activeCityId, cities, shipments, nextId: obj.nextId, ...extra,
    ...(st ? { stats: { ...st } } : {}), ...(daily ? { daily } : {}), ...(milestones ? { milestones } : {}), ...(worldState ? { world: worldState } : {}),
    ...(profile ? { profile } : {}),
    ...(voyage ? { colonyVoyage: { ...voyage } } : {}),
    ...(obj.capitalId ? { capitalId: obj.capitalId } : {}), ...(obj.capitalMovedAt !== undefined ? { capitalMovedAt: obj.capitalMovedAt } : {}),
  }
}

/** İmparatorluk sayacını artırır. */
export function bump(empire: Empire, key: 'raids' | 'spies' | 'piracy' | 'shipments') {
  empire.stats = { raids: 0, spies: 0, piracy: 0, shipments: 0, ...empire.stats }
  empire.stats[key] += 1
}

/** Şehrin adını değiştirir. */
export function renameCity(source: Empire, cityId: string, name: string, now: number): { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const city = empire.cities.find(c => c.id === cityId)
  const clean = name.replace(/\s+/g, ' ').trim()
  if (!city) return { empire, error: 'Şehir bulunamadı.' }
  if (clean.length < 2 || clean.length > 24) return { empire, error: 'Şehir adı 2-24 harf olmalı.' }
  if (empire.cities.some(c => c.id !== cityId && c.name.toLocaleLowerCase('tr') === clean.toLocaleLowerCase('tr'))) return { empire, error: 'Bu adda bir şehrin zaten var.' }
  logEvent(city.game, `${city.name} artık ${clean} adıyla anılıyor.`, now)
  city.name = clean
  return { empire }
}

/**
 * İMPARATORLUK GENELİ (Ikariam gibi): araştırmalar, "Gelecek" seviyeleri,
 * yönetim biçimi ve Tophane yükseltmeleri bütün şehirlerde ortaktır. Kayıtta
 * her şehir kendi kopyasını taşır (kayıt biçimi değişmez); bu işlev onları
 * her ilerlemede ve her komuttan sonra birleştirir:
 *   - araştırma: herhangi bir şehirde biten her şehirde bitmiş sayılır;
 *     başka şehirde biten bir araştırma burada sürüyorsa iptal edilip ilimi iade edilir,
 *   - Gelecek seviyesi ve Tophane yükseltmesi: en yüksek olan geçerli,
 *   - yönetim biçimi: en son değiştirilen geçerli (kargaşa süresiyle birlikte).
 */
export function syncShared(empire: Empire, now: number) {
  const cities = empire.cities
  const research: ResearchId[] = []
  for (const c of cities) for (const id of c.game.research) if (!research.includes(id)) research.push(id)
  const future = { ...cities[0].game.future }
  for (const c of cities) for (const b of RESEARCH_BRANCHES) future[b.key] = Math.max(future[b.key] ?? 0, c.game.future[b.key] ?? 0)
  const upgrades: Game['upgrades'] = {}
  for (const c of cities) for (const [id, u] of Object.entries(c.game.upgrades) as [UnitId, { atk: number; def: number }][]) {
    const cur = upgrades[id] ?? { atk: 0, def: 0 }
    upgrades[id] = { atk: Math.max(cur.atk, u.atk), def: Math.max(cur.def, u.def) }
  }
  const cap = capitalId(empire)
  const gov = [...cities].sort((a, b) => (b.game.government.changedAt - a.game.government.changedAt) || (a.id === cap ? -1 : b.id === cap ? 1 : 0))[0].game.government
  for (const c of cities) {
    const g = c.game
    if (g.study && research.includes(g.study.id as ResearchId)) {
      // Aynı araştırma başka şehirde bitti: buradaki iş boşa gitmesin.
      g.resources.knowledge += RESEARCH[g.study.id as ResearchId].cost
      logEvent(g, `${RESEARCH[g.study.id as ResearchId].name} başka bir şehrinde tamamlandı; ilim iade edildi.`, now)
      g.study = null
    }
    g.research = [...research]
    g.future = { ...future }
    g.upgrades = structuredClone(upgrades)
    g.government = { ...gov }
    g.empire = { cities: cities.length, capital: c.id === cap, studying: cities.filter(o => o !== c && o.game.study).map(o => o.game.study!.id as ResearchId) }
  }
}

export function advanceEmpire(source: Empire, now: number): Empire {
  return advanceEmpireClock(source, now, true)
}

function advanceEmpireClock(source: Empire, now: number, landVoyage: boolean): Empire {
  const empire = structuredClone(source)
  const voyage = empire.colonyVoyage
  if (landVoyage && voyage && now >= voyage.eta) {
    // Settle at the actual arrival, before calculating the rest of an absence.
    // Keep the fleet committed through the pre-landing tick. Disabling the
    // settlement step for that tick prevents re-entry.
    const before = advanceEmpireClock(empire, voyage.eta, false)
    delete before.colonyVoyage
    const island = ISLANDS.find(i => i.id === voyage.islandId)!
    registerColony(before, island, voyage.eta, voyage.coastalSite, false)
    return now === voyage.eta ? before : advanceEmpireClock(before, now, false)
  }
  // Yolsuzluk ve Saray/Valilik kuralı için her şehir imparatorluktaki yerini bilir.
  for (const city of empire.cities) {
    city.game.empire = { cities: empire.cities.length, capital: city.id === capitalId(empire) }
    // Cami'nin mucizesi şehrin adasındaki harikadan gelir.
    city.game.temple.wonder = islandOf(city).wonder
  }
  for (const city of empire.cities) city.game = advance(city.game, now)
  syncShared(empire, now)
  const pending: Shipment[] = []
  for (const shipment of empire.shipments) {
    if (now < shipment.eta) { pending.push(shipment); continue }
    const destination = empire.cities.find(city => city.id === shipment.to)!
    const free = Math.max(0, Math.floor(capacity(destination.game) - stock(destination.game, shipment.resource)))
    const delivered = Math.min(shipment.amount, free)
    addStock(destination.game, shipment.resource, delivered)
    const remainder = shipment.amount - delivered
    if (remainder > 0) pending.push({ ...shipment, amount: remainder })
    // Cargo waits at the receiving harbour if its warehouse is full. Nothing
    // is silently destroyed and ships remain reserved until fully unloaded.
  }
  empire.shipments = pending
  advanceMissions(empire, now)
  advanceThreats(empire, now)
  advanceSieges(empire, now)
  ensureDaily(empire, now)
  advanceWorld(empire, now)
  announceSeasons(empire, Math.max(...source.cities.map(c => c.game.updatedAt)), now)
  return empire
}

/** Haftalık olay başlayınca ve bitince şehir günlüğüne ve dünya haberlerine yazılır (V2 Faz 5.6). */
function announceSeasons(empire: Empire, from: number, to: number) {
  for (const ch of seasonChanges(from, to)) {
    const S = SEASONS[ch.id]
    const text = `${S.name}: ${ch.kind === 'start' ? `${S.start} ${S.effect}` : S.end}`
    for (const c of empire.cities) logEvent(c.game, text, ch.time)
    worldNews(empire, ch.time, ch.id === 'korsan' ? 'savas' : ch.id === 'kervan' ? 'ticaret' : 'buyume', text, [])
  }
}

/** Ticaret Limanı'ndan bir ticaret gemisi satın al (fiyat her gemiyle artar; gemi ortak filoya katılır). */
export function buyMerchantShip(source: Empire, now: number): { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const city = activeCity(empire)
  if (city.game.buildings.liman < 1) return { empire, error: 'Gemi satın almak için bu şehirde Ticaret Limanı gerekli.' }
  const price = merchantShipPrice(totalMerchants(empire))
  if (city.game.resources.gold < price) return { empire, error: `${price} akçe gerekli.` }
  city.game.resources.gold -= price
  city.game.army.nakliye += 1
  logEvent(city.game, `Limana yeni bir ticaret gemisi katıldı (${price} akçe).`, now)
  return { empire }
}

/** Başkent + her bitmiş Saray seviyesi başına bir koloni. */
export function colonyPalaceLevel(empire: Empire) {
  return empire.cities.length
}

/** İlk sefer aynı kalır; her ek koloni başlangıç erzağının yarısı kadar ek ikmal ister. */
export function nextColonyCost(empire: Empire) {
  const factor = 1 + 0.5 * (empire.cities.length - 1)
  return { gold: Math.ceil(COLONY_COST.gold * factor), wood: Math.ceil(COLONY_COST.wood * factor) }
}

/** The atlas and the founding command use the same current capital and fleet requirements. */
export function colonyPreparation(empire: Empire): { blockers: string[]; next: string | null } {
  if (empire.cities.length >= MAX_CITIES) return { blockers: ['Şehir sınırına ulaştın.'], next: null }
  const capital = capitalCity(empire).game
  if (empire.colonyVoyage) return { blockers: ['Koloni seferi yolda; aynı anda yalnız bir sefer yapılabilir.'], next: 'Önce yoldaki gemilerin varmasını bekle.' }
  const palaceNeed = colonyPalaceLevel(empire)
  const blockers: string[] = []
  let next: string | null = null
  const queued = (id: 'divan' | 'saray' | 'liman') => capital.queue.some(job => job.id === id)
  const buildHint = (id: 'saray' | 'liman', level: number) => {
    const prerequisite = BUILDINGS[id].needs
    if (prerequisite?.id === 'divan' && capital.buildings.divan < prerequisite.level) {
      return queued('divan') ? 'Başkentte Divanhane yükseltmesinin bitmesini bekle.'
        : `Başkentte Divanhane’yi ${prerequisite.level}. seviyeye yükselt. Böylece ${BUILDINGS[id].name} açılır.`
    }
    if (queued(id)) return `Başkentte ${BUILDINGS[id].name} inşaatının bitmesini bekle.`
    if (capital.buildings[id] === 0) return `Başkentte ${BUILDINGS[id].name} kur.`
    return `Başkentte ${BUILDINGS[id].name} binasını ${level}. seviyeye yükselt.`
  }
  if (!capital.research.includes('genisleme')) {
    blockers.push('Başkentte Genişleme araştırması tamamlanmalı.')
    const required = RESEARCH.genisleme.required
    next = capital.study?.id === 'genisleme' ? 'Genişleme araştırmasının bitmesini bekle.'
      : !capital.research.includes('pusula') ? 'Medrese’de önce Pusula, ardından Genişleme araştırmasını tamamla.'
      : capital.buildings.medrese < required ? `Başkentte Medrese’yi ${required}. seviyeye çıkar; ardından Genişleme’yi araştır.`
      : 'Medrese’de Denizcilik dalından Genişleme araştırmasını tamamla.'
    if (usesStandardPace(capital)) {
      const target = capital.research.includes('pusula') ? 'genisleme' : 'pusula'
      const lesson = RESEARCH[target]
      const academyGate = BUILDINGS.medrese.needs!
      if (capital.buildings[academyGate.id] < academyGate.level) {
        next = queued('divan') ? 'Divanhane yükseltmesinin bitmesini bekle; ardından Medrese’yi kur.'
          : `Önce Divanhane’yi ${academyGate.level}. seviyeye yükselt; böylece Medrese açılır.`
      } else if (capital.buildings.medrese < lesson.required) {
        next = capital.queue.some(job => job.id === 'medrese')
          ? `Medrese inşaatının bitmesini bekle; ${lesson.name} için ${lesson.required}. seviye gerekli.`
          : capital.buildings.medrese === 0 ? `Başkentte Medrese’yi kur; ${lesson.name} için ${lesson.required}. seviyeye ulaş.`
            : `Başkentte Medrese’yi ${lesson.required}. seviyeye yükselt; ardından ${lesson.name} araştırmasını aç.`
      }
    }
  }
  if (capital.buildings.saray < palaceNeed) {
    blockers.push(`Başkentte Saray ${palaceNeed}. seviye olmalı.`)
    next ??= buildHint('saray', palaceNeed)
  }
  if (capital.buildings.liman < 1) {
    blockers.push('Başkentte Ticaret Limanı gerekli.')
    next ??= buildHint('liman', 1)
  }
  const idle = idleMerchants(empire)
  if (idle < COLONY_SHIPS) {
    blockers.push(`Boş ticaret gemisi: ${idle}/${COLONY_SHIPS}.`)
    const owned = totalMerchants(empire)
    if (next === null) {
      if (owned >= COLONY_SHIPS) {
        next = `Seferdeki ticaret gemilerinin dönmesini bekle. ${COLONY_SHIPS - idle} geminin daha boşa çıkması gerekiyor.`
      } else {
        const price = merchantShipPrice(owned)
        const short = Math.ceil(price - capital.resources.gold)
        next = short > 0
          ? `Bir sonraki gemi için başkentte ${short.toLocaleString('tr-TR')} akçe daha biriktir.`
          : `Başkentteki Ticaret Limanı’ndan bir gemi al (${price.toLocaleString('tr-TR')} akçe). ${owned}/${COLONY_SHIPS} gemin var.`
      }
    }
  }
  if (usesStandardPace(capital) && actionsInUse(empire, capitalId(empire)) >= actionPoints(capital)) {
    blockers.push('Başkentte boş sefer hakkı yok.')
    next ??= 'Başkentteki seferlerden birinin tamamlanmasını bekle.'
  }
  const deficits: string[] = []
  for (const [resource, amount] of Object.entries(nextColonyCost(empire)) as [keyof typeof COLONY_COST, number][]) {
    const deficit = Math.ceil(amount - capital.resources[resource])
    if (deficit > 0) {
      const shortage = `${deficit.toLocaleString('tr-TR')} ${resource === 'gold' ? 'akçe' : 'kereste'}`
      blockers.push(`Başkentte ${deficit} ${resource === 'gold' ? 'akçe' : 'kereste'} eksik.`)
      deficits.push(shortage)
    }
  }
  if (deficits.length) next ??= `Başkentte ${deficits.join(' ve ')} biriktir.`
  return { blockers, next }
}

export function colonyBlockers(empire: Empire): string[] {
  return colonyPreparation(empire).blockers
}

export function foundColony(source: Empire, islandId: IslandId, now: number, coastalSite?: string):
  { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const island = ISLANDS.find(i => i.id === islandId)
  if (!island) return { empire, error: 'Bilinmeyen ada.' }
  if (coastalSite !== undefined && !coastalSettlement(islandId, coastalSite)) return { empire, error: 'Bu kıyı yerleşimi bulunamadı.' }
  if (empire.cities.some(city => city.islandId === islandId)) {
    return { empire, error: 'Bu adada zaten bir şehrin var.' }
  }
  const [error] = colonyBlockers(empire)
  if (error) return { empire, error }
  const capital = capitalCity(empire).game
  for (const [resource, amount] of Object.entries(nextColonyCost(empire)) as [keyof typeof COLONY_COST, number][]) {
    capital.resources[resource] -= amount
  }
  if (usesStandardPace(capital)) {
    empire.colonyVoyage = { from: capitalId(empire), islandId, ...(coastalSite !== undefined ? { coastalSite } : {}), departAt: Math.ceil(now), eta: Math.ceil(now) + colonyVoyageDuration(empire, islandId), ships: COLONY_SHIPS }
    logEvent(capital, `${island.name} için koloni gemileri yola çıktı.`, now)
  } else registerColony(empire, island, now, coastalSite, true)
  return { empire }
}

/** Payitaht's 1× settling route, based on distance and the departure city's bonuses. */
export function colonyVoyageDuration(empire: Empire, islandId: IslandId): number {
  const capital = capitalCity(empire), from = islandOf(capital), to = ISLANDS.find(i => i.id === islandId)
  if (!usesStandardPace(capital.game) || !to || from.id === to.id) return 0
  const distance = Math.hypot(from.x - to.x, from.y - to.y)
  const factor = travelFactor(capital.game) * (capital.game.research.includes('haritacilik') ? .85 : 1)
  const loading = nextColonyCost(empire).wood / loadingSpeed(capital.game)
  return Math.round((loading + Math.max(15, (12 + distance * 8) * factor)) * 60_000)
}
function registerColony(empire: Empire, island: typeof ISLANDS[number], now: number, coastalSite: string | undefined, select: boolean) {
  const capital = capitalCity(empire)
  const islandId = island.id
  const city = initialGame(now, capital.game.progressionPace)
  // A colony is a fully playable, independent city. It starts with a compact
  // settlement and provisions, not with copies of the capital's resources.
  city.resources = { ...COLONY_START_RESOURCES }
  // Araştırma, yönetim ve yükseltmeler imparatorluk geneli: syncShared başkentten kopyalar.
  city.army.nakliye = 0
  city.mine = { specialty: island.luxury, level: 1, wood: 0, miners: 0 }
  city.temple = { ...city.temple, wonder: island.wonder }
  city.log = [{ text: `${island.name} üzerinde yeni bir yerleşim kuruldu.`, time: now }]
  const id = `city-${empire.nextId++}`
  const name = CITY_NAMES[empire.cities.length - 1] ?? `Yeni Şehir ${empire.cities.length + 1}`
  empire.cities.push({ id, islandId, name, game: city, ...(coastalSite === undefined ? {} : { coastalSite }) })
  if (select) empire.activeCityId = id
  else logEvent(capital.game, `Koloni gemileri ${island.name} kıyısına vardı. ${name} kuruldu.`, now)
  syncShared(empire, now)
}

/**
 * BAŞKENTİ TAŞI (Ikariam'da sarayı başka şehre kurmak): eski başkentin Sarayı
 * yıkılır, yeni başkentte Valilik kalkar ve 1. seviye Saray kurulur. Bir gün
 * bekleme süresi vardır.
 */
export function moveCapital(source: Empire, cityId: string, now: number): { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const target = empire.cities.find(c => c.id === cityId)
  const old = capitalCity(empire)
  if (empire.colonyVoyage) return { empire, error: 'Koloni gemileri varmadan başkent taşınamaz.' }
  if (!target) return { empire, error: 'Şehir bulunamadı.' }
  if (target.id === old.id) return { empire, error: 'Bu şehir zaten başkent.' }
  if (empire.capitalMovedAt !== undefined && now < empire.capitalMovedAt + CAPITAL_MOVE_COOLDOWN_MS) return { empire, error: 'Başkent bir günde bir kez taşınabilir.' }
  if (target.game.buildings.divan < 3) return { empire, error: 'Yeni başkentte Divanhane en az 3. seviye olmalı.' }
  const g = target.game
  if (g.queue.some(j => j.id === 'valilik' || j.id === 'saray') || old.game.queue.some(j => j.id === 'saray')) return { empire, error: 'Saray ya da Valilik inşaatı sürerken başkent taşınamaz.' }
  const plot = g.placement.valilik ?? freePlots(g, 'sehir')[0]
  if (plot === undefined || plot === null) return { empire, error: 'Yeni başkentte Saray için boş arsa gerekli.' }
  g.buildings.valilik = 0; g.placement.valilik = null
  g.buildings.saray = 1; g.placement.saray = plot
  old.game.buildings.saray = 0; old.game.placement.saray = null
  empire.capitalId = target.id
  empire.capitalMovedAt = now
  logEvent(g, `Saray kuruldu: ${target.name} artık başkent.`, now)
  logEvent(old.game, `Saray ${target.name} şehrine taşındı; ${old.name} artık bir koloni.`, now)
  return { empire }
}

/** Seferdeki, yoldaki ya da kuşatılan bir şehir terk edilemez; bu şehri bağlayan işleri sayar. */
function cityBusy(empire: Empire, cityId: string) {
  return (empire.missions ?? []).some(m => m.cityId === cityId || (m.kind === 'deploy' && m.npcId === cityId)) ||
    empire.shipments.some(s => s.from === cityId || s.to === cityId) ||
    (empire.world?.deliveries ?? []).some(d => d.cityId === cityId && d.departAt !== undefined) ||
    (empire.threats ?? []).some(t => t.cityId === cityId) || (empire.sieges ?? []).some(s => s.cityId === cityId)
}
/**
 * KOLONİYİ TERK ET (Ikariam gibi): şehir, binaları, ambarı ve oradaki ordu
 * kaybolur. Ticaret gemileri ortak filoda kalır (başkente geçer). Başkent
 * terk edilemez.
 */
export function abandonCity(source: Empire, cityId: string, now: number): { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const city = empire.cities.find(c => c.id === cityId)
  if (!city) return { empire, error: 'Şehir bulunamadı.' }
  if (city.id === capitalId(empire)) return { empire, error: 'Başkent terk edilemez. Önce başkenti taşı.' }
  if (cityBusy(empire, cityId)) return { empire, error: 'Bu şehrin yoldaki ordusu, nakliyesi ya da kapısında düşman var; önce bunlar bitsin.' }
  const capital = capitalCity(empire)
  capital.game.army.nakliye += city.game.army.nakliye
  empire.cities = empire.cities.filter(c => c.id !== cityId)
  if (empire.activeCityId === cityId) empire.activeCityId = capital.id
  if (empire.nextThreat) delete empire.nextThreat[cityId]
  empire.reports = (empire.reports ?? []).filter(r => r.cityId !== cityId)
  if (empire.world) {
    empire.world.offers = empire.world.offers.filter(o => o.cityId !== cityId)
    empire.world.deliveries = empire.world.deliveries.filter(d => d.cityId !== cityId)
    if (empire.world.spies) empire.world.spies = empire.world.spies.filter(x => x.cityId !== cityId)
    if (empire.world.expelAt) delete empire.world.expelAt[cityId]
  }
  logEvent(capital.game, `${city.name} terk edildi. Halkı ve binaları ${islandOf(city).name} adasında kaldı.`, now)
  return { empire }
}

export function shipmentReason(empire: Empire, to: string, resource: Cargo, amount: number): string | undefined {
  const from = activeCity(empire)
  const destination = empire.cities.find(city => city.id === to)
  if (!destination || from.id === to) return 'Geçerli bir hedef şehir seç.'
  if (!CARGO_IDS.includes(resource) ||
      !Number.isSafeInteger(amount) || amount <= 0) return 'Geçersiz kaynak miktarı.'
  if (from.game.buildings.liman < 1) return 'Önce bu şehirde Ticaret Limanı kur.'
  const blocked = siegeBlock(empire, from.id, true) ?? siegeBlock(empire, to, true)
  if (blocked) return blocked
  if (empire.shipments.some(s => s.from === from.id)) return 'Bu şehrin nakliye gemileri seferde.'
  if ((empire.missions ?? []).filter(m => m.cityId === from.id).length + Number(empire.colonyVoyage?.from === from.id) + 1 > actionPoints(from.game)) {
    return `Sefer hakkın doldu (${actionPoints(from.game)}). Bir görevin dönmesini bekle.`
  }
  // Ortak ticaret filosunun limanda boş bekleyen gemileri yükü taşır.
  const idle = idleMerchants(empire), per = Math.max(1, shipCargo(from.game))
  const limit = Math.min(idle * per, tradeCapacity(from.game))
  if (limit <= 0) return 'Limanda boş ticaret gemisi yok. Ticaret Limanı\'ndan gemi satın al.'
  if (amount > limit) return `Tek seferde en fazla ${limit} kaynak taşınabilir.`
  if (amount > stock(from.game, resource)) return 'Bu kadar kaynak bulunmuyor.'
}

export function shipmentTiming(empire: Empire, to: string, amount: number, existingLegacyRoute = false) {
  const from = activeCity(empire), destination = empire.cities.find(city => city.id === to)
  if (!destination) return { totalMs: 0, loadingMs: 0, sailingMs: 0 }
  const a = islandOf(from), b = islandOf(destination)
  const distance = Math.hypot(a.x - b.x, a.y - b.y)
  const factor = (from.game.research.includes('haritacilik') ? .85 : 1) * travelFactor(from.game)
  if (usesStandardPace(from.game) && !existingLegacyRoute) {
    const loadingMs = Math.round(amount / loadingSpeed(from.game) * 60_000)
    // Payitaht island distances, not a claim about Ikariam coordinates or ship speed.
    const sailingMs = standardSailingMs(distance, factor)
    return { totalMs: loadingMs + sailingMs, loadingMs, sailingMs }
  }
  // Preserve the old preview and route marker for existing loads without a saved loading end.
  const acceleratedLoad = Math.max(1, from.game.buildings.liman) * 300 * (from.game.research.includes('yabanci_kultur') ? 2 : 1)
  const totalMs = Math.round((1 + Math.ceil(distance / 4) + amount / acceleratedLoad) * 60_000 * factor)
  return { totalMs, loadingMs: 0, sailingMs: totalMs }
}
export function shipmentDuration(empire: Empire, to: string, amount: number): number {
  return shipmentTiming(empire, to, amount).totalMs
}

export function shipResources(source: Empire, to: string, resource: Cargo, amount: number, now: number):
  { empire: Empire; error?: string } {
  const empire = advanceEmpire(source, now)
  const error = shipmentReason(empire, to, resource, amount)
  if (error) return { empire, error }
  const from = activeCity(empire), per = Math.max(1, shipCargo(from.game))
  addStock(from.game, resource, -amount)
  bump(empire, 'shipments')
  const timing = shipmentTiming(empire, to, amount)
  const startAt = timing.loadingMs > 0 ? Math.ceil(now) : now
  empire.shipments.push({
    id: `shipment-${from.id}-${now}`, from: from.id, to, resource, amount, ships: Math.ceil(amount / per),
    eta: startAt + timing.totalMs,
    ...(timing.loadingMs > 0 ? { loadedAt: startAt + timing.loadingMs } : {}),
  })
  return { empire }
}
