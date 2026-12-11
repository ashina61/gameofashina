/**
 * SAVAŞ MOTORU — Ikariam savaş alanının DETERMİNİSTİK karşılığı.
 *
 * SAVAŞ ALANI: savunanın Divanhane seviyesine göre büyür (küçük / orta /
 * büyük / devasa). Her sırada belli sayıda YUVA vardır: ön cephe, kanatlar
 * (sol+sağ), uzak menzil, kuşatma. Bir yuvaya tek tür birlik ve en fazla
 * SLOT_SIZE "büyüklük" sığar (piyade 1, atlı 2, kuşatma 5, gemi 2-6).
 * Sığmayan birlikler YEDEKTE bekler, sahadakiler öldükçe yerlerini alır.
 * Ön cephe boşalırsa kanat, sonra menzil birlikleri öne geçer; öne kimse
 * çıkamazsa o taraf dağılır.
 *
 * Her TURDA iki taraf aynı anda vurur:
 *  - Ön cephe yakın dövüşle karşı ön cepheye (sur ayaktaysa önce sura) vurur.
 *  - Kanatlar karşı kanada; kanat yoksa arkadaki nişancılara ve kuşatmaya dalar.
 *  - Nişancılar (sapancı, okçu, tüfekçi...) cephaneleri bitene kadar karşı ön
 *    cepheye ateş eder; sur ayaktayken surun ardındakilere yarım işler.
 *  - Kuşatma (koçbaşı, mancınık, top...) sura 3 kat vurur; sur yoksa askere.
 * ZIRH her vuruştan düşer (vuruşun en az %30'u geçer). Kayıplar tam sayıdır;
 * artan hasar taşınır. MORAL kayıpla düşer, AŞÇILAR her tur toparlar; morali
 * 25'in altına inen ya da öne asker çıkaramayan taraf çekilir. Savaştan sonra
 * HEKİMLER ölülerin bir kısmını kurtarır. Zar yoktur: aynı iki ordu hep aynı
 * sonucu verir; rapor her turun dizilişini ve kaybını yeniden kurabilir.
 */
import { UNITS, UNIT_IDS, type Game, type UnitId, type UnitRole } from './engine'
import { usesStandardPace } from './core/standard-pace'

export type Troops = Partial<Record<UnitId, number>>
export type BattleSide = {
  troops: Troops
  /** Kayda geçen cephane kuralı. Alanı olmayan eski savaş aynen sürer. */
  ammoRule?: 'per-volley'
  /** Saldırı ve savunma (zırh) çarpanları (araştırma, Tophane...). */
  attackMul: number
  defenseMul: number
  /** Sur can puanı (yalnızca savunan). */
  wall?: number
  /** Moral kaybı çarpanı (Şeref Kanunu 0.8). */
  moraleMul?: number
  /** Hekim başına kurtarılan asker (varsayılan 3; Teşrih 6). */
  healPerDoctor?: number
  /** Savaş alanını belirleyen şehir seviyesi (savunanın Divanhanesi ya da limanı). */
  fieldLevel?: number
  /** Deniz savaşı: denizin kendi meydanı (kanat yok, hava ve kuşatma sıraları gemilerin). */
  naval?: boolean
}

