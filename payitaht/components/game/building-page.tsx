'use client'
import { displayRateBasis, STANDARD, usesStandardPace } from '@/lib/game/core/standard-pace'
import { IlimArt, YolsuzlukArt, KumSaatiArt } from './resource-art'
import { DefensePanel, DEFENSE, isDefense } from './defense-panel'
import { HarborPanel } from './harbor-panel'
import { StoragePanel } from './storage-panel'
import { CommercePanel, isCommerce } from './commerce-panel'
import { CostPanel } from './cost-panel'
import { COST_WORKSHOPS, isCostWorkshop } from '@/lib/game/cost-register'
import { ProductionPanel, PRODUCTION, isProduction } from './production-panel'
import { Term } from './term'
import { flyGoods } from '@/lib/fx'

/**
 * BİNA SAYFASI — Ikariam'daki bina görünümünün mobil karşılığı.
 *
 * Ikariam'da bir binaya basınca ekranın ortasını o binanın sayfası kaplar:
 * üstte adı, solda görseli ve "Genişlet" kutusu (gereken kaynaklar, süre,
 * yeşil yükseltme oku), ortada binanın kendi işini yapan kutular (Akademi'de
 * bilim adamı kaydırıcısı, Surda savunma tablosu, Ambarda korunan mal
 * tablosu...). Mobilde aynı sıra alt alta dizilir; kutular parşömen gövdeli,
 * kahverengi başlık şeritlidir.
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowUp, LockKeyhole, FlipHorizontal2, RotateCw, Move, ChevronRight, Trash2, X } from './ui-art'
import { GameButton } from './game-button'
import { ConstructionWait } from './construction-wait'
import { constructionWait } from '@/lib/game/construction-wait'
import { CostTokens } from './stat-kit'
import { materialForecast } from '@/lib/game/material-forecast'
import { BottomSheet } from './bottom-sheet'
import { asset } from '@/lib/asset'
import { formatUpgradeValue, isSummaryBuilding, SUMMARY_BUILDINGS, upgradeReturn } from '@/lib/game/building-info'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { BuildingVisualProgress } from './building-visual-progress'
import {
  BUILDINGS, BUILDING_EFFECTS, LUXURY_IDS, LUXURY_NAMES, MAX_LEVEL, RESEARCH, RESOURCE_IDS, RESOURCE_NAMES,
  actionPoints, activeJob, armyUpkeep, buildReason, capacity, contentment, corruption, cost, duration, GOOD_NAMES, goodAmount,
  growthRate, housing, idleWorkers, luxuryCost, maxPopulation, population, rates,
  scientistUpkeepPerMinute, soldiers, takesPlot, tavernLevel,
  wineServed, workerCapacity, type BuildingId, type Command, type Game, type Luxury, type Resource, type UnitId, type WorkerId, formatRate, durationText as time,
} from '@/lib/game/engine'
import { activeCity, type Empire } from '@/lib/game/empire'
import { MuseumPanel } from './culture-panels'
import { luxuryIcons, resourceIcons, JobProgress } from './game-widgets'
import { ResearchEmblem } from './research-art'
import type { ResearchId } from '@/lib/game/engine'
import { ArmyPanel, BuildingEffects } from './game-panels'
import { DemolishConfirm, type Run } from './world-panels'
import { DivanOverview } from './divan-overview'
import { WorkforceSlider, type Figure } from './workforce'
import { t } from '@/lib/i18n/tr'
import { RoyalManagement } from './royal-management'
import { PalaceRegister } from './palace-register'
import { HousingPanel } from './housing-panel'
import { BathhousePanel } from './bathhouse-panel'
import { HuzurArt, KahveArt, NufusArt } from './resource-art'

const num = (n: number) => Math.floor(n).toLocaleString('tr-TR')
const RES_ICON = resourceIcons

/** Ikariam'ın içerik kutusu: kahverengi başlık şeridi + parşömen gövde. */
export function Box({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`bp-box${className ? ` ${className}` : ''}`}><h2 className="bp-box-title">{title}</h2><div className="bp-box-body">{children}</div></section>
}
/** İki ya da üç sütunlu, satırları çizgili tablo (Ikariam table01). */
function Table({ head, rows }: { head?: ReactNode[]; rows: ReactNode[][] }) {
  return <table className="bp-table">
    {head && <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>}
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
  </table>
}
function ResIcon({ id }: { id: Resource | Luxury }) {
  if ((LUXURY_IDS as readonly string[]).includes(id)) { const Icon = luxuryIcons[id as Luxury]; return <Icon className="bp-res-icon bp-lux" aria-hidden="true" /> }
  const Icon = RES_ICON[id as Resource]
  return <Icon className={`bp-res-icon bp-res-${id}`} aria-hidden="true" />
}
const stock = (g: Game, id: Resource | Luxury) => (LUXURY_IDS as readonly string[]).includes(id) ? g.luxury[id as Luxury] : g.resources[id as Resource]
const name = (id: Resource | Luxury) => (LUXURY_IDS as readonly string[]).includes(id) ? LUXURY_NAMES[id as Luxury] : RESOURCE_NAMES[id as Resource]

/**
 * YÜKSELTME DOKU (V2 Faz 2.1): sayfanın altında sabit, başparmak bölgesinde.
 * Üstte maliyet jetonları (eksik olan kırmızı) ve süre, altında Yükselt.
 * İnşaat sürüyorsa ilerleme çubuğu; en yüksek seviyede kısa not.
 */
type SupplyTarget = 'island' | 'merchant'
type OpenSupply = (target: SupplyTarget) => void

