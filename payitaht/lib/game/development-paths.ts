import { armyUpkeep, BUILDINGS, buildReason, capacity, cost, formatRate, fullResources, LUXURY_NAMES, luxuryCost, MAX_LEVEL, RESOURCE_NAMES, rates, scientistCount, soldiers, timeLeft, type BuildingId, type Game, type Luxury, type Resource } from './engine'
import type { Empire } from './empire'
import { idleMerchants, merchantShipPrice, totalMerchants } from './expeditions'
import { displayRateBasis } from './core/standard-pace'

export const PATHS = {
  trade: { name: 'Tüccar', focus: 'Malları dolaştır, hazineyi büyüt.', art: 'trade' },
  defense: { name: 'Fatih', focus: 'Halkı ve hazineyi koruyarak ordu kur.', art: 'military' },
  science: { name: 'Âlim', focus: 'Âlimlerin emeğini yeni keşiflere dönüştür.', art: 'science' },
  architecture: { name: 'Mimar', focus: 'İnşa sırasını ve tutumlu yükseltmeleri planla.', art: 'construction' },
} as const
export type DevelopmentPath = keyof typeof PATHS
export type PathDestination = BuildingId | 'economy' | 'reports' | 'research'
type Step = { label: string; detail: string; action: string; destination: PathDestination }
const num = (value: number) => Math.floor(value).toLocaleString('tr-TR')

function project(g: Game, id: BuildingId): Step {
  const queued = g.queue.find(j => j.id === id)
  if (queued) return { label: `${BUILDINGS[id].name} sırada`, detail: queued.start <= g.updatedAt ? `Kalan süre: ${timeLeft(queued, g.updatedAt)}.` : 'Önceki inşaat bitince başlayacak.', action: 'İnşaatı incele', destination: id }
  const prerequisite = g.buildings[id] ? undefined : BUILDINGS[id].needs
  if (prerequisite && g.buildings[prerequisite.id] < prerequisite.level) return project(g, prerequisite.id)
  const label = g.buildings[id] ? `${BUILDINGS[id].name} · Seviye ${g.buildings[id] + 1}` : `${BUILDINGS[id].name} kur`
  const reason = buildReason(g, id)
  const raw = Object.entries(cost(g, id)).filter(([, v]) => v > 0).map(([k, v]) => `${num(v)} ${RESOURCE_NAMES[k as Resource].toLocaleLowerCase('tr-TR')}`)
  const lux = Object.entries(luxuryCost(g, id)).filter(([, v]) => v > 0).map(([k, v]) => `${num(v)} ${LUXURY_NAMES[k as Luxury].toLocaleLowerCase('tr-TR')}`)
  return { label, detail: reason ?? `Gerekli: ${[...raw, ...lux].join(' · ')}.`, action: 'Yapıyı incele', destination: id }
}

/** Advice only. Never dispatches an action, spends resources or changes cities. */
export function developmentStep(game: Game, empire: Empire, path: DevelopmentPath): Step {
  const basis = displayRateBasis(game), net = rates(game)
  const rate = (value: number) => `${formatRate(value * basis.factor, true)}/${basis.unit}`
  const treasury = (label: string, context: string): Step => ({
    label, detail: `${context} Net akçe: ${rate(net.gold)}.`, action: 'Hazineyi incele', destination: 'economy',
  })
  if (path === 'trade') {
    if (!game.buildings.carsi) return project(game, 'carsi')
    if (net.gold < 0) return treasury('Önce ticaret bütçesini toparla', 'Gelir gideri karşılamıyor.')
    if (!game.buildings.liman) return project(game, 'liman')
    const idle = idleMerchants(empire), total = totalMerchants(empire)
    if (!idle) return { label: total ? 'Filonun dönüşünü bekle' : 'Bir ticaret gemisi edin', detail: total ? `${total} ticaret gemisi de görevde.` : `Sıradaki gemi: ${num(merchantShipPrice(total))} akçe.`, action: 'Filoyu incele', destination: 'liman' }
    return { label: 'Mallarını ve bütçeni karşılaştır', detail: `${idle}/${total} gemi boş. Net akçe: ${rate(net.gold)}.`, action: 'Çarşıya git', destination: 'carsi' }
  }
  if (path === 'defense') {
    if (!game.buildings.kisla) return project(game, 'kisla')
    if (net.gold < 0) return treasury('Önce ordunun giderini karşıla', `Birlik gideri: ${rate(-armyUpkeep(game))}.`)
    if (!soldiers(game)) return { label: 'Birlik eğitimine bak', detail: 'Yeni birlikler şehir halkından ve hazine bütçesinden karşılanır.', action: 'Kışlayı aç', destination: 'kisla' }
    return { label: 'Savunmayı gözden geçir', detail: `${num(soldiers(game))} kişi orduya veya filoya ayrılmış. Birlik gideri: ${rate(-armyUpkeep(game))}.`, action: 'Seraskeri aç', destination: 'reports' }
  }
  if (path === 'science') {
    if (!game.buildings.medrese) return project(game, 'medrese')
    if (net.gold < 0 && scientistCount(game) > 0) return treasury('Âlim maaşlarını güvenceye al', `İlim üretimi: ${rate(net.knowledge)}.`)
    if (!scientistCount(game)) return { label: 'Medreseye âlim ayır', detail: 'Boştaki halktan âlim seç; maaşı onaylamadan önce görebilirsin.', action: 'Medreseyi aç', destination: 'medrese' }
    return { label: game.study ? 'Süren araştırmayı incele' : 'İlimle bir sonraki keşfi seç', detail: game.study ? `Kalan süre: ${timeLeft(game.study, game.updatedAt)}.` : `${num(game.resources.knowledge)} ilim, net ${rate(net.knowledge)}.`, action: 'Araştırmayı aç', destination: 'research' }
  }
  if (fullResources(game).some(id => id !== 'knowledge') && !buildReason(game, 'ambar')) return project(game, 'ambar')
  if (game.buildings.divan < 4 || !game.buildings.mimar) return project(game, game.buildings.divan < 4 ? 'divan' : 'mimar')
  const marble = game.buildings.divan < MAX_LEVEL.divan ? luxuryCost(game, 'divan').mermer ?? 0 : 0
  const without = marble > 0 ? luxuryCost({ ...game, buildings: { ...game.buildings, mimar: 0 } }, 'divan').mermer ?? 0 : 0
  const saving = Math.max(0, without - marble)
  return { label: 'Mermer tasarrufunu karşılaştır', detail: saving
    ? `Sıradaki Divanhane: ${num(marble)} mermer. Mimarbaşı Odası ${num(saving)} mermer tasarruf sağlıyor.`
    : `Mimarbaşı Odası: seviye ${game.buildings.mimar}. Kaynak başına ambar: ${num(capacity(game))}.`,
  action: 'Mimarbaşı Odasını aç', destination: 'mimar' }
}