/** Birliğin savaş değerleri (Ikariam: büyüklük, yakın/uzak saldırı, cephane, zırh). */
export type BattleStats = {
  size: number; melee: number; ranged: number; ammo: number; armor: number; vsWall?: number
  /** Hava savunması: havadaki birliklere vuruş. */
  air?: number
  /** Vurulma zorluğu (dalgıç): aldığı hasarın bu kadarı işler. */
  evade?: number
}
export const BATTLE_STATS: Partial<Record<UnitId, BattleStats>> = {
  // Ön cephe
  mizrakci: { size: 1, melee: 6, ranged: 0, ammo: 0, armor: 4 },
  yeniceri: { size: 1, melee: 12, ranged: 0, ammo: 0, armor: 3 },
  deli: { size: 1, melee: 30, ranged: 0, ammo: 0, armor: 8 },
  // Kanat
  azap: { size: 1, melee: 18, ranged: 0, ammo: 0, armor: 2 },
  sipahi: { size: 2, melee: 28, ranged: 0, ammo: 0, armor: 4 },
  // Uzak menzil
  sapanci: { size: 1, melee: 2, ranged: 8, ammo: 5, armor: 0 },
  okcu: { size: 1, melee: 3, ranged: 16, ammo: 3, armor: 0 },
  tufekci: { size: 1, melee: 4, ranged: 36, ammo: 3, armor: 1 },
  // Kuşatma (vsWall: sura çarpan)
  kocbasi: { size: 5, melee: 0, ranged: 30, ammo: 8, armor: 6, vsWall: 5 },
  mancinik: { size: 5, melee: 0, ranged: 55, ammo: 5, armor: 2, vsWall: 3 },
  topcu: { size: 5, melee: 0, ranged: 65, ammo: 4, armor: 1, vsWall: 3 },
  humbaraci: { size: 1, melee: 2, ranged: 70, ammo: 2, armor: 0, vsWall: 1.5 },
  // Hava: bombardıman yalnızca hava savunmasına açıktır; hava savunması yalnız havaya vurur.
  lagari: { size: 2, melee: 0, ranged: 90, ammo: 2, armor: 0 },
  hezarfen: { size: 1, melee: 0, ranged: 0, ammo: 0, armor: 1, air: 40 },
  // Destek (sahada yer tutmaz)
  asci: { size: 1, melee: 0, ranged: 0, ammo: 0, armor: 0 },
  hekim: { size: 1, melee: 0, ranged: 0, ammo: 0, armor: 0 },
  // Deniz
  kadirga: { size: 3, melee: 45, ranged: 0, ammo: 0, armor: 8 },
  kalyon: { size: 6, melee: 120, ranged: 0, ammo: 0, armor: 20 },
  karamursel: { size: 2, melee: 0, ranged: 0, ammo: 0, armor: 4, air: 40 },
  zenberek_gemisi: { size: 3, melee: 6, ranged: 40, ammo: 5, armor: 5 },
  dalgic_gemisi: { size: 3, melee: 75, ranged: 0, ammo: 0, armor: 6, evade: 0.6 },
  buharli_koc: { size: 6, melee: 150, ranged: 0, ammo: 0, armor: 26 },
  balon_gemisi: { size: 4, melee: 0, ranged: 110, ammo: 2, armor: 3 },
  ates_gemisi: { size: 3, melee: 10, ranged: 70, ammo: 3, armor: 5 },
  mancinik_gemisi: { size: 4, melee: 0, ranged: 90, ammo: 4, armor: 6, vsWall: 3 },
  humbara_gemisi: { size: 5, melee: 0, ranged: 140, ammo: 3, armor: 5, vsWall: 2 },
  ikmal_gemisi: { size: 4, melee: 0, ranged: 0, ammo: 0, armor: 10 },
}
const stats = (id: UnitId): BattleStats => BATTLE_STATS[id] ?? { size: 1, melee: UNITS[id].attack, ranged: 0, ammo: 0, armor: 0 }

export type FieldRow = 'front' | 'flank' | 'range' | 'artillery' | 'air' | 'fighter'
export const FIELD_ROWS: FieldRow[] = ['front', 'flank', 'range', 'artillery', 'air', 'fighter']
export type FieldSize = Record<FieldRow, number> & { name: string }
/** Bir yuvaya sığan toplam birlik büyüklüğü. */
export const SLOT_SIZE = 30
/**
 * Savaş alanı: savunanın şehir seviyesine göre (Ikariam'daki gibi büyür).
 * Denizde ayrı meydan kurulur: kanat yoktur, ön hat ve atış hattı geniştir.
 */
export function fieldSize(level = 1, naval = false): FieldSize {
  if (naval) {
    if (level >= 17) return { name: 'Engin deniz', front: 7, flank: 0, range: 7, artillery: 4, air: 2, fighter: 2 }
    if (level >= 10) return { name: 'Açık deniz', front: 6, flank: 0, range: 6, artillery: 3, air: 2, fighter: 2 }
    if (level >= 5) return { name: 'Kıyı suları', front: 4, flank: 0, range: 4, artillery: 2, air: 1, fighter: 1 }
    return { name: 'Dar boğaz', front: 3, flank: 0, range: 3, artillery: 1, air: 1, fighter: 1 }
  }
  if (level >= 17) return { name: 'Devasa meydan', front: 7, flank: 6, range: 7, artillery: 4, air: 2, fighter: 2 }
  if (level >= 10) return { name: 'Büyük meydan', front: 7, flank: 4, range: 7, artillery: 3, air: 2, fighter: 2 }
  if (level >= 5) return { name: 'Orta meydan', front: 5, flank: 2, range: 5, artillery: 2, air: 1, fighter: 1 }
  return { name: 'Küçük meydan', front: 3, flank: 0, range: 3, artillery: 1, air: 1, fighter: 1 }
}