function MarbleSupply({ game, onSupply, expanded }: { game: Game; onSupply?: OpenSupply; expanded?: boolean }) {
  const f = materialForecast(game, 'divan', 'mermer')
  if (!f.missing) return null
  const eta = f.minutes === null ? null : time(f.minutes * 60)
  return <details className="bp-marble-supply" open={expanded || undefined}>
    <summary>{num(f.missing)} mermer eksik · Tedarik seçenekleri</summary>
    {!f.fits ? <p>Yükseltmenin mermeri Ambar'a sığmıyor. Önce Ambar'ı geliştir.</p> : <>
      <p><b>Ada madeni:</b> {game.mine.specialty !== 'mermer' ? 'Bu ada mermer üretmiyor. Mermer üreten şehirden nakliye yapabilirsin.' : eta ? `Mevcut üretimle yaklaşık ${eta}. Çevrimdışıyken Ambar sınırı geçerli.` : 'Mermer üretmek için maden işçisi ata.'}</p>
      <p><b>Çarşı:</b> {f.batches ? `Toplam ${num(f.batches)} parti, ${num(f.totalCost)} akçe. ${f.affordable ? `Yükseltme akçesini ayırınca ilk partide ${num(f.affordable)} mermer alabilirsin.` : 'Yükseltme akçesi ayrıldığında alım için bütçe kalmıyor.'}` : 'Tüccardan almak için önce Çarşı kur.'}</p>
      {onSupply && <div className="bp-supply-links">
        {game.mine.specialty === 'mermer' && <GameButton variant="outline" onClick={() => onSupply('island')}>Mermer madenine git</GameButton>}
        {game.buildings.carsi > 0 && <GameButton variant="outline" onClick={() => onSupply('merchant')}>Çarşı’da mermer</GameButton>}
      </div>}
    </>}
  </details>
}

type WaitAction = (target: 'research' | 'build') => void

export function UpgradeDock({ game, id, onBuild, part = 'all', onSupply, supplyExpanded, onWait }: { game: Game; id: BuildingId; onBuild: () => void; part?: 'all' | 'quote' | 'action'; onSupply?: OpenSupply; supplyExpanded?: boolean; onWait?: WaitAction }) {
  const level = game.buildings[id], max = MAX_LEVEL[id]
  const active = activeJob(game)?.id === id ? activeJob(game) : null
  const queued = game.queue.findIndex(job => job.id === id)
  const reason = buildReason(game, id)
  if (level >= max) return part === 'quote' ? null : <div className="bp-dock is-max"><p className="bp-note">En yüksek seviyeye ulaşıldı.</p></div>
  if (active) return part === 'quote' ? null : <div className="bp-dock"><JobProgress job={active} now={game.updatedAt} /></div>
  const c = cost(game, id), lux = luxuryCost(game, id)
  const needs: [Resource | Luxury, number][] = [
    ...RESOURCE_IDS.filter(r => c[r] > 0).map(r => [r, c[r]] as [Resource, number]),
    ...LUXURY_IDS.filter(r => (lux[r] ?? 0) > 0).map(r => [r, lux[r]!] as [Luxury, number]),
  ]
  const fullQueue = queued < 0 && !!constructionWait(game)
  const showMarbleSupply = part !== 'action' && !fullQueue && id === 'divan' && queued < 0 && (lux.mermer ?? 0) > game.luxury.mermer
  const marbleIsBlocker = showMarbleSupply && reason?.startsWith(`${lux.mermer} ${name('mermer')} gerekli.`)
  const art = part === 'all' && BUILDINGS[id].art
  return <div className={`bp-dock${art ? ' has-thumb' : ''}`} aria-label={level ? `Genişlet · Sv. ${level} → ${level + 1}` : 'İnşa et'}>
    {art && <img className="bp-dock-thumb" src={cityBuildingImage(id, level + 1)} alt="" loading="lazy" decoding="async" />}
    {art && <span className="bp-dock-label">{level ? 'Yükseltme gereksinimleri' : 'İnşa gereksinimleri'}</span>}
    {part !== 'action' && <><CostTokens items={needs.map(([r, n]) => ({ key: r, icon: <ResIcon id={r} />, name: name(r), need: n, have: stock(game, r) }))} />
    {queued > 0 && <p className="bp-note"><KumSaatiArt className="size-4" /> İnşaat sırasında {queued + 1}. sırada.</p>}
    {fullQueue && <ConstructionWait game={game} onAction={onWait} showQueueLink />}
    {reason && queued < 0 && !fullQueue && !marbleIsBlocker && <p className="bp-warn"><LockKeyhole className="size-4" /> {reason}</p>}
    {id === 'saray' && reason?.startsWith('Saray inşaatı için Medrese’de Genişleme') && onWait &&
      <GameButton variant="outline" onClick={() => onWait('research')}>Araştırma defterini aç</GameButton>}
    {showMarbleSupply && <MarbleSupply game={game} onSupply={onSupply} expanded={supplyExpanded} />}
    </>}
    {part !== 'quote' && <button type="button" className="bp-upgrade-button" disabled={!!reason}
      title={reason ?? undefined} aria-description={reason ?? undefined}
      onClick={e => { flyGoods(e.currentTarget, Object.fromEntries(needs), true); onBuild() }}>
      <span className="bp-up-arrow"><ArrowUp aria-hidden="true" /></span>{level ? `Yükselt · Sv. ${level + 1}` : 'İnşa et'}
      <span className="bp-up-time"><KumSaatiArt aria-hidden="true" />{time(duration(game, id))}</span>
    </button>}
  </div>
}

