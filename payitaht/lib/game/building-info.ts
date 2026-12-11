/**
 * BİNA ETKİLERİ — her yapının bir seviyede NE verdiği, oyuncunun okuyacağı dille.
 *
 * Sayılar elle yazılmaz: yapının seviyesi değiştirilmiş bir oyun kopyası
 * üzerinde motorun kendi fonksiyonları çağrılır. Böylece panelde görünen
 * değer ile oyunun gerçekten uyguladığı değer asla ayrışmaz.
 */
import {
  BUILDING_EFFECTS, MAX_LEVEL, UNITS, UNIT_IDS, WORKERS_PER_LEVEL, actionPoints, capacity, clampForest, clampMiners, clampPriests, contentment, corruption, counterSpy, drillBonus, exchangeLimit, exchangeRate, housing,
  landPlotsOpen, maxPopulation, merchantBuyPrice, merchantLimit, merchantSellPrice, offlineCapHours, rates, tradeCapacity, wallDefense, workerCapacity, type BuildingId, type Game, formatRate,
} from './engine'
import { displayRateBasis, STANDARD, usesStandardPace } from './core/standard-pace'
import { completedBuildingLevel } from './core/rules'
import { himmetCap, himmetRate, patronSlots } from './guilds'
import { lutufCap, lutufRate } from './gods'
import { showContentment, showCooldownMs, showFavor } from './theatre'

export type EffectLine = { label: string; value: string }

const pct = (x: number) => `%${Math.round(x * 100)}`
const num = (x: number) => Math.round(x).toLocaleString('tr-TR')

export const SUMMARY_BUILDINGS = ['divan', 'ambar', 'kereste', 'medrese', 'konut'] as const
type SummaryBuilding = (typeof SUMMARY_BUILDINGS)[number]

export function isSummaryBuilding(id: BuildingId): id is SummaryBuilding {
  return (SUMMARY_BUILDINGS as readonly BuildingId[]).includes(id)
}

export type UpgradeMetric = { label: string; now: number; next: number; unit: string }
export type UpgradeReturn = { metrics: UpgradeMetric[]; note?: string }

export function formatUpgradeValue(value: number, unit: string) {
  return `${formatRate(value)}${unit ? ` ${unit}` : ''}`
}

/** Current city conditions, with this building's next completed level only. No elapsed-time or save mutation. */
export function upgradeReturn(game: Game, id: BuildingId): UpgradeReturn | null {
  if (!isSummaryBuilding(id) || game.buildings[id] >= MAX_LEVEL[id]) return null
  const next: Game = {
    ...game, ...completedBuildingLevel(game, id),
    mine: { ...game.mine }, forest: { ...game.forest }, temple: { ...game.temple },
  }
  next.mine.miners = clampMiners(next)
  next.forest.workers = clampForest(next)
  next.temple.priests = clampPriests(next)
  const row = (label: string, current: number, after: number, unit = ''): UpgradeMetric => ({ label, now: current, next: after, unit })
  const basis = displayRateBasis(game)
  const rateRow = (label: string, current: number, after: number, unit: string) =>
    row(label, current * basis.factor, after * basis.factor, `${unit}/${basis.unit}`)
  const headroom = row('Barınma kapasitesi', housing(game), housing(next), 'kişi')
  const population = row('Nüfus tavanı', maxPopulation(game), maxPopulation(next), 'kişi')
  const housingNote = population.next === population.now && headroom.next > headroom.now
    ? 'Barınma artar, ama huzur artmadıkça nüfus tavanı değişmez.' : undefined
  switch (id) {
    case 'divan': {
      const plots = row('Açık kara arsası', landPlotsOpen(game), landPlotsOpen(next), 'arsa')
      return { metrics: [
        ...(plots.next > plots.now ? [plots, headroom, population] : [headroom, population]),
        row('Diğer binaların seviye sınırı', game.buildings.divan + 1, next.buildings.divan + 1),
        row('Sefer hakkı', actionPoints(game), actionPoints(next)),
      ], note: housingNote }
    }
    case 'konut': return { metrics: [
      headroom, population, rateRow('Net akçe geliri', rates(game).gold, rates(next).gold, 'akçe'),
    ], note: housingNote }
    case 'ambar': return { metrics: [
      row('Mal başına kapasite', capacity(game), capacity(next)),
      row('Çevrimdışı üretim sınırı', offlineCapHours(game), offlineCapHours(next), 'saat'),
    ] }
    case 'kereste':
    case 'medrese': {
      const resource = id === 'kereste' ? 'wood' : 'knowledge'
      const stock = game.resources[resource]
      const before = rates(game), after = rates(next)
      const note = stock >= capacity(next) ? 'Stok dolu: yer açılmadan üretim birikmez.'
        : Math.abs(before[resource] - after[resource]) < 1e-9 ? 'İşçi yeri açılır; bu kadroyla üretim artmaz.' : undefined
      return { metrics: [
        rateRow(id === 'kereste' ? 'Kereste üretim hızı' : 'İlim üretim hızı', before[resource], after[resource], id === 'kereste' ? 'kereste' : 'ilim'),
        row(id === 'kereste' ? 'Oduncu yeri' : 'Âlim yeri', workerCapacity(game, id), workerCapacity(next, id), 'kişi'),
        row('Çalışan kişi', game.workers[id], next.workers[id], 'kişi'),
        ...(id === 'medrese' ? [rateRow('Net akçe geliri', before.gold, after.gold, 'akçe')] : []),
      ], note }
    }
  }
}