export type Slot = { id: UnitId; n: number }
export type Lineup = Record<FieldRow, Slot[]> & { reserve: number }
export type BattleRound = {
  round: number
  attackerLoss: Troops; defenderLoss: Troops
  /** Sur can puanı (tur sonu). */
  wall: number
  moraleA: number; moraleD: number
  /** Turun başındaki diziliş (rapor görünümü). */
  lineupA: Lineup; lineupD: Lineup
}
export type BattleResult = {
  winner: 'attacker' | 'defender'
  rounds: BattleRound[]
  attackerLeft: Troops; defenderLeft: Troops
  attackerLost: Troops; defenderLost: Troops
  healed: Troops
  /** Savunanın hekimlerinin kurtardığı. */
  healedD: Troops
  wallLeft: number
  field: FieldSize
  /** Neden bitti: dağıldı / moral / tur sınırı. */
  reason: string
}

/**
 * Ikariam'da savaş bir taraf dağılana ya da kaçana kadar sürer. Güvenlik için
 * üst sınır: bu kadar turda da bitmezse saldıran çekilir. Ayrıca üst üste üç
 * turda kimse kayıp vermez ve sur değişmezse savaş TIKANIR, saldıran çekilir.
 */
export const MAX_ROUNDS = 60
export const STALEMATE_ROUNDS = 3
/** İki tur arası gerçek zaman (Ikariam'da 15 dk; bu oyunun hızında 1 dk). */
export const ROUND_MS = 60_000
/** Deniz + kara aşamalı en uzun savaşın süresi (sınır). */
export const BATTLE_WINDOW_MS = 2 * (MAX_ROUNDS + 1) * ROUND_MS
/** Morali bunun altına inen taraf çekilir. */
export const RETREAT_MORALE = 25

const ROLE_ROW: Partial<Record<UnitRole, FieldRow>> = { front: 'front', flank: 'flank', range: 'range', artillery: 'artillery', bomber: 'air', fighter: 'fighter' }
const count = (t: Troops, id: UnitId) => t[id] ?? 0
const fighting = (id: UnitId) => !!ROLE_ROW[UNITS[id].role]
function totalHp(t: Troops) { return UNIT_IDS.reduce((s, id) => s + (fighting(id) ? count(t, id) * UNITS[id].hp : 0), 0) }
function alive(t: Troops) { return UNIT_IDS.some(id => count(t, id) > 0 && fighting(id)) }

/** Birlikleri yuvalara dizer; ön cephe boşsa kanat/menzil/kuşatma öne geçer. */
function deploy(t: Troops, size: FieldSize): Lineup {
  const left: Troops = { ...t }
  const line: Lineup = { front: [], flank: [], range: [], artillery: [], air: [], fighter: [], reserve: 0 }
  const fill = (row: FieldRow, slots: number, ids: UnitId[]) => {
    for (const id of ids) {
      const per = Math.max(1, Math.floor(SLOT_SIZE / stats(id).size))
      while (line[row].length < slots && count(left, id) > 0) {
        const n = Math.min(per, count(left, id))
        line[row].push({ id, n }); left[id] = count(left, id) - n
      }
    }
  }
  const byRole = (role: UnitRole) => UNIT_IDS.filter(id => UNITS[id].role === role && count(left, id) > 0)
    .sort((a, b) => UNITS[b].hp * stats(b).armor - UNITS[a].hp * stats(a).armor || UNIT_IDS.indexOf(a) - UNIT_IDS.indexOf(b))
  fill('front', size.front, byRole('front'))
  // Ön cephe hiç dolmadıysa kanat, sonra menzil, sonra kuşatma öne çıkar.
  if (!line.front.length) for (const r of ['flank', 'range', 'artillery'] as UnitRole[]) { if (!line.front.length) fill('front', size.front, byRole(r)) }
  fill('flank', size.flank, byRole('flank'))
  fill('range', size.range, byRole('range'))
  fill('artillery', size.artillery, byRole('artillery'))
  fill('air', size.air, byRole('bomber'))
  fill('fighter', size.fighter, byRole('fighter'))
  line.reserve = UNIT_IDS.reduce((s, id) => s + (fighting(id) ? count(left, id) : 0), 0)
  return line
}