type SummaryBuilding = (typeof SUMMARY_BUILDINGS)[number]

function BuildingSummary({ game, id, onBuild, onResearch, onSupply, supplyExpanded, onWait }: { game: Game; id: SummaryBuilding; onBuild: () => void; onResearch?: () => void; onSupply?: OpenSupply; supplyExpanded?: boolean; onWait?: WaitAction }) {
  const level = game.buildings[id]
  const flow = id === 'kereste' || id === 'medrese' ? rates(game) : null
  const storage = capacity(game)
  const mostFilled = [...RESOURCE_IDS, ...LUXURY_IDS].reduce<Resource | Luxury>((highest, good) => goodAmount(game, good) > goodAmount(game, highest) ? good : highest, RESOURCE_IDS[0])
  const heads: Record<SummaryBuilding, [string, string]> = {
    divan: ['Nüfus', `${num(population(game))} / ${num(maxPopulation(game))} kişi`],
    ambar: [`${GOOD_NAMES[mostFilled]} · en dolu stok`, `${num(goodAmount(game, mostFilled))} / ${num(storage)}`],
    kereste: ['Kereste üretimi', `${formatRate((flow?.wood ?? 0) * (usesStandardPace(game) ? 60 : 1))} / ${usesStandardPace(game) ? 'saat' : 'dk'}`],
    medrese: ['İlim üretimi', `${formatRate((flow?.knowledge ?? 0) * (usesStandardPace(game) ? 60 : 1))} / ${usesStandardPace(game) ? 'saat' : 'dk'}`],
    konut: ['Boş barınma', `${num(Math.max(0, housing(game) - population(game)))} yer`],
  }
  const [metricLabel, metricValue] = heads[id]
  const study = game.study
  const forecast = upgradeReturn(game, id)
  const gain = forecast?.metrics[0]
  return <section className="bp-summary" aria-label="Bina özeti">
    <header>
      <b>{level > 0 ? `Seviye ${level}` : 'Henüz kurulmadı'}</b>
      {level > 0 ? <p className="bp-first-metric"><span>{metricLabel}</span><strong>{metricValue}</strong></p> : <p>{BUILDINGS[id].description}</p>}
    </header>
    {level > 0 && id === 'medrese' && onResearch && <div className="bp-research-glance">
      {study ? <div className="bp-study">
        <ResearchEmblem id={study.id as ResearchId} size={28} state="active" />
        <div><strong>{RESEARCH[study.id as ResearchId].name}</strong><JobProgress job={study} now={game.updatedAt} /></div>
      </div> : <p>Süren araştırma yok</p>}
      <div className="academy-research-link"><GameButton size="sm" variant="outline" onClick={onResearch}>Araştırmalara git<ChevronRight data-icon="inline-end" /></GameButton></div>
    </div>}
    {gain && <div className="bp-return" aria-label="Sonraki seviye getirisi">
      <span>{gain.label}</span><b>{formatUpgradeValue(gain.now, '')} → {formatUpgradeValue(gain.next, gain.unit)}</b>
      {forecast?.note && <small>{forecast.note}</small>}
    </div>}
    <UpgradeDock game={game} id={id} onBuild={onBuild} part="quote" onSupply={onSupply} supplyExpanded={supplyExpanded} onWait={onWait} />
  </section>
}

/** Bir üretim yapısının işçi kaydırıcısı (Ikariam'daki "işçi" kutusu). */
const WORK: Record<WorkerId, { figure: Figure; res: Resource; unit: string }> = {
  kereste: { figure: 'oduncu', res: 'wood', unit: 'kereste' },
  medrese: { figure: 'alim', res: 'knowledge', unit: 'ilim' }, carsi: { figure: 'esnaf', res: 'gold', unit: 'akçe (net)' },
}
function Workers({ game, id, unit, perWorker, onCommand }: { game: Game; id: WorkerId; unit: string; perWorker: string; onCommand: (c: Command) => void }) {
  const basis = displayRateBasis(game)
  const w = WORK[id]
  const Icon = RES_ICON[w.res]
  const at = (n: number) => rates({ ...game, workers: { ...game.workers, [id]: n } })
  return <WorkforceSlider label={unit} figure={w.figure} value={game.workers[id]} cap={workerCapacity(game, id)} idle={idleWorkers(game)}
    goldUnit={basis.unit} preview={n => { const projected = at(n), v = projected[w.res]; return { amount: v, gold: w.res === 'gold' ? undefined : projected.gold * basis.factor, icon: <Icon className="workforce-icon" />, text: <><b>{w.res === 'knowledge' || basis.factor !== 1 ? formatRate(v * basis.factor) : num(v)}</b> {w.unit}/{basis.unit}</> } }}
    onCommit={n => onCommand({ type: 'workers', id, value: n })} note={perWorker} />
}