/** `level` seviyesindeki yapının etkileri. */
export function effectLines(game: Game, id: BuildingId, level: number): EffectLine[] {
  const g: Game = { ...game, buildings: { ...game.buildings, [id]: level } }
  const E = BUILDING_EFFECTS
  const standard = usesStandardPace(g)
  // Uzun birlik listesi yerine sayı ve o seviyede açılanlar (dar ekranda tablo taşmasın).
  const unlocks = (home: BuildingId) => {
    const all = UNIT_IDS.filter(u => UNITS[u].home === home && UNITS[u].level <= level)
    const fresh = all.filter(u => UNITS[u].level === level).map(u => UNITS[u].name)
    return all.length ? `${all.length} tür${fresh.length ? ` · yeni: ${fresh.join(', ')}` : ''}` : '—'
  }
  switch (id) {
    case 'divan': return [
      { label: 'Diğer binaların çıkabileceği seviye', value: `en fazla ${level + 1}` },
      { label: 'Divanhane\'de oturan halk', value: `+${num(Math.max(0, level - 1) * E.divanHousing)} kişi` },
    ]
    case 'saray': return [
      { label: 'Koloni hakkı', value: `${level} yeni şehir` },
      { label: 'Akçe geliri', value: `+${pct(level * E.sarayGold)}` },
    ]
    case 'elcilik': return [
      { label: 'Casus yeri', value: `${level * E.elcilikSpies}` },
      { label: 'Casusluk başarısı', value: `+${pct(level * E.elcilikSpySuccess)}` },
      { label: 'Casus eğitimi', value: `${pct(drillBonus(g, 'elcilik'))} hızlı` },
    ]
    case 'konut': return [
      { label: 'Barınma', value: `${num(housing(g))} kişi` },
      standard ? { label: 'Boşta kişi başına temel vergi', value: `${STANDARD.goldPerIdleHour} akçe/saat` }
        : { label: 'Halkın vergisi', value: `+${num(level * 120)} akçe/dk` },
    ]
    case 'hamam': return [{ label: 'Huzur', value: `+${num(level * 60)} (toplam ${num(contentment(g))})` }]
    case 'carsi': return [
      { label: 'Esnaf yeri', value: `${level * WORKERS_PER_LEVEL} kişi` },
      standard ? { label: 'Tam kadroda temel akçe', value: `${num(workerCapacity(g, 'carsi') * STANDARD.marketGoldPerWorkerHour)} akçe/saat` }
        : { label: 'Tam kadroda akçe', value: `+${num(level * 100)}/dk` },
      { label: 'Tüccar partisi', value: `${num(merchantLimit(g))} birim` },
    ]
    case 'ambar': return [{ label: 'Kaynak başına ambar', value: `${num(capacity(g))}` }, { label: 'Çevrimdışı üretim', value: `${offlineCapHours(g)} saat` }]
    case 'kereste': return [
      { label: 'Oduncu yeri', value: `${level * WORKERS_PER_LEVEL} kişi` },
      standard ? { label: 'Tam kadroda temel kereste', value: `${num(workerCapacity(g, 'kereste') * STANDARD.woodPerWorkerHour)} kereste/saat` }
        : { label: 'Tam kadroda kereste', value: `+${num(level * 120)}/dk` },
    ]
    case 'medrese': return [
      { label: 'Âlim yeri', value: `${level * WORKERS_PER_LEVEL} kişi` },
      standard ? { label: 'Tam kadroda temel ilim', value: `${num(workerCapacity(g, 'medrese') * STANDARD.researchPerScholarHour)} ilim/saat` }
        : { label: 'Tam kadroda ilim', value: `+${num(level * 8)}/dk` },
    ]
    case 'kisla': return [
      { label: 'Eğitim hızı', value: `${pct(drillBonus(g, 'kisla'))} hızlı` },
      { label: 'Eğitilebilen', value: unlocks('kisla') },
    ]
    case 'surlar': return [{ label: 'Sur savunması', value: `${num(wallDefense(g))}` }]
    case 'liman': return [
      { label: 'Ticaret kapasitesi', value: `${num(tradeCapacity(g))} mal` },
      { label: 'Nakliye eğitimi', value: `${pct(drillBonus(g, 'liman'))} hızlı` },
    ]
    case 'tersane': return [
      { label: 'Gemi yapım hızı', value: `${pct(drillBonus(g, 'tersane'))} hızlı` },
      { label: 'Yapılabilen', value: unlocks('tersane') },
    ]
    case 'kahvehane': return [
      { label: 'Huzur', value: `+${num(level * E.kahvehaneContentment)}` },
      { label: 'Kahve ikramıyla', value: `+${num(level * E.kahvehaneWineBonus)} huzur daha` },
      { label: 'Kahve tüketimi', value: `${num(level * E.kahvehaneWine)}/dk` },
    ]
    case 'cami': return [
      { label: 'Huzur', value: `+${num(level * E.camiContentment)}` },
      { label: 'İlim üretimi', value: `+${pct(level * E.camiKnowledge)}` },
    ]
    case 'muze': return [{ label: 'Huzur', value: `+${num(level * E.muzeContentment)}` }]
    case 'marangoz': return [{ label: 'Kereste maliyeti', value: `-${pct(level * E.marangozWood)}` }]
    case 'mimar': return [{ label: 'Mermer maliyeti', value: `-${pct(level * E.mimarMarble)}` }]
    case 'ormanci': return [{ label: 'Kereste üretimi', value: `+${pct(level * E.ormanciWood)}` }]
    case 'tasci': return [{ label: 'Mermer üretimi', value: `+${pct(level * E.tasciMarble)}` }]
    case 'tophane': return [{ label: 'Birlik saldırı ve savunması', value: `+${pct(level * E.tophanePower)}` }]
    case 'bagci': return [{ label: 'Kahve üretimi', value: `+${pct(level * E.bagciWine)}` }]
    case 'simyahane': return [{ label: 'Kükürt üretimi', value: `+${pct(level * E.simyaSulfur)}` }]
    case 'camci': return [{ label: 'Kristal üretimi', value: `+${pct(level * E.camciCrystal)}` }]
    case 'mahzen': return [{ label: 'Kahvehane kahve tüketimi', value: `-${pct(Math.min(0.5, level * E.mahzenWine))}` }]
    case 'gozlukcu': return [{ label: 'Kristal maliyeti', value: `-${pct(Math.min(0.5, level * E.gozlukcuCrystal))}` }]
    case 'barutane': return [{ label: 'Birliklerin kükürt maliyeti', value: `-${pct(Math.min(0.5, level * E.barutaneSulfur))}` }]
    case 'depo': return [{ label: 'Ek saklama', value: `+${num(level * E.depoStorage)} (toplam ${num(capacity(g))})` }]
    case 'ticaret_merkezi': return [
      { label: 'Tüccar partisi', value: `${num(merchantLimit(g))} birim` },
      { label: 'Alış / satış fiyatı', value: `${merchantBuyPrice(g)} / ${merchantSellPrice(g)} akçe` },
    ]
    case 'harita_arsivi': return [{ label: 'Nakliye ve sefer yolu', value: `-${pct(Math.min(0.5, level * E.harita))}` }]
    case 'valilik': return [
      // Yolsuzluk 1 - (Valilik+1)/(koloni+1): Valilik seviyesi kadar koloniye kadar sıfırdır.
      { label: 'Yolsuzluksuz koloni sayısı', value: `${level}` },
      { label: 'Bu şehirde yolsuzluk', value: `%${Math.round(corruption(g) * 100)}` },
    ]
    case 'korsan_kalesi': return [
      { label: 'Yağma ganimeti', value: `+${pct(level * E.korsanLoot)}` },
      { label: 'Korsan seferi', value: level > 0 ? 'açık' : 'kapalı' },
    ]
    case 'tekke': return [
      { label: 'Himmet', value: `+${formatRate(himmetRate(g))}/dk · en fazla ${num(himmetCap(g))}` },
      { label: 'Himaye edilen lonca', value: `${patronSlots(level)}` },
    ]
    case 'mabet': return [
      { label: 'Lütuf', value: `+${formatRate(lutufRate(g))}/dk · en fazla ${num(lutufCap(g))}` },
      { label: 'Hami tanrının lütfü', value: `${Math.min(20, level)}. derece` },
    ]
    case 'karagoz': return [
      { label: 'Gösteri süresi', value: '12 saat' },
      { label: 'Perdenin dinlenmesi', value: `${showCooldownMs(level) / 3600_000} saat` },
      { label: 'Kültür gösterisi huzuru', value: `+${showContentment(level)}` },
      { label: 'Tanrısal gösterim lütfu', value: `+${showFavor(level)}` },
    ]
    case 'siginak': return [
      { label: 'Casus yeri', value: `+${level * E.siginakSpies}` },
      { label: 'Casusluk başarısı', value: `+${pct(level * E.siginakSpySuccess)}` },
      { label: 'Yabancı casus yakalama', value: pct(counterSpy(g)) },
    ]
    case 'kara_pazar': return [
      { label: 'Takas oranı', value: `${exchangeRate(g)} : 1` },
      { label: 'Takas partisi', value: `${num(exchangeLimit(g))} birim` },
    ]
  }
}