type Hit = { dmg: number; perHit: number }
const hit = (slots: Slot[], val: (id: UnitId) => number, mul: number): Hit => {
  let dmg = 0, n = 0
  for (const s of slots) { const v = val(s.id); if (v > 0) { dmg += v * s.n * mul; n += s.n } }
  return { dmg, perHit: n ? dmg / n : 0 }
}

/**
 * CANLI SAVAŞ DURUMU. Savaş tur tur ilerler (Ikariam'da her tur gerçek zamanda
 * ayrı bir anda çarpışılır): iki tur arasında taraflara takviye katılabilir,
 * saldıran geri çekilebilir. Durum JSON'a yazılabilir; kayıtta saklanır.
 */
export type BattleState = {
  /** Tarafların çarpanları ve ŞU ANKİ birlikleri. */
  a: BattleSide; d: BattleSide
  field: FieldSize
  wall: number
  moraleA: number; moraleD: number
  ammoA: Troops; ammoD: Troops
  carryA: Record<string, number>; carryD: Record<string, number>
  lostA: Troops; lostD: Troops
  round: number
  rounds: BattleRound[]
  over?: { loser: 'attacker' | 'defender'; reason: string }
  /** Üst üste kayıpsız geçen tur (tıkanma). */
  quiet?: number
}

/** Savaş alanı kurulur; ilk tur battleRound ile çarpışılır. */
export function startBattle(attacker: BattleSide, defender: BattleSide): BattleState {
  const ammo = () => Object.fromEntries(UNIT_IDS.map(id => [id, stats(id).ammo])) as Troops
  return {
    a: { ...attacker, troops: { ...attacker.troops } }, d: { ...defender, troops: { ...defender.troops } },
    field: fieldSize(defender.fieldLevel ?? 1, !!defender.naval), wall: defender.wall ?? 0, moraleA: 100, moraleD: 100,
    ammoA: ammo(), ammoD: ammo(), carryA: {}, carryD: {}, lostA: {}, lostD: {}, round: 0, rounds: [],
  }
}

/** Takviye: iki tur arasında bir tarafa birlik katılır (eksi sayı ayrılan birliktir). */
export function joinBattle(st: BattleState, side: 'a' | 'd', troops: Troops) {
  const t = side === 'a' ? st.a.troops : st.d.troops
  for (const [id, n] of Object.entries(troops) as [UnitId, number][]) t[id] = Math.max(0, count(t, id) + n)
}

/** Saldıran geri çekilir (tur arasında). */
export function retreatBattle(st: BattleState) {
  if (!st.over) st.over = { loser: 'attacker', reason: 'Saldıran ordu geri çekildi.' }
}

// Aşçı (ve filoda İkmal Gemisi) her tur moral toparlar.
const rally = (t: Troops) => Math.min(12, count(t, 'asci') * 1.5 + count(t, 'ikmal_gemisi') * 3)
const hpOf = (t: Troops) => UNIT_IDS.reduce((s, id) => s + count(t, id) * UNITS[id].hp, 0)

const perVolley = (a: BattleSide, d: BattleSide) => a.ammoRule === 'per-volley' || d.ammoRule === 'per-volley'

/** New 1× engagements get the revised rule; a second stage inherits the first stage's saved rule. */
export function battleAmmoRules(game: Pick<Game, 'progressionPace'>, previous?: { a: BattleSide; d: BattleSide }): Pick<BattleSide,'ammoRule'> {
  return (previous ? perVolley(previous.a, previous.d) : usesStandardPace(game)) ? { ammoRule: 'per-volley' } : {}
}

function spendAmmo(ammo: Troops, slots: Slot[], volley: boolean) {
  const fired = slots.map(slot=>slot.id)
  for (const id of volley ? new Set(fired) : fired) {
    if (count(ammo,id) > 0) ammo[id] = count(ammo,id) - 1
  }
}