/** Binaya özel kutular. */
function BuildingView({ game, empire, id, onCommand, onRecruit, onNav, onBuildingNav, run, section }: {
  section?: 'overview' | 'people' | 'treasury'
  game: Game; empire: Empire | undefined; id: BuildingId; onCommand: (c: Command) => void; run?: Run
  onRecruit: (id: UnitId, count: number) => void; onNav: (panel: 'build' | 'research' | 'diplomacy' | 'alliance' | 'island' | 'forest' | 'people' | 'cities') => void
  onBuildingNav: (id: BuildingId) => void
}) {
  if (id === 'tophane' || id === 'korsan_kalesi' || id === 'cami' || id === 'tekke' || id === 'mabet') return null // Dedicated action registers own these pages.
  if (isDefense(id)) return <DefensePanel game={game} id={id} onBuilding={onBuildingNav} onCities={() => onNav('cities')} onIsland={() => onNav('island')} />
  if (id === 'carsi') return <CommercePanel game={game} onCommand={onCommand} />
  if (id === 'ticaret_merkezi') return null // TradeCenter children own the live market controls.
  if (isCostWorkshop(id)) return <CostPanel game={game} id={id} onBuilding={onBuildingNav} />
  if (isProduction(id)) return <ProductionPanel game={game} id={id} onCommand={onCommand} onForest={() => onNav('forest')} onIsland={() => onNav('island')} onStorage={() => onBuildingNav('ambar')} onCoffeehouse={() => onBuildingNav('kahvehane')} />
  const r = rates(game)
  switch (id) {
    case 'divan': {
      const content = contentment(game)
      const parts: [string, number][] = [
        ['Taban huzur', 120], ['Hamam', game.buildings.hamam * 60],
        ['Kahvehane', game.buildings.kahvehane * BUILDING_EFFECTS.kahvehaneContentment + (wineServed(game) ? tavernLevel(game) * BUILDING_EFFECTS.kahvehaneWineBonus * (game.research.includes('mutfak') ? 1.2 : 1) : 0)],
        ['Cami', game.buildings.cami * BUILDING_EFFECTS.camiContentment],
        ['Müze ve kültür', game.buildings.muze * BUILDING_EFFECTS.muzeContentment * (game.research.includes('kultur') ? 1.5 : 1) + (game.culture ?? 0) * 50],
      ]
      const other = content - parts.reduce((s, [, n]) => s + n, 0)
      const basis = displayRateBasis(game)
      const gross = r.gold + scientistUpkeepPerMinute(game) + armyUpkeep(game)
      return <>
        {(!section || section === 'overview') && <DivanOverview game={game} empire={empire} run={run} />}
        {(!section || section === 'people') && <>
        <Box title="Şehrin halkı">
          <Table rows={[
            ['Nüfus', <strong key="p">{num(population(game))} / {num(maxPopulation(game))}</strong>],
            ['Büyüme', growthRate(game) > 0 ? `+${formatRate(growthRate(game) * basis.factor)} kişi/${basis.unit}` : 'Tavanda'],
            ['Barınma (Konaklar)', num(housing(game))],
            ['Boşta halk', num(idleWorkers(game))],
            ['Asker', num(soldiers(game))],
          ]} />
        </Box>
        <Box title={`Huzur · ${num(content)}`}>
          <Table rows={[...parts.filter(([, n]) => n).map(([l, n]) => [l, `+${num(n)}`]), ...(other ? [['Araştırma, mucize, yönetim', `${other > 0 ? '+' : ''}${num(other)}`]] : [])]} />
          <p className="bp-note">Nüfus, barınma ile huzurdan küçük olanına doğru büyür.</p>
        </Box>
        </>}
        {(!section || section === 'treasury') && <Box title="Hazine">
          <Table rows={[
            [<Term key="t" label="Vergi ve esnaf" />, `+${num(gross * basis.factor)} akçe/${basis.unit}`],
            [<Term key="t" label="Âlim maaşları" />, `${formatRate(-scientistUpkeepPerMinute(game) * basis.factor)} akçe/${basis.unit}`],
            [<Term key="t" label="Ordu bakımı" />, `${formatRate(-armyUpkeep(game) * basis.factor)} akçe/${basis.unit}`],
            [<strong key="n"><Term label="Net gelir" /></strong>, <strong key="v">{num(r.gold * basis.factor)} akçe/{basis.unit}</strong>],
            [<span key="t" className="painted-term"><YolsuzlukArt width={20} height={20} /><Term label="Yolsuzluk" /></span>, `%${Math.round(corruption(game) * 100)}`],
            [<Term key="t" label="Sefer hakkı" />, `aynı anda ${actionPoints(game)} sefer`],
          ]} />
        </Box>}
      </>
    }
    case 'medrese': {
      return <>
        <Box title="Âlimler">
          <Workers game={game} id="medrese" unit="Âlim" perWorker={usesStandardPace(game) ? "Her âlim indirimlerden önce saatte " + STANDARD.scholarMaintenanceHour + " akçe maaş alır." : "Her âlim saatte 9 akçe maaş alır."} onCommand={onCommand} />
          <details className="academy-ledger"><summary>Maaşlar ve tamamlanan araştırmalar</summary><Table rows={[
            ['Âlim maaşı', `${num(scientistUpkeepPerMinute(game) * 60)} akçe/saat`],
            ['Tamamlanan araştırma', `${game.research.length}`],
          ]} /></details>
        </Box>
      </>
    }
    case 'ambar': case 'depo': return <StoragePanel game={game} showCapacity={id === 'depo'} />
    case 'kisla': case 'tersane': case 'liman':
      return <>
        {id === 'liman' && empire && run && <HarborPanel empire={empire} game={game} run={run} onTransport={() => onNav('cities')} />}
        {id !== 'liman' && <Box title={id === 'tersane' ? 'Gemi yapımı' : 'Asker eğitimi'} className="bp-army">
          <ArmyPanel game={game} onRecruit={onRecruit} onBuild={onBuildingNav} home={id} />
        </Box>}
      </>
    case 'konut': return <HousingPanel game={game} onPeople={() => onNav('people')} onHamam={() => onBuildingNav('hamam')} />
    case 'hamam': return <BathhousePanel game={game} onPeople={() => onNav('people')} onHousing={() => onBuildingNav('konut')} />
    case 'kahvehane': return null // The live ikram controls arrive through TavernPanel children.
    case 'muze': return <MuseumPanel game={game} empire={empire} onDiplomacy={() => onNav('diplomacy')} />
    case 'saray': case 'valilik': return <PalaceRegister game={game} empire={empire} id={id} onCities={() => onNav('cities')} />
    default: return null
  }
}