/** Bir tur çarpışır; savaş biterse st.over dolar. Tur yapılamadıysa null. */
export function battleRound(st: BattleState): BattleRound | null {
  if (st.over) return null
  const A = st.a.troops, D = st.d.troops
  const attacker = st.a, defender = st.d
  const lA = deploy(A, st.field), lD = deploy(D, st.field)
  if (!lA.front.length) { st.over = { loser: 'attacker', reason: 'Saldıranın öne sürecek askeri kalmadı.' }; return null }
  if (!lD.front.length && st.wall <= 0) { st.over = { loser: 'defender', reason: 'Savunanın safları dağıldı.' }; return null }
  const round = st.round + 1
  // Moral kaybı ordunun savaşa giren toplam canına göre (takviye dahil).
  const startA = totalHp(A) + hpOf(st.lostA), startD = totalHp(D) + hpOf(st.lostD)
  const ammoA = st.ammoA, ammoD = st.ammoD
  /** Hasarı bir sıradaki yığınlara can payına göre dağıtır; zırh her vuruştan düşer. */
  let dealt = 0
  const strike = (t: Troops, row: Slot[], h: Hit, defMul: number, carry: Record<string, number>, lost: Troops, factor = 1) => {
    if (h.dmg <= 0 || !row.length) return
    // Kayıplar tur sonunda düşülür; bu turda zaten ölenler bir daha ölemez.
    const left = (id: UnitId) => Math.max(0, count(t, id) - count(lost, id))
    const hpRow = row.reduce((s, x) => s + left(x.id) * UNITS[x.id].hp, 0)
    if (hpRow <= 0) return
    for (const s of row) {
      const alive = left(s.id)
      if (alive <= 0) continue
      const armor = stats(s.id).armor * defMul
      const pass = h.perHit > 0 ? Math.max(0.3, 1 - armor / h.perHit) : 1
      const fresh = h.dmg * factor * (alive * UNITS[s.id].hp / hpRow) * pass * (stats(s.id).evade ?? 1)
      dealt += fresh
      const got = fresh + (carry[s.id] ?? 0)
      const dead = Math.min(alive, Math.floor(got / UNITS[s.id].hp))
      carry[s.id] = dead >= alive ? 0 : got - dead * UNITS[s.id].hp
      if (dead > 0) { lost[s.id] = count(lost, s.id) + dead }
    }
  }
  /** İlk dolu sıra (öncelik sırasıyla). */
  const firstRow = (l: Lineup, order: FieldRow[]) => order.map(r => l[r]).find(r => r.length) ?? []
  /**
   * Hava savunması (Ikariam'da gyrokopter/çarklı tekne): karşı bombardımanı,
   * sonra karşı hava savunmasını vurur. Havada kimse yoksa kanatlara yarım güçle dalar.
   */
  const airDuel = (t: Troops, target: Lineup, fighters: Slot[], atkMul: number, defMul: number, carry: Record<string, number>, lost: Troops) => {
    const h = hit(fighters, id => stats(id).air ?? 0, atkMul)
    const sky = firstRow(target, ['air', 'fighter'])
    if (sky.length) strike(t, sky, h, defMul, carry, lost)
    else strike(t, firstRow(target, ['flank', 'range', 'artillery']), h, defMul, carry, lost, 0.5)
  }
  const shoot = (l: Lineup, ammo: Troops, rows: FieldRow[]) => {
    const slots = rows.flatMap(r => l[r])
    // Cephanesi biten nişancı yakın dövüşe geçer (Ikariam'daki gibi).
    return { slots, h: hit(slots, id => (count(ammo, id) > 0 ? stats(id).ranged : stats(id).melee), 1) }
  }
  const la: Troops = {}, ld: Troops = {}
  // --- SALDIRAN vurur ---
  const aMel = hit(lA.front, id => stats(id).melee, attacker.attackMul)
  const aFlank = hit(lA.flank, id => stats(id).melee, attacker.attackMul)
  const aRange = shoot(lA, ammoA, ['range'])
  const aArt = shoot(lA, ammoA, ['artillery'])
  const aRangeH = { dmg: aRange.h.dmg * attacker.attackMul, perHit: aRange.h.perHit * attacker.attackMul }
  const aArtWall = aArt.slots.reduce((s, x) => s + (count(ammoA, x.id) > 0 ? stats(x.id).ranged * (stats(x.id).vsWall ?? 1) * x.n : 0), 0) * attacker.attackMul
  const aArtH = { dmg: aArt.h.dmg * attacker.attackMul, perHit: aArt.h.perHit * attacker.attackMul }
  const wallBefore = st.wall
  if (st.wall > 0) {
    // Sur ayakta: ön cephe ve kuşatma sura; nişancılar surun ardına yarım.
    st.wall = Math.max(0, st.wall - (aMel.dmg * 0.5 + aArtWall))
    strike(D, firstRow(lD, ['front', 'range', 'artillery', 'flank']), aRangeH, defender.defenseMul * 1.3, st.carryD, ld, 0.5)
  } else {
    strike(D, firstRow(lD, ['front', 'flank', 'range', 'artillery']), aMel, defender.defenseMul, st.carryD, ld)
    strike(D, firstRow(lD, ['front', 'flank', 'range', 'artillery']), aRangeH, defender.defenseMul, st.carryD, ld)
    strike(D, firstRow(lD, ['front', 'flank', 'range', 'artillery']), aArtH, defender.defenseMul, st.carryD, ld)
  }
  // Kanatlar: karşı kanat, yoksa arkadaki nişancı ve kuşatma (sur kanatları korumaz).
  strike(D, firstRow(lD, ['flank', 'range', 'artillery', 'front']), aFlank, defender.defenseMul, st.carryD, ld)
  // HAVA: bombardıman surun üstünden ön safları döver; hava savunması önce havayı vurur.
  const aBomb = shoot(lA, ammoA, ['air'])
  strike(D, firstRow(lD, ['front', 'range', 'artillery', 'flank']), { dmg: aBomb.h.dmg * attacker.attackMul, perHit: aBomb.h.perHit * attacker.attackMul }, defender.defenseMul, st.carryD, ld)
  airDuel(D, lD, lA.fighter, attacker.attackMul, defender.defenseMul, st.carryD, ld)
  // --- SAVUNAN vurur ---
  const dMel = hit(lD.front, id => stats(id).melee, defender.attackMul)
  const dFlank = hit(lD.flank, id => stats(id).melee, defender.attackMul)
  const dRange = shoot(lD, ammoD, ['range', 'artillery'])
  const dRangeH = { dmg: dRange.h.dmg * defender.attackMul * (wallBefore > 0 ? 1.2 : 1), perHit: dRange.h.perHit * defender.attackMul }
  strike(A, firstRow(lA, ['front', 'flank', 'range', 'artillery']), dMel, attacker.defenseMul, st.carryA, la)
  strike(A, firstRow(lA, ['front', 'flank', 'range', 'artillery']), dRangeH, attacker.defenseMul, st.carryA, la)
  strike(A, firstRow(lA, ['flank', 'range', 'artillery', 'front']), dFlank, attacker.defenseMul, st.carryA, la)
  const dBomb = shoot(lD, ammoD, ['air'])
  strike(A, firstRow(lA, ['front', 'range', 'artillery', 'flank']), { dmg: dBomb.h.dmg * defender.attackMul, perHit: dBomb.h.perHit * defender.attackMul }, attacker.defenseMul, st.carryA, la)
  airDuel(A, lA, lD.fighter, defender.attackMul, attacker.defenseMul, st.carryA, la)
  // In new 1× fights a unit type shares one volley that turn, regardless of occupied slots.
  // Historical inputs spent a round per occupied slot; retain that path for exact replay.
  const volley = perVolley(attacker, defender)
  spendAmmo(ammoA, [...aRange.slots, ...aArt.slots, ...aBomb.slots], volley)
  spendAmmo(ammoD, [...dRange.slots, ...dBomb.slots], volley)
  // Kayıpları uygula.
  for (const [id, n] of Object.entries(la) as [UnitId, number][]) { A[id] = count(A, id) - n; st.lostA[id] = count(st.lostA, id) + n }
  for (const [id, n] of Object.entries(ld) as [UnitId, number][]) { D[id] = count(D, id) - n; st.lostD[id] = count(st.lostD, id) + n }
  const lossA = hpOf(la) / Math.max(1, startA), lossD = hpOf(ld) / Math.max(1, startD)
  st.moraleA = Math.max(0, Math.min(100, st.moraleA - lossA * 130 * (attacker.moraleMul ?? 1) + (lossA > 0 ? rally(A) : 0)))
  st.moraleD = Math.max(0, Math.min(100, st.moraleD - lossD * 130 * (defender.moraleMul ?? 1) + (lossD > 0 ? rally(D) : 0)
    - (st.wall <= 0 && wallBefore > 0 ? 10 : 0)))
  st.round = round
  const r: BattleRound = { round, attackerLoss: la, defenderLoss: ld, wall: Math.round(st.wall), moraleA: Math.round(st.moraleA), moraleD: Math.round(st.moraleD), lineupA: lA, lineupD: lD }
  st.rounds.push(r)
  if (!alive(A)) st.over = { loser: 'attacker', reason: 'Saldıran ordu yok oldu.' }
  else if (!alive(D) && st.wall <= 0) st.over = { loser: 'defender', reason: 'Savunanın askeri kalmadı.' }
  else if (st.moraleA < RETREAT_MORALE) st.over = { loser: 'attacker', reason: 'Saldıranın morali çöktü; geri çekildi.' }
  else if (st.moraleD < RETREAT_MORALE) st.over = { loser: 'defender', reason: 'Savunanın morali çöktü; kaçtı.' }
  else {
    // Tıkanma: kimse kayıp vermiyor ve sur yerinde duruyorsa saldıran çekilir.
    const idle = dealt < 0.5 && Math.round(st.wall) === Math.round(wallBefore)
    st.quiet = idle ? (st.quiet ?? 0) + 1 : 0
    if (st.quiet >= STALEMATE_ROUNDS) st.over = { loser: 'attacker', reason: 'Savaş tıkandı: kimse ilerleyemedi, saldıran çekildi.' }
    else if (round >= MAX_ROUNDS) st.over = { loser: 'attacker', reason: 'Savaş çok uzadı; saldıran ordu yorgun düşüp çekildi.' }
  }
  return r
}

/** Savaş biter: hekimler yaralıları kurtarır, sonuç çıkar. */
export function endBattle(st: BattleState): BattleResult {
  if (!st.over) st.over = { loser: 'attacker', reason: 'Savaş yarıda kaldı.' }
  const A = st.a.troops, D = st.d.troops
  const heal = (t: Troops, lost: Troops, per: number): Troops => {
    // Hekim karada, İkmal Gemisi denizde yaralıları kurtarır (ölülerin en fazla %40'ı).
    const cap = count(t, 'hekim') * per + count(t, 'ikmal_gemisi') * 4
    const out: Troops = {}
    let left = cap
    for (const id of UNIT_IDS) {
      if (left <= 0) break
      const n = Math.min(left, Math.floor(count(lost, id) * 0.4))
      if (n > 0) { out[id] = n; left -= n; lost[id] = count(lost, id) - n; t[id] = count(t, id) + n }
    }
    return out
  }
  const healed = heal(A, st.lostA, st.a.healPerDoctor ?? 3)
  const healedD = heal(D, st.lostD, st.d.healPerDoctor ?? 3)
  const clean = (t: Troops) => Object.fromEntries((Object.entries(t) as [UnitId, number][]).filter(([, n]) => n > 0)) as Troops
  return {
    winner: st.over.loser === 'defender' ? 'attacker' : 'defender', rounds: st.rounds, reason: st.over.reason, field: st.field,
    attackerLeft: clean(A), defenderLeft: clean(D), attackerLost: clean(st.lostA), defenderLost: clean(st.lostD), healed, healedD,
    wallLeft: Math.round(st.wall),
  }
}

/** Takviye (tur öncesi) ve geri çekilme (tur sonrası) olayları. */
export type BattleJoin = { round: number; side: 'a' | 'd'; troops: Troops }
/** Bir savaşı girdilerinden baştan sona yeniden kurar (rapor görünümü). */
export function replayBattle(a: BattleSide, d: BattleSide, joins: BattleJoin[] = [], retreat?: number): BattleResult {
  const st = startBattle(a, d)
  while (!st.over) {
    for (const j of joins) if (j.round === st.round + 1) joinBattle(st, j.side, j.troops)
    battleRound(st)
    if (retreat !== undefined && st.round >= retreat) retreatBattle(st)
  }
  return endBattle(st)
}

/** Tek seferde çözülen savaş (canlı olmayan). */
export function battle(attacker: BattleSide, defender: BattleSide): BattleResult {
  return replayBattle(attacker, defender)
}

export const troopList = (t: Troops) =>
  (Object.entries(t) as [UnitId, number][]).filter(([, n]) => n > 0).map(([id, n]) => `${n} ${UNITS[id].name}`).join(', ') || 'yok'