/**
 * Ikariam sayfa çerçevesi: üst şerit (geri, başlık, rozet), isteğe bağlı sahne
 * görseli ve parşömen kaydırma alanı. Bina sayfaları ve bütün danışman
 * panelleri (Kışla, Araştırma, Dünya...) bu çerçeveyi kullanır.
 */
export function IkaPage({ title, subtitle, badge, hero, onClose, children, label, sheet, footer, className, toolbar }: {
  title: string; subtitle?: string; badge?: ReactNode; hero?: string | null; onClose: () => void; children: ReactNode; label?: string
  /** Sayfanın altında sabit kalan alan (bina sayfasında Yükselt doku). */
  footer?: ReactNode
  toolbar?: ReactNode
  className?: string
  /** Haritada seçilen şey: tam sayfa yerine alt çekmece (harita arkada görünür). */
  sheet?: boolean
}) {
  const pageRef = useRef<HTMLDivElement>(null)
  const pageName = label ?? title
  useLayoutEffect(() => {
    if (sheet) return
    const page = pageRef.current
    if (!page) return
    const opener = document.activeElement
    return () => {
      // A child page can replace its parent. Never steal focus from the new page.
      queueMicrotask(() => {
        if (page.isConnected || document.activeElement !== document.body) return
        const target = opener instanceof HTMLElement && opener.isConnected && opener.getClientRects().length
          ? opener : document.querySelector<HTMLElement>('.ika-nav [aria-current="page"], .ika-nav [data-nav="city"]')
        target?.focus({ preventScroll: true })
      })
    }
  }, [sheet])
  useLayoutEffect(() => {
    if (!sheet) pageRef.current?.focus({ preventScroll: true })
  }, [sheet, pageName])
  // The city HUD and main navigation intentionally stay interactive.
  const pageKey = (e: ReactKeyEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || !(e.target instanceof Element) || e.target.closest('[role="dialog"]') !== e.currentTarget) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
    }
  }
  if (sheet) return <BottomSheet label={label ?? title} onClose={onClose}>
    <header className="bp-bar">
      <div className="bp-title"><h1>{title}</h1>{subtitle && <small>{subtitle}</small>}</div>
      {badge}
      <button type="button" className="bp-back" onClick={onClose} aria-label={t.action.close}><X /></button>
    </header>
    <div className="bp-scroll">{children}</div>
  </BottomSheet>
  return <div ref={pageRef} className={className ? `bp ${className}` : 'bp'} tabIndex={-1} onKeyDown={pageKey} role="dialog" aria-label={pageName}>
    <header className="bp-bar">
      <button type="button" className="bp-back" onClick={onClose} aria-label={t.action.back}><ArrowLeft /></button>
      <div className="bp-title"><h1>{title}</h1>{subtitle && <small>{subtitle}</small>}</div>
      {badge}
      <button type="button" className="bp-back bp-close" onClick={onClose} aria-label={t.action.close}><X /></button>
    </header>
    {toolbar}
    <div className="bp-scroll">
      {hero !== undefined && <section className="bp-hero bp-hero-small">{hero ? <img src={hero} alt="" /> : null}</section>}
      {children}
    </div>
    {footer}
  </div>
}

export function BuildingPage({ game, empire, id, onClose, onBuild, onFlip, onMove, onCommand, onRecruit, onNav, onBuildingNav, run, children, toolbar, onSupply, supplyExpanded }: {
  game: Game; empire: Empire | undefined; id: BuildingId; run?: Run
  onClose: () => void; onBuild: () => void; onFlip: () => void; onMove: () => void
  onCommand: (c: Command) => void; onRecruit: (id: UnitId, count: number) => void
  onNav: (panel: 'build' | 'research' | 'diplomacy' | 'alliance' | 'island' | 'forest' | 'people' | 'cities') => void; onBuildingNav: (id: BuildingId) => void
  children?: ReactNode; toolbar?: ReactNode; onSupply?: OpenSupply; supplyExpanded?: boolean
}) {
  const b = BUILDINGS[id], level = game.buildings[id], max = MAX_LEVEL[id]
  const forecast = Array.from({ length: Math.min(4, max - level) }, (_, step) => {
    const projected: Game = { ...game, buildings: { ...game.buildings, [id]: level + step } }
    return { level: level + step + 1, price: cost(projected, id), seconds: duration(projected, id) }
  })
  const city = empire ? activeCity(empire).name : ''
  const [razing, setRazing] = useState(false)
  // ⓘ: açıklamanın tamamı ve "Nasıl işler?" kutuları yalnız istenince görünür.
  const help = false
  // Sekmeler: binanın kendi işi (Yapı) ve gelişim bilgisi (Gelişim).
  const [tab, setTab] = useState<'yapi' | 'gelisim'>('yapi')
  const workRef = useRef<HTMLDivElement>(null)
  const [hasWork, setHasWork] = useState(true)
  useLayoutEffect(() => { setHasWork(!!workRef.current?.childElementCount) }, [id, level, children])
  // Başka binaya geçince sayfa baştan: binanın kendi işi, açıklama kapalı.
  useEffect(() => { setTab('yapi'); setRazing(false) }, [id])
  useLayoutEffect(() => {
    workRef.current?.closest<HTMLElement>('.bp-scroll')?.scrollTo({ top: 0, behavior: 'instant' })
  }, [id, tab])
  const movable = level > 0 && takesPlot(id)
  const coastId = id === 'liman' || id === 'tersane' ? id : null
  const coast = coastId !== null
  const facing = coastId ? game.coastFacing[coastId] : undefined
  const facingLabel = facing === 'left' ? 'Sol' : facing === 'right' ? 'Sağ' : 'Düz'
  const nextFacing = facing === 'straight' ? 'right' : facing === 'right' ? 'left' : 'straight'
  const showTab = hasWork ? tab : 'gelisim'
  const defense = isDefense(id) ? DEFENSE[id] : null
  const production = isProduction(id) ? PRODUCTION[id] : null
  const workshop = isCostWorkshop(id) ? COST_WORKSHOPS[id] : null
  const commerce = isCommerce(id), exchange = id === 'kara_pazar', maritime = id === 'liman' || id === 'tersane'
  const armament = id === 'tophane' || id === 'korsan_kalesi'
  const devotion = id === 'cami' || id === 'tekke' || id === 'mabet'
  const culture = id === 'muze' || id === 'karagoz'
  const palace = id === 'saray' || id === 'valilik'
  const royalWork = palace || culture || devotion || armament || defense || maritime || exchange || commerce || workshop || production || id === 'kisla' || id === 'medrese' || id === 'konut' || id === 'hamam' || id === 'kahvehane' || id === 'ambar' || id === 'depo'
  const fixedAction = isSummaryBuilding(id) ? <div className="bp-action-footer"><UpgradeDock game={game} id={id} onBuild={onBuild} part="action" /></div> : undefined
  if (id === 'divan' || id === 'elcilik') return <IkaPage footer={fixedAction} title={b.name} label={`${b.name} sayfası`} onClose={onClose}
    className={`bp-building bp-of-${id} bp-court bp-royal bp-management bp-civic-register${help ? ' show-help' : ''}`}
    >
    <RoyalManagement key={id} game={game} empire={empire} id={id} city={city} help={help} onNav={onNav}
      overview={<BuildingView game={game} empire={empire} id={id} section="overview" onCommand={onCommand} onRecruit={onRecruit} onNav={onNav} onBuildingNav={onBuildingNav} run={run} />}
      summary={id === 'divan' ? <BuildingSummary game={game} id={id} onBuild={onBuild} onSupply={onSupply} supplyExpanded={supplyExpanded} onWait={onNav} /> : undefined}
      people={<BuildingView game={game} empire={empire} id={id} section="people" onCommand={onCommand} onRecruit={onRecruit} onNav={onNav} onBuildingNav={onBuildingNav} run={run} />}
      administration={<><BuildingView game={game} empire={empire} id="divan" section="treasury" onCommand={onCommand} onRecruit={onRecruit} onNav={onNav} onBuildingNav={onBuildingNav} run={run} />{children}</>}
      spies={<><ArmyPanel game={game} onRecruit={onRecruit} onBuild={onBuildingNav} home="elcilik" register />{children}<GameButton variant="outline" onClick={() => onBuildingNav('siginak')}>Gizli Sığınak</GameButton></>}
      development={<><UpgradeDock game={game} id={id} onBuild={onBuild} part={fixedAction ? 'quote' : 'all'} onSupply={onSupply} onWait={onNav} /><Box title="Seviye etkisi"><BuildingEffects game={game} id={id} level={level} max={max} /></Box>
        {forecast.length > 0 && <Box title="Sonraki seviyeler"><Table head={['Sv.', 'Maliyet', 'Süre']} rows={forecast.map(f => [`${f.level}`, <span key="c" className="bp-mini-costs">{RESOURCE_IDS.filter(r => f.price[r] > 0).map(r => <span key={r}><ResIcon id={r} />{num(f.price[r])}</span>)}</span>, time(f.seconds)])} /></Box>}
        <BuildingVisualProgress id={id} level={level} facing={game.flips.includes(id) ? 'right' : undefined} />
        <details className="building-description"><summary>Yapı bilgisi ve düzenleme</summary><p>{b.description}</p>
        {level > 0 && <div className="management-tools"><GameButton variant="outline" onClick={onFlip}>Yönünü çevir</GameButton>{id !== 'divan' && <><GameButton variant="outline" onClick={onMove}>Başka arsaya taşı</GameButton><GameButton variant="destructive" onClick={() => setRazing(v => !v)}>Yapıyı yık</GameButton></>}</div>}
        {razing && <DemolishConfirm game={game} id={id} onCommand={onCommand} onClose={() => setRazing(false)} />}</details></>} />
  </IkaPage>
  return <IkaPage toolbar={royalWork ? undefined : toolbar} title={b.name} subtitle={`${city} · ${b.category.toLocaleLowerCase('tr')}`} label={`${b.name} sayfası`} onClose={onClose}
    className={`bp-building bp-of-${id}${royalWork ? ' bp-royal' : ''}${production ? ' bp-production' : ''}${workshop ? ' bp-cost' : ''}${commerce ? ' bp-commerce' : ''}${exchange ? ' bp-exchange' : ''}${maritime ? ' bp-maritime' : ''}${defense ? ' bp-defense' : ''}${armament ? ' bp-armament' : ''}${devotion ? ' bp-devotion' : ''}${culture ? ' bp-culture' : ''}${palace ? ' bp-palace' : ''}${help ? ' show-help' : ''}`}
    footer={fixedAction ?? (royalWork ? undefined : <UpgradeDock game={game} id={id} onBuild={onBuild} onWait={onNav} />)}>
      {palace && <figure className="academy-banner"><img src={asset(`/images/game/ui/palace/${id}.webp`)} alt={id === 'saray' ? 'Osmanlı Sarayında Ege kolonilerinin fermanı' : 'Valilikte şehir idaresinin sicili'} /><figcaption>Seviye {level}</figcaption></figure>}
      {culture && <figure className="academy-banner"><img src={asset(`/images/game/ui/culture/${id}.webp`)} alt={id === 'muze' ? 'Osmanlı Müzesinde eserleri inceleyen ziyaretçiler' : 'Osmanlı avlusunda Karagöz ve Hacivat gölge oyunu'} /><figcaption>Seviye {level}</figcaption></figure>}
      {devotion && <figure className="academy-banner"><img src={asset(`/images/game/ui/devotion/${id}.webp`)} alt={id === 'cami' ? 'Cami avlusunda imam ve halk' : id === 'tekke' ? 'Ahi loncalarının atölye avlusu' : 'Ongun Mabedinde sunu alanı'} /><figcaption>Seviye {level}</figcaption></figure>}
      {armament && <figure className="academy-banner"><img src={asset(`/images/game/ui/armament/${id}.webp`)} alt={id === 'tophane' ? 'Osmanlı top ve teçhizat atölyesi' : 'Ege kıyısında korsan seferinin hazırlığı'} /><figcaption>Seviye {level}</figcaption></figure>}
      {defense && <figure className="academy-banner"><img src={asset(`/images/game/ui/defense/${id}.webp`)} alt={defense.alt} /><figcaption>Seviye {level}</figcaption></figure>}
      {maritime && <figure className="academy-banner"><img src={asset(`/images/game/ui/maritime/${id === 'liman' ? 'harbor' : 'shipyard'}.webp`)} alt={id === 'liman' ? 'Osmanlı limanında yükleme' : 'Osmanlı tersanesinde gemi inşası'} /><figcaption>Seviye {level}</figcaption></figure>}
      {commerce && id !== 'ticaret_merkezi' && <figure className="academy-banner"><img src={asset(`/images/game/ui/commerce/${id === 'carsi' ? 'bazaar' : 'caravanserai'}.webp`)} alt={id === 'carsi' ? 'Osmanlı çarşısında esnaf ve alışveriş' : 'Osmanlı tüccarhanesinin yük ve defter avlusu'} /><figcaption>Seviye {level}</figcaption></figure>}
      {workshop && <figure className="academy-banner"><img src={asset(`/images/game/ui/cost/${id}.webp`)} alt={workshop.alt} /><figcaption>Seviye {level}</figcaption></figure>}
      {id === 'depo' && <figure className="academy-banner"><img src={asset(`/images/game/ui/storage/depot.webp`)} alt="Osmanlı deposunun yükleme avlusu" /><figcaption>Seviye {level}</figcaption></figure>}
      {id === 'kahvehane' && <figure className="academy-banner"><img src={asset('/images/game/ui/coffeehouse/terrace.webp')} alt="Osmanlı kahvehanesinin Ege’ye bakan sohbet terası" /><figcaption>Seviye {level}</figcaption></figure>}
      {id === 'hamam' && <figure className="academy-banner"><img src={asset('/images/game/ui/bathhouse/court.webp')} alt="Osmanlı hamamının şadırvanlı dinlenme avlusu" /><figcaption>Seviye {level}</figcaption></figure>}
      {razing && <DemolishConfirm game={game} id={id} onCommand={onCommand} onClose={() => setRazing(false)} />}

      {hasWork && <div className="bp-tabs" role="tablist" aria-label={`${b.name} bölümleri`}>
        <button type="button" role="tab" aria-selected={showTab === 'yapi'} onClick={() => setTab('yapi')}>{palace && <img src={asset('/images/game/ui/approved-court/seal.webp')} alt="" width={32} height={32} />}{culture && <img src={asset('/images/game/icons/res-ilim-v2.webp')} alt="" width={32} height={32} />}{devotion && <img src={asset('/images/game/icons/res-ilim-v2.webp')} alt="" width={32} height={32} />}{armament && <img src={asset(`/images/game/units/${id === 'tophane' ? 'topcu' : 'kadirga'}.webp`)} alt="" width={32} height={32} />}{defense && <img src={asset(`/images/game/${defense.icon}`)} alt="" width={32} height={32} />}{maritime && <img src={asset(`/images/game/units/${id === 'liman' ? 'nakliye' : 'kadirga'}.webp`)} alt="" width={32} height={32} />}{(commerce || exchange) && <img src={asset('/images/game/icons/res-akce.webp')} alt="" width={32} height={32} />}{workshop && <img src={asset(`/images/game/icons/res-${workshop.resource === 'wood' ? 'kereste' : workshop.resource}.webp`)} alt="" width={32} height={32} />}{production && <img src={asset(`/images/game/icons/res-${production.resource === 'wood' ? 'kereste' : production.resource}.webp`)} alt="" width={32} height={32} />}{id === 'kisla' && <img className="barracks-tab-emblem" src={asset('/images/game/ui/barracks/army-medallion.webp')} alt="Yeniçeri börkü" width={32} height={32} />}{id === 'medrese' && <IlimArt className="size-6" />}{id === 'konut' && <NufusArt width={32} height={32} />}{id === 'hamam' && <HuzurArt width={32} height={32} />}{id === 'kahvehane' && <KahveArt width={32} height={32} />}{(id === 'ambar' || id === 'depo') && <img src={asset('/images/game/ui/storage/storage-icon.webp')} alt="" width={32} height={32} />}{palace ? id === 'saray' ? 'Koloniler' : 'İdare' : culture ? id === 'muze' ? 'Kültür' : 'Gösteriler' : devotion ? id === 'cami' ? 'İbadet' : id === 'tekke' ? 'Loncalar' : 'Kutsama' : armament ? id === 'tophane' ? 'Teçhizat' : 'Korsan seferi' : defense ? defense.tab : maritime ? id === 'liman' ? 'Ticaret filosu' : 'Gemi yapımı' : exchange ? 'Mal takası' : commerce ? id === 'carsi' ? 'Esnaf ve tüccar' : 'Ticaret' : workshop ? 'Tasarruf' : production ? 'Üretim' : id === 'ambar' || id === 'depo' ? 'Stoklar' : id === 'kisla' ? 'Kara ordusu' : id === 'medrese' ? 'İlim meclisi' : id === 'konut' ? 'Mahalle' : id === 'hamam' ? 'Halkın huzuru' : id === 'kahvehane' ? 'İkram' : b.name}</button>
        <button type="button" role="tab" aria-selected={showTab === 'gelisim'} onClick={() => setTab('gelisim')}>{royalWork && <img className="barracks-development-icon" src={asset('/images/game/ui/barracks/development-icon.webp')} alt="" width={32} height={32} />}Gelişim</button>
      </div>}
      <div ref={workRef} className="bp-tabpanel" hidden={showTab !== 'yapi'}>
        {showTab === 'yapi' && isSummaryBuilding(id) && <BuildingSummary game={game} id={id} onBuild={onBuild} onResearch={id === 'medrese' ? () => onNav('research') : undefined} onWait={onNav} />}
        <BuildingView game={game} empire={empire} id={id} onCommand={onCommand} onRecruit={onRecruit} onNav={onNav} onBuildingNav={onBuildingNav} run={run} />
        {children}
      </div>
      <div className="bp-tabpanel" hidden={showTab !== 'gelisim'}>
      {royalWork && <UpgradeDock game={game} id={id} onBuild={onBuild} part={fixedAction ? 'quote' : 'all'} onWait={onNav} />}
      {id === 'ticaret_merkezi' && <figure className="academy-banner"><img src={asset(`/images/game/ui/commerce/caravanserai.webp`)} alt="Osmanlı tüccarhanesinin yük ve defter avlusu" /><figcaption>Seviye {level}</figcaption></figure>}
      <Box title="Seviye etkisi"><BuildingEffects game={game} id={id} level={level} max={max} /></Box>
      {forecast.length > 0 && <Box title="Sonraki seviyeler">
        <Table head={['Sv.', 'Maliyet', 'Süre']} rows={forecast.map(f => [
          `${f.level}`,
          <span key="c" className="bp-mini-costs">{RESOURCE_IDS.filter(r => f.price[r] > 0).map(r => <span key={r}><ResIcon id={r} />{num(f.price[r])}</span>)}</span>,
          time(f.seconds),
        ])} />
      </Box>}
      {id === 'ambar' && <figure className="academy-banner"><img src={asset(`/images/game/ui/storage/warehouse.webp`)} alt="Osmanlı ambarında sandıklar ve erzak" /><figcaption>Seviye {level}</figcaption></figure>}
      {id === 'konut' && <figure className="academy-banner"><img src={asset('/images/game/ui/housing/neighborhood.webp')} alt="Osmanlı mahallesinde günlük yaşam" /><figcaption>Seviye {level}</figcaption></figure>}
      {isProduction(id) && <figure className="academy-banner"><img src={asset(`/images/game/ui/production/${PRODUCTION[id].scene}.webp`)} alt={PRODUCTION[id].alt} /><figcaption>Seviye {level}</figcaption></figure>}
      {id === 'kisla' && <figure className="barracks-banner">
        <img src={asset('/images/game/ui/barracks/courtyard.webp')} alt="Osmanlı kışlasının sancaklı eğitim avlusu" />
        <figcaption>Seviye {level}</figcaption>
      </figure>}
      {id === 'medrese' && <figure className="academy-banner"><img src={asset('/images/game/ui/medrese/library.webp')} alt="Osmanlı medresesinde ilim meclisi" /><figcaption>Seviye {level}</figcaption></figure>}
      <BuildingVisualProgress id={id} level={level} facing={facing ?? (game.flips.includes(id) ? 'right' : undefined)} />
      <details className="building-description"><summary>{b.name} hakkında</summary><p>{b.description}</p></details>
      {level > 0 && <details className="building-operations"><summary>Yapı işlemleri</summary><div>
        {movable && b.art && coast && <GameButton variant="outline" onClick={() => coastId && onCommand({ type: 'face', id: coastId, facing: nextFacing })}><RotateCw />Yön: {facingLabel}</GameButton>}
        {movable && b.art && !coast && <GameButton variant="outline" onClick={onFlip}><FlipHorizontal2 />Yönünü çevir</GameButton>}
        {movable && id !== 'korsan_kalesi' && <GameButton variant="outline" onClick={onMove}><Move />Başka arsaya taşı</GameButton>}
        <GameButton variant="destructive" onClick={() => setRazing(v => !v)}><Trash2 />Yapıyı yık</GameButton>
      </div></details>}
      </div>
  </IkaPage>
}
