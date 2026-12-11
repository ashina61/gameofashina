'use client'

import { usesStandardPace } from '@/lib/game/core/standard-pace'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { X, Check } from './ui-art'

import { saveBackupFile } from '@/lib/backup-file'
import { SettingsPanel } from './settings-panel'
import { QuestChip } from './quest-chip'
import { ExpansionChip } from './expansion-plan'
import { expansionPlan, type ExpansionTarget } from '@/lib/game/expansion-plan'
import { GuideSpot } from './guide-spot'
import { AwaySummaryCard } from './away-summary'
import type { AwaySummary } from '@/lib/game/away'
import { AlliancePanel } from './alliance-panel'
import { bannerLook } from '@/lib/game/banner'
import { citySiegeAppearance } from '@/lib/game/siege-appearance'
import { cityLifeFleet } from '@/lib/game/city-life-plan'
import { BannerContext } from './building-art'
import { play, wantAmbience, type Sfx } from '@/lib/sfx'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'

import { CityScene } from './city-scene'
import { CityAgenda } from './city-agenda'
import { BuildingList, ResearchPanel, PlotPicker, IslandPanel } from './game-panels'
import { ArmyRegister } from './army-register'
import { WorldMap, type AtlasSelection } from './world-map'
import { PeoplePage, SettlementsPage } from './civic-pages'
import { PageStocks } from './page-stocks'
import { TreasuryPage } from './treasury-page'
import { IslandView, NpcPanel } from './island-view'
import { EmpireOverview } from './overview'
import { BuildingPage, IkaPage } from './building-page'
import { MarbleMerchant } from './marble-merchant'
import { BuildingPreview } from './building-preview'
import { CityAdmin, TradeCenter, ExperimentPanel, ForestPanel, TavernPanel, WorldPanel, type EnvoyTab, type Op } from './world-panels'
import { THREAT_WARNING_MS, dispatchBlockade, dispatchRaid, targetName } from '@/lib/game/expeditions'
import { ExchangePanel, ForeignSpies, FuturePanel, GuildPanel, PiracyPanel, TemplePanel, TheatrePanel, ThreatBanner, UpgradePanel } from './ikariam-panels'
import { badgeBudget } from '@/lib/game/badges'
import { IkaNav, IkaTopBar, CityActivity, CityShortcuts, advisorNews, type AdvisorSeen, type IkaNavKey } from './ika-hud'
import { PersonArt } from './workforce'
import { ArmyAdvisor, CityAdvisor, researchAdvice } from './advisor-pages'
import type { AdvisorId } from './advisor-portraits'

import { takeAwaySummary, useGame } from '@/hooks/use-game'
import { usePwa } from '@/hooks/use-pwa'
import { useAlerts, useNotifySetting } from '@/hooks/use-alerts'
import { BUILDINGS, BUILDING_IDS, OBJECTIVES, PLOTS, RESEARCH, freePlotsFor, objectiveDone, takesPlot, type BuildingId, type Command } from '@/lib/game/engine'
import { firstSessionStep } from '@/lib/game/first-session'
import { cn } from '@/lib/utils'
import { SovereignPage } from './sovereign-page'
import { JournalPage, ChangelogPage } from './chronicle-pages'
import { GodsPanel } from './gods-panel'
import { ObjectivesPage } from './objectives-page'
import { showProgress } from './progress-toast'

import { asset } from '@/lib/asset'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { activeCity, colonyVoyageDuration, islandOf, type IslandId } from '@/lib/game/empire'
import type { Cargo } from '@/lib/game/empire'
import { t } from '@/lib/i18n/tr'

/** Android paketi (Capacitor): ana ekrana ekleme bölümü gereksiz. */
const native = process.env.NEXT_PUBLIC_NATIVE === '1'
/** Bildirim: aynı mesaj üst üste yığılmaz, eskisinin yerine geçer. */
const say = {
  ok: (m: string, sound: Sfx = 'ok') => { play(sound); toast.success(m, { id: m }) },
  no: (m: string) => { play('error'); toast.error(m, { id: m }) },
}
type Panel = 'alliance' | 'forest' | 'build' | 'research' | 'journal' | 'settings' | 'economy' | 'objectives' | 'people' | 'cities' | 'army' | 'diplomacy' | 'island' | 'reports' | 'advisor-city' | 'profile' | 'changelog' | 'map' | 'overview' | 'merchant' | null
export default function GameShell({ onTitle }: { onTitle?: () => void } = {}) {
  const { game, empire, command, selectCity, colonize, sendCargo, spy, raid, piracy, run, warning, reset, exportSave, importSave } = useGame()
  /** Danışman sayfalarının sahne görseli (Ikariam'daki gibi her ekranın bir resmi var). */
  function panelHero(): string | null | undefined {
    if (!game) return undefined
    if (npc) return npc.startsWith('r-') ? cityBuildingImage('divan', 12) : asset(`/images/game/buildings/npc-${npc.split('-').pop()}.webp`)
    if (plot !== null) return asset('/images/game/buildings/site.webp')
    const map: Partial<Record<Exclude<Panel, null>, string>> = {
      army: cityBuildingImage('kisla', Math.max(1, game.buildings.kisla)),
      island: asset(`/images/game/buildings/mine-${game.mine.specialty}.webp`), forest: asset('/images/game/buildings/forest-hero.webp'), build: cityBuildingImage('mimar', 2),
    }
    return panel ? map[panel] ?? undefined : undefined
  }
  function runOp(op: Op, ok?: string) { const e = run(op); if (e) { say.no(e); return false } if (ok) say.ok(ok); return true }
  function openRival(id: string, envoy: EnvoyTab | null = null) {
    setBuildingReturn(null); setEnvoyTab(envoy); setPanel(null); setSelected(null); setPlot(null); setNpc(id)
  }
  function dismissPage() {
    if (buildingReturn && panel === buildingReturn.panel && plot === null && !npc) {
      const origin = buildingReturn.id
      openBuilding(origin)
      setBuildingDetails(true)
      if (buildingReturn.supply) {
        setSupplyExpanded(true)
        if (buildingReturn.keyboard) requestAnimationFrame(() => {
          document.querySelector<HTMLElement>('.bp-marble-supply summary')?.focus({ preventScroll: true })
        })
      }
      return
    }
    setBuildingReturn(null)
    if (panel === 'map') setAtlasSelection(null)
    setPanel(npc && envoyTab ? 'diplomacy' : null)
    setPlot(null); setNpc(null)
  }
  /** Şehir sahnesi ya da ada görünümü. */
  const [view, setView] = useState<'city' | 'island'>('city')
  /** Ada görünümünde açılan bağımsız yerleşim. */
  const [npc, setNpc] = useState<string | null>(null)
  const [envoyTab, setEnvoyTab] = useState<EnvoyTab | null>(null)
  /** Ada görünümünde gösterilen ada (boşsa aktif şehrin adası). */
  const [viewIsland, setViewIsland] = useState<IslandId | null>(null)
  const [atlasRegister, setAtlasRegister] = useState<'cargo' | 'army' | null>(null)
  const [atlasSelection, setAtlasSelection] = useState<AtlasSelection | null>(null)
  const [atlasOrigin, setAtlasOrigin] = useState<{ view: 'city' | 'island'; island: IslandId | null; keyboard?: boolean } | null>(null)
  function focusMapControl(selector: string) {
    requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }))
  }
  function returnToAtlas() {
    if (!atlasOrigin) return
    setView(atlasOrigin.view); setViewIsland(atlasOrigin.island); setAtlasOrigin(null); setPanel('map')
    if (atlasOrigin.keyboard) focusMapControl('.world-map [data-map-open-island]')
  }
  function inspectIslandColony(id: IslandId, coastalSite?: string) {
    const keyboard = document.activeElement?.matches('.island-view [aria-haspopup="dialog"]:focus-visible, .island-view .map-inspection button:focus-visible')
    const savedCamera = atlasOrigin && atlasSelection?.id === id ? atlasSelection.camera : undefined
    if (atlasOrigin) returnToAtlas()
    else openPanel('map')
    setAtlasSelection({ id, camera: savedCamera, coastalSite })
    if (keyboard) focusMapControl('.world-map .map-inspection .bp-close')
  }
  function closeIsland() {
    if (atlasOrigin) returnToAtlas()
    else { setView('city'); setViewIsland(null) }
  }
  const { install, installAvailable, installed, offlineState, prepareOffline, canPrepareOffline } = usePwa()
  useAlerts(empire)
  const notify = useNotifySetting()
  const [panel, setPanel] = useState<Panel>(null)
  const [showExpansion, setShowExpansion] = useState(false)
  // A link inside an open building is a child of that building, not a global tab.
  const [buildingReturn, setBuildingReturn] = useState<{ id: BuildingId; panel: Exclude<Panel, null>; supply?: boolean; keyboard?: boolean } | null>(null)
  const [supplyExpanded, setSupplyExpanded] = useState(false)
  const [resourcesOpen, setResourcesOpen] = useState(false)
  const [agendaOpen, setAgendaOpen] = useState(false)
  // Dönüşte "yokluğunda olanlar" özeti (kayıt ilk yüklendiğinde bir kez).
  const [away, setAway] = useState<AwaySummary | null>(null)
  const [selected, setSelected] = useState<BuildingId | null>(null)
  const [buildingDetails, setBuildingDetails] = useState(false)
  const [placement, setPlacement] = useState<{ id: BuildingId; plot: number | null } | null>(null)
  /** Oyuncunun haritada dokundugu BOS arsa; yapi secimi buradan yapilir. */
  const [plot, setPlot] = useState<number | null>(null)
  const saveImportRef = useRef<HTMLInputElement>(null)
  const mercanResources = empire && activeCity(empire).islandId === 'mercan'
  const currentCityName = empire ? activeCity(empire).name : 'Sahilhisar'
  // Aktif oturumda tamamlanan inşa/yükseltmeye ses + titreşim + kısa bildirim.
  // Şehir değiştirildiğinde farklı seviyeleri "yeni tamamlandı" sanmamak için cityId de tutulur.
  const completionRef = useRef<{ cityId: string; levels: Record<BuildingId, number> } | null>(null)
  useEffect(() => {
    if (!game || !empire) return
    const cityId = empire.activeCityId
    const prev = completionRef.current
    if (!prev || prev.cityId !== cityId) {
      completionRef.current = { cityId, levels: { ...game.buildings } }
      return
    }
    const completed = BUILDING_IDS.filter(id => game.buildings[id] > prev.levels[id])
    completionRef.current = { cityId, levels: { ...game.buildings } }
    if (!completed.length) return
    const id = completed[0]
    showProgress({ kind: 'build', id, level: game.buildings[id] })
  }, [game, empire])
  // V2 Faz 3.7 / 3.5: biten araştırmaya parşömen sesi, seferden dönen orduya davul yürüyüşü.
  const learnedRef = useRef<{ cityId: string; n: number } | null>(null)
  useEffect(() => {
    if (!game || !empire) return
    const prev = learnedRef.current
    learnedRef.current = { cityId: empire.activeCityId, n: game.research.length }
    if (!prev || prev.cityId !== empire.activeCityId || game.research.length <= prev.n) return
    const id = game.research[game.research.length - 1]
    say.ok(`${RESEARCH[id].name} keşfedildi.`, 'scroll')
  }, [game, empire])
  const missionCount = (empire?.missions ?? []).length
  const seenMissions = useRef(missionCount)
  useEffect(() => {
    const prev = seenMissions.current
    seenMissions.current = missionCount
    if (missionCount === prev) return
    if (missionCount < prev) play('march')
    window.dispatchEvent(new CustomEvent('payitaht-city-fx', { detail: missionCount > prev ? 'sail' : 'march' }))
  }, [missionCount])
  /** TAŞIMA kipi: hangi bina taşınıyor + o an hedeflenen arsa (✓ ile onaylanır). */
  const [moving, setMoving] = useState<BuildingId | null>(null)
  const [movePlot, setMovePlot] = useState<number | null>(null)
  /* SES: şehirde (isteğe bağlı) ortam sesi; yeni bir düşman ordusu yola çıkınca savaş davulu. */
  useEffect(() => { wantAmbience(true); return () => wantAmbience(false) }, [])
  useEffect(() => { if (game) { const a = takeAwaySummary(); if (a) setAway(a) } }, [!!game]) // eslint-disable-line react-hooks/exhaustive-deps
  const threatCount = (empire?.threats ?? []).length
  const seenThreats = useRef(threatCount)
  useEffect(() => { if (threatCount > seenThreats.current) play('war'); seenThreats.current = threatCount }, [threatCount])
  /*
   * GERİ TUŞU (Android ve tarayıcı): bir sayfa, ada görünümü ya da taşıma
   * kipi açılınca geçmişe bir adım eklenir; geri tuşu uygulamayı kapatmak
   * yerine en üstteki katmanı kapatır. Katman arayüzden kapanırsa eklenen
   * adım da geri alınır. Şehir ekranında geri tuşu uygulamadan çıkar.
   */
  const layered = !!(resourcesOpen || agendaOpen || panel || selected || plot !== null || npc || moving || placement || view === 'island')
  const pushed = useRef(false), skipPop = useRef(false)
  const islandPreview = useRef<(() => boolean) | null>(null)
  const atlasPreview = useRef<(() => boolean) | null>(null)
  const [backRevision, setBackRevision] = useState(0)
  const closeTop = useRef<() => void>(() => {})
  closeTop.current = () => {
    if (resourcesOpen) setResourcesOpen(false)
    else if (agendaOpen) setAgendaOpen(false)
    else if (moving) cancelMove()
    else if (npc || plot !== null || panel) {
      if (panel !== 'map' || !atlasPreview.current?.()) dismissPage()
    }
    else if (selected && buildingDetails) setBuildingDetails(false)
    else if (selected) {
      setSelected(null)
      if (placement) setPlacement({ id: placement.id, plot: null })
    }
    else if (placement) setPlacement(null)
    else if (view === 'island' && !islandPreview.current?.()) closeIsland()
  }
  useEffect(() => {
    if (layered && !pushed.current) { history.pushState({ payitaht: 1 }, ''); pushed.current = true }
    else if (!layered && pushed.current) { pushed.current = false; skipPop.current = true; history.back() }
  }, [layered, resourcesOpen, agendaOpen, panel, selected, buildingDetails, plot, npc, moving, placement, view, backRevision])
  useEffect(() => {
    const onPop = () => {
      if (skipPop.current) { skipPop.current = false; return }
      pushed.current = false
      closeTop.current()
      // A child preview can close without changing any of the shell's layers.
      // Re-arm the same history entry after that commit if a layer remains.
      setBackRevision(n => n + 1)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  function openPanel(value: Panel) { setShowExpansion(false); setBuildingReturn(null); setAtlasRegister(null); setEnvoyTab(null); setResourcesOpen(false); setAgendaOpen(false); setPlacement(null); if (value === 'island' && view === 'city') { setView('island'); return } setNpc(null); setSelected(null); setPlot(null); setMoving(null); if (value === 'map') { if (atlasOrigin) { returnToAtlas(); return } if (panel !== 'map') setAtlasSelection(null) } setPanel(value) }
  function openBuilding(id: BuildingId) { setSupplyExpanded(false); setBuildingReturn(null); setAtlasOrigin(null); setResourcesOpen(false); setAgendaOpen(false); setPlacement(null); setNpc(null); setPanel(null); setPlot(null); setMoving(null); setView('city'); setBuildingDetails(false); setSelected(id) }
  function chooseConstruction(id: BuildingId) {
    if (!game || game.buildings[id] > 0 || game.placement[id] !== null || !takesPlot(id)) { openBuilding(id); return }
    setResourcesOpen(false); setAgendaOpen(false); setPanel(null); setSelected(null); setPlot(null); setNpc(null); setMoving(null); setViewIsland(null); setView('city')
    setPlacement({ id, plot: null })
  }
  function openPlot(index: number) {
    if (game && placement) {
      if (!freePlotsFor(game, placement.id).includes(index)) return
      setPlacement({ id: placement.id, plot: index })
      setBuildingDetails(false)
      setSelected(placement.id)
      return
    }
    setPanel(null); setSelected(null); setMoving(null); setPlot(index)
  }
  function startMove(id: BuildingId) { if (!game) return; setPlacement(null); setPanel(null); setSelected(null); setPlot(null); setMoving(id); setMovePlot(game.placement[id]) }
  function confirmMove() { if (moving !== null && movePlot !== null) act({ type: 'move', id: moving, plot: movePlot }); setMoving(null); setMovePlot(null) }
  function cancelMove() { setMoving(null); setMovePlot(null) }
  function act(action: Command) {
    const error = command(action)
    if (error) { say.no(error); return false }
    /*
     * Isci atamasi SESSIZ yapilir: kaydirma cubugunu her oynatista bildirim
     * cikmasi kullanilamaz hale getirirdi.
     */
    // Isci, yol ve aynalama SESSIZ: her dokunusta bildirim cikmasi kullanilamaz.
    if (action.type === 'workers' || action.type === 'miners' || action.type === 'road' || action.type === 'flip' || action.type === 'face' || action.type === 'priests') return true
    const quick: Partial<Record<Command['type'], string>> = {
      wonder: 'Kereste harikaya ulaştı.', miracle: 'Mucize başladı!', upgrade: 'Tophane ustaları işini bitirdi.',
      future: 'Gelecek araştırması ilerledi.', exchange: 'Kara Pazar\'da takas yapıldı.',
      show: 'Perde açıldı: gösteri başladı!', demolish: 'Yapı yıkıldı.', god: 'Hami tanrı seçildi.', offering: 'Sunu kabul edildi.',
      invoke: 'Tanrının kudreti çağrıldı!', devote: 'Himmet loncaya adandı.', patron: 'Lonca himayesi değişti.', foresters: 'Oduncular ormanda.',
      tavern: 'İkram ayarlandı.', claim: 'Hedef tamamlandı: ödül hazinede.', government: 'Yeni yönetim ilan edildi.', experiment: 'Deney yapıldı.',
    }
    if (quick[action.type]) { say.ok(quick[action.type]!, action.type === 'claim' ? 'coin' : 'ok'); return true }
    if (action.type === 'donate') { say.ok('Bağış madene ulaştı.'); return true }
    if (action.type === 'trade') { say.ok(action.side === 'buy' ? 'Tüccarla anlaşıldı. Mal ambarda.' : 'Mal satıldı.'); return true }
    if (action.type === 'move') { say.ok('Bina yeni yerine taşındı.'); return true }
    say.ok(action.type === 'build' ? 'Ustalar iş başında. İnşaat başladı!' : action.type === 'research' ? game && usesStandardPace(game) ? 'Araştırma tamamlandı.' : 'Yeni bir keşfe doğru. Araştırma başladı!' : action.type === 'recruit' ? 'Talim meydanı açıldı. Eğitim başladı!' : 'Ödül hazinene eklendi.', action.type === 'build' ? 'build' : action.type === 'recruit' ? 'march' : 'ok')
    return true
  }
  function openBuildingPanel(id: BuildingId, target: Exclude<Panel, null>) {
    if (target === 'island' || target === 'forest') {
      setSelected(null); setView('island'); setPanel(target)
    } else openPanel(target)
    setBuildingReturn({ id, panel: target })
  }
  function openMarbleSupply(target: 'island' | 'merchant') {
    const keyboard = !!document.activeElement?.matches('.bp-supply-links button:focus-visible')
    if (target === 'island') setViewIsland(null)
    openBuildingPanel('divan', target)
    setBuildingReturn({ id: 'divan', panel: target, supply: true, keyboard })
    if (keyboard) requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[role="dialog"] .bp-back')?.focus({ preventScroll: true })
    })
  }
  function visitCity(id: string) {
    const mapKeyboard = document.activeElement?.matches('.island-city:focus-visible, .map-inspection button:focus-visible')
    const error = selectCity(id)
    if (error) { say.no(error); return }
    setBuildingReturn(null); setPlacement(null); setPanel(null); setSelected(null); setPlot(null); setMoving(null); setMovePlot(null)
    setAtlasOrigin(null); setAtlasSelection(null); setView('city'); setViewIsland(null)
    if (mapKeyboard) requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-nav="city"]')?.focus({ preventScroll: true })
    })
  }
  function openIslandResource(target: 'island' | 'forest', cityId?: string) {
    if (cityId) {
      const error = selectCity(cityId)
      if (error) { say.no(error); return }
      setViewIsland(empire?.cities.find(c => c.id === cityId)?.islandId ?? null)
    }
    setNpc(null); setSelected(null); setPlot(null); setPanel(target); setView('island')
  }
  function foundIsland(islandId: IslandId, coastalSite?: string) {
    const error = colonize(islandId, coastalSite)
    if (error) { say.no(error); return }
    if (empire && colonyVoyageDuration(empire, islandId) > 0) {
      say.ok('Koloni gemileri yola çıktı. Varış süresini haritada görebilirsin.', 'sail')
      return
    }
    setPanel(null); setSelected(null); setPlot(null); setAtlasOrigin(null); setAtlasSelection(null); setView('city'); setViewIsland(null)
    say.ok('Yeni şehir kuruldu. Şimdi bu şehri geliştirebilirsin.')
  }
  function dispatchCargo(to: string, resource: Cargo, amount: number) {
    const error = sendCargo(to, resource, amount)
    if (error) { say.no(error); return }
    say.ok('Nakliye gemileri yola çıktı.', 'sail')
  }
  async function backupSaveFile() {
    try {
      if (await saveBackupFile(exportSave())) say.ok('Kayıt yedeği kaydedildi.')
    } catch {
      say.no('Kayıt yedeği dışarı aktarılamadı.')
    }
  }
  async function restoreSaveFile(file?: File) {
    if (!file) return
    try {
      const error = importSave(await file.text())
      if (error) { say.no(error); return }
      completionRef.current = null
      say.ok('Kayıt yedeği geri yüklendi.')
      setBuildingReturn(null); setPlacement(null); setPanel(null); setSelected(null); setPlot(null); setMoving(null); setMovePlot(null)
    } catch {
      say.no('Yedek dosyası okunamadı.')
    } finally {
      if (saveImportRef.current) saveImportRef.current.value = ''
    }
  }
  function goExpansion(target: ExpansionTarget) {
    if (target.cityId !== empire?.activeCityId) {
      const error = selectCity(target.cityId)
      if (error) { say.no(error); return }
    }
    setPlacement(null); setMoving(null); setNpc(null); setPlot(null); setViewIsland(null); setView('city')
    if (target.building) {
      openBuilding(target.building)
      setBuildingDetails(!!target.manage)
    } else if (target.panel === 'island') {
      setSelected(null); setView('island'); setPanel('island')
    } else openPanel(target.panel ?? 'objectives')
  }
  function target(objectiveId: string) {
    if (!game) return
    const next = OBJECTIVES.find(objective => objective.id === objectiveId)
    if (!next) return
    const guided = firstSessionStep(game)
    if (guided?.objective.id === next.id && guided.choosePlot && !guided.done && !guided.job
      && guided.building && freePlotsFor(game, guided.building).length > 0) {
      setView('city'); setPanel(null); setSelected(null); setPlot(null); setNpc(null); setMoving(null)
      setPlacement({ id: guided.building, plot: null })
      return
    }
    const go = next.go
    if (go === 'research' || go === 'people' || go === 'army') openPanel(go)
    else if (go === 'island') {
      setPlacement(null); setSelected(null); setPlot(null); setNpc(null); setViewIsland(null); setMoving(null)
      setView('island'); setPanel(next.id === 'first-raid' ? null : 'island')
    } else {
      openBuilding(go)
      if (next.id === 'first-worker') setBuildingDetails(true)
    }
  }
  /** Danışmanların son bakılma zamanı (haber rozetleri için, cihazda hatırlanır). */
  const [seenByCity, setSeenByCity] = useState<Record<string, AdvisorSeen>>(() => {
    const base: AdvisorSeen = { city: 0, army: 0, research: 0, diplo: 0 }
    try {
      const saved = localStorage.getItem('payitaht-advisors-seen-by-city')
      if (saved) return JSON.parse(saved)
      // Eski tek şehirlik okundu bilgisi yalnızca kurucu şehre aittir.
      return { 'city-1': { ...base, ...JSON.parse(localStorage.getItem('payitaht-advisors-seen') ?? '{}') } }
    } catch { return {} }
  })
  const cityId = empire?.activeCityId ?? 'city-1'
  const seen: AdvisorSeen = Object.assign({ city: 0, army: 0, research: 0, diplo: 0 }, seenByCity[cityId] ?? {})
  function openAdvisor(id: AdvisorId) {
    const next = { ...seen, [id]: Date.now() }
    const byCity = { ...seenByCity, [cityId]: next }
    setSeenByCity(byCity)
    try { localStorage.setItem('payitaht-advisors-seen-by-city', JSON.stringify(byCity)) } catch { /* yalnızca bu oturum */ }
    setPlacement(null); setSelected(null); setPlot(null); setNpc(null); setMoving(null)
    setBuildingReturn(null); setEnvoyTab(null)
    setPanel(id === 'city' ? 'advisor-city' : id === 'army' ? 'reports' : id === 'research' ? 'research' : 'diplomacy')
  }
  const news = game ? advisorNews(game, empire, seen) : { city: 0, army: 0, research: 0, diplo: 0 }
  /*
   * QA KANCASI: yalnız localStorage 'payitaht-qa' = '1' iken (tools/layout-qa.cjs)
   * her sayfa ve bina sayfası menüden gezinmeden açılabilsin. Oyuncu görmez.
   */
  useEffect(() => {
    try { if (localStorage.getItem('payitaht-qa') !== '1') return } catch { return }
    const w = window as unknown as { __payitahtQa?: unknown }
    w.__payitahtQa = {
      panel: (p: Exclude<Panel, null>) => { setSelected(null); setNpc(null); setPlot(null); if (p === 'island' || p === 'forest') { setView('island'); setPanel(p) } else { setView('city'); openPanel(p) } },
      building: (id: BuildingId) => { setNpc(null); openBuilding(id); setBuildingDetails(true) },
      plot: (index: number) => { setNpc(null); openPlot(index) },
      buildingPreview: (id: BuildingId) => { setNpc(null); openBuilding(id) },
      advisor: (id: AdvisorId) => openAdvisor(id),
      island: () => { setPanel(null); setSelected(null); setView('island') },
      close: () => { setPanel(null); setSelected(null); setPlot(null); setNpc(null); setView('city') },
    }
  })
  const foundingCity = !empire || empire.activeCityId === empire.cities[0]?.id
  const guided = game && foundingCity ? firstSessionStep(game) : null
  const expansion = empire ? expansionPlan(empire) : []
  const expanding = expansion.some(step => !step.done)
  const claimable = game && foundingCity ? OBJECTIVES.filter(o => !game.claimed.includes(o.id) && objectiveDone(game, o.id)).length : 0
  const activityCount = game ? game.queue.length + game.drills.length + (game.study ? 1 : 0) + ((empire?.missions ?? []).some(m => m.cityId === cityId && !m.stationed) ? 1 : 0) : 0
  const offerCount = game ? (empire?.world?.proposals ?? []).filter(p => p.until > game.updatedAt).length : 0
  const unreadCirculars = (empire?.world?.pact?.circulars ?? []).filter(c => !c.read).length
  // V2 2.10: aynı anda en çok iki sayılı rozet; kalanlar nokta.
  const badges = badgeBudget({ army: news.army, objectives: claimable, diplo: news.diplo, offers: offerCount, alliance: unreadCirculars, city: news.city, research: news.research })
  const navActive: IkaNavKey | null = panel === 'map' ? 'map' : panel === 'objectives' ? 'objectives' : panel === 'alliance' ? 'alliance'
    : view === 'island' ? 'island' : !panel && !(selected && buildingDetails) && plot === null && !npc ? 'city' : null
  const activeAdvisor: AdvisorId | null = panel === 'advisor-city' ? 'city' : panel === 'reports' || panel === 'army' ? 'army'
    : panel === 'research' ? 'research' : panel === 'diplomacy' ? 'diplo' : null
  const titles: Record<Exclude<Panel, null>, string> = { build: 'Şehrini büyüt', research: 'Âlim · Araştırma', journal: 'Şehir günlüğü', settings: 'Ayarlar', economy: 'Hazine ve üretim', objectives: 'Görev defteri', people: 'Şehrin halkı', cities: 'Şehirlerin', army: 'Ordu ve donanma', diplomacy: 'Elçi', alliance: 'İttifak', island: mercanResources ? 'Kahve terası' : 'Ada madeni', forest: 'Ada ormanı', reports: 'Serasker', 'advisor-city': 'Vezir', profile: 'Hükümdarın Sarayı', changelog: 'Sürüm notları', map: 'Dünya haritası', overview: 'İmparatorluk özeti', merchant: 'Çarşı · Mermer' }
  return <BannerContext.Provider value={bannerLook(empire)}><main style={Object.fromEntries(['wood', 'paper', 'back', 'close', 'nav-city', 'nav-island', 'nav-map', 'nav-alliance', 'nav-quests', 'page-frame', 'header-frame', 'gold-button-frame', 'tab-frame'].map(name => [`--royal-${name}`, `url("${asset(`/images/game/ui/approved-court/${name}.webp`)}")`]).concat(['header', 'summary', 'edit', 'tabs', 'title', 'ledger', 'honours', 'footer'].map(name => [`--profile-${name}`, `url("${asset(`/images/game/ui/profile-v2/${name}.webp`)}")`]))) as CSSProperties} className={cn('game-shell', !panel && plot === null && !npc && view === 'city' && !(selected && buildingDetails) && 'game-world', selected && !buildingDetails && 'has-building-preview', view === 'island' && 'game-island', ((!!selected && buildingDetails) || !!panel || plot !== null || !!npc) && 'has-page')}>
    {/*
      * ÜST ŞERİT (ika-hud.tsx): şehir seçici, dört danışman ve kaynaklar.
      */}
    {game && <IkaTopBar resourcesOpen={resourcesOpen} onResourcesOpen={setResourcesOpen} game={game} empire={empire} news={news} modes={{ army: badges.army, diplo: badges.diplo, city: badges.city, research: badges.research }} activeAdvisor={activeAdvisor} onProfile={() => openPanel('profile')} onCity={() => openPanel('cities')} onSelectCity={visitCity} onEconomy={() => openPanel('economy')} onAdvisor={openAdvisor} />}
{game ? <>{empire && <ThreatBanner empire={empire} now={game.updatedAt} onOpen={() => openPanel('army')} />}<div className="game-body"><div className="city-column"><CityScene fleet={cityLifeFleet(empire)} key={empire?.activeCityId} raid={(empire?.threats ?? []).some(t => t.cityId === empire?.activeCityId && (t.intent || t.arriveAt - game.updatedAt <= THREAT_WARNING_MS))} paused={view === 'island' || (!!selected && buildingDetails) || (!!panel && !moving)} siege={citySiegeAppearance(empire)} banner={bannerLook(empire)} shortcuts={(!guided || activityCount > 0) && <CityAgenda open={agendaOpen} onOpenChange={setAgendaOpen} count={offerCount + claimable + activityCount + (empire?.reports ?? []).filter(r => r.cityId === cityId && r.time > seen.army).length}><CityActivity game={game} empire={empire} onBuilding={openBuilding} onArmy={() => openPanel('army')} onResearch={() => openPanel('research')} />{!guided && <CityShortcuts now={game.updatedAt} offers={offerCount} reports={(empire?.reports ?? []).filter(r => r.cityId === cityId && r.time > seen.army).length} daily={claimable + (empire?.daily && empire.daily.loginDay !== empire.daily.day ? 1 : 0)} onObjectives={() => openPanel('objectives')} onOffers={() => openAdvisor('diplo')} onReports={() => openAdvisor('army')} />}</CityAgenda>} game={game} placing={plot !== null || moving !== null} buildTarget={placement?.id ?? null} chosenPlot={placement?.plot ?? null} onBuilding={openBuilding} onPlot={openPlot} onRoad={cell => act({ type: 'road', cell })} moving={moving} movePlot={movePlot} onMine={() => { setSelected(null); setPlot(null); setPanel('island') }} onMovePlot={setMovePlot} />{view === 'island' && empire && <IslandView backRef={islandPreview} onColony={inspectIslandColony} onColonize={foundIsland} empire={empire} islandId={viewIsland ?? activeCity(empire).islandId} onIsland={setViewIsland} now={game.updatedAt} onSelectCity={visitCity} onCity={closeIsland} returningToAtlas={!!atlasOrigin} previewCoastalSite={atlasOrigin && atlasSelection?.id === viewIsland ? atlasSelection?.coastalSite : undefined} onMine={id => openIslandResource('island', id)} onForest={id => openIslandResource('forest', id)} onNpc={openRival} onReports={() => openAdvisor('army')} />}</div></div>
      {/* TAŞIMA ONAY ŞERİDİ — referanstaki yeşil ✓/✗. */}
      {moving && <div className="move-confirm">
        <span className="move-confirm-title">{BUILDINGS[moving].name} taşınıyor</span>
        <span className="move-confirm-hint">Binayı sürükle ya da boş arsaya dokun</span>
        <div className="move-confirm-actions">
          <button className="move-cancel" onClick={cancelMove} aria-label={t.action.cancel}><X /></button>
          <button className="move-ok" onClick={confirmMove} aria-label={t.action.confirm}><Check /></button>
        </div>
      </div>}
      {/*
        * YAN AKSIYON DUGMELERI — referanstaki gibi sagda yuzen buyuk yuvarlak
        * dugmeler: ust'te tehdit/ordu, altta insa cekici.
        */}
      {/* ALT LOG ŞERİDİ — referanstaki sohbet gibi, en son şehir günlüğü satırı. */}
      {away && <AwaySummaryCard summary={away} onClose={() => setAway(null)} onReports={() => { setAway(null); openPanel('reports') }} />}
      {view === 'city' && !panel && !selected && !moving && plot === null && !(empire?.threats ?? []).some(t => t.cityId === empire?.activeCityId) && !(empire?.sieges ?? []).length && (placement ? <aside className="quest-chip is-guided construction-placement" aria-label="İnşa için arsa seçimi">
        <div className="quest-chip-main"><span className="quest-chip-text"><strong>{BUILDINGS[placement.id].name} için arsa seç</strong><small>{freePlotsFor(game, placement.id).length} uygun arsa · Şehirde işaretli bir arsaya dokun.</small></span></div>
        <button type="button" className="quest-chip-go" onClick={() => setPlacement(null)}>{t.action.cancel}</button>
      </aside> : expanding
        ? <ExpansionChip steps={expansion} onOpen={() => { openPanel('objectives'); setShowExpansion(true) }} onGo={goExpansion} />
        : foundingCity && <QuestChip game={game} placement={null} onCancelPlacement={() => setPlacement(null)}
          onOpen={() => openPanel('objectives')} onGo={target} onClaim={id => act({ type: 'claim', id })}
          onExplore={() => { setAtlasOrigin(null); setViewIsland(null); setAgendaOpen(false); setResourcesOpen(false); setView('island') }} />)}
      {guided && !away && !moving && (!placement || placement.id === guided.building) && <GuideSpot step={guided} choosingPlot={!!placement && !selected} />}</> : <div className="game-loading"><img src={cityBuildingImage('divan', 8)} alt="" width={150} height={150} /><h1>Şehrin uyanıyor…</h1><p>Sahilhisar kapılarını açıyor.</p></div>}
    {game && selected && !buildingDetails && <BuildingPreview key={`${cityId}-${selected}`} game={game} id={selected}
      plot={placement?.plot ?? undefined} onClose={() => {
        setSelected(null)
        if (placement) setPlacement({ id: placement.id, plot: null })
      }} onDetails={() => setBuildingDetails(true)}
      onBuild={() => {
        const at = placement?.plot ?? undefined
        if (act({ type: 'build', id: selected, plot: at }) && (placement || guided?.building === selected)) {
          setPlacement(null); setSelected(null)
        }
      }} />}
    <IkaNav active={navActive} badges={{ objectives: claimable, alliance: unreadCirculars }} modes={{ objectives: badges.objectives, alliance: badges.alliance }} onSelect={key => {
      setBuildingReturn(null); setResourcesOpen(false); setAgendaOpen(false)
      setPlacement(null); setSelected(null); setPlot(null); setNpc(null)
      if (key === 'city') { setAtlasOrigin(null); setAtlasSelection(null); setPanel(null); setMoving(null); setView('city'); setViewIsland(null) }
      else if (key === 'island') { setPanel(null); setView('island') }
      else if (key === 'alliance') openPanel('alliance')
      else openPanel(key === 'map' ? 'map' : 'objectives')
    }} />
    {game && selected && buildingDetails && <BuildingPage toolbar={<PageStocks game={game} onOpen={() => openBuildingPanel(selected, 'economy')} />} game={game} empire={empire} id={selected} onClose={() => setBuildingDetails(false)}
      onBuild={() => act({ type: 'build', id: selected })} onFlip={() => act({ type: 'flip', id: selected })} onMove={() => startMove(selected)}
      onCommand={act} run={runOp} onRecruit={(id, count) => act({ type: 'recruit', id, count })} onBuildingNav={openBuilding} onSupply={selected === 'divan' ? openMarbleSupply : undefined} supplyExpanded={supplyExpanded}
      onNav={p => openBuildingPanel(selected, p)}>{selected === 'divan' && empire && <CityAdmin empire={empire} game={game} now={game.updatedAt} onCommand={act} run={runOp} />}{selected === 'kahvehane' && <TavernPanel game={game} onCommand={act} />}{selected === 'medrese' && <ExperimentPanel game={game} onCommand={act} />}{(selected === 'siginak' || selected === 'elcilik') && empire && <ForeignSpies register={selected === 'siginak' || selected === 'elcilik'} empire={empire} game={game} now={game.updatedAt} run={runOp} />}{selected === 'ticaret_merkezi' && empire && <TradeCenter register empire={empire} now={game.updatedAt} run={runOp} onRival={openRival} />}{selected === 'karagoz' && <TheatrePanel game={game} now={game.updatedAt} onCommand={act} />}{selected === 'tekke' && <GuildPanel game={game} now={game.updatedAt} onCommand={act} />}{selected === 'mabet' && <GodsPanel game={game} now={game.updatedAt} onCommand={act} />}{selected === 'cami' && <TemplePanel game={game} now={game.updatedAt} onCommand={act} />}{selected === 'tophane' && <UpgradePanel game={game} onCommand={act} />}{selected === 'kara_pazar' && <ExchangePanel game={game} onCommand={act} />}{selected === 'korsan_kalesi' && empire && <PiracyPanel empire={empire} now={game.updatedAt} onPiracy={(id, units) => { const e = piracy(id, units); if (e) say.no(e); else say.ok('Filo denize açıldı.', 'sail') }} />}</BuildingPage>}
    {(panel || plot !== null || npc) && <IkaPage toolbar={!npc && panel !== 'economy' && panel !== 'merchant' && panel !== 'people' && panel !== 'cities' && panel !== 'army' && panel !== 'reports' && panel !== 'map' && panel !== 'overview' && plot === null && panel !== 'build' && panel !== 'forest' && panel !== 'island' && panel !== 'profile' && panel !== 'settings' && panel !== 'changelog' && panel !== 'journal' && panel !== 'objectives' && panel !== 'advisor-city' && panel !== 'diplomacy' && panel !== 'alliance' && panel !== 'research' && game && <PageStocks game={game} onOpen={() => openPanel('economy')} />} sheet={false} onClose={dismissPage}
      title={npc ? targetName(npc) : plot !== null ? (PLOTS[plot]?.islet ? 'Korsan adası' : PLOTS[plot]?.zone === 'liman' ? 'Deniz arsası' : 'Boş arsa') : panel ? titles[panel] : 'Şehrin'}
      subtitle={npc ? (npc.startsWith('r-') ? 'Yapay rakip hükümdar' : 'Bağımsız yerleşim') : plot !== null ? 'Bu arsaya hangi yapıyı kuracaksın?' : panel === 'build' ? 'Her yapı, yeni bir başlangıç.' : panel === 'research' ? 'İlim, şehrinin en değerli hazinesidir.' : panel === 'people' ? 'Emeği nereye ayıracağına sen karar ver.' : panel === 'army' ? 'Asker halktan çıkar. Bedelini bilerek öde.' : panel === 'cities' ? 'Hükmünün altındaki her şehir.' : panel === 'map' ? 'Adalar, rakipler ve deniz yolları' : panel === 'overview' ? 'Şehirlerin kaynak, yapı ve ordu defterleri' : panel === 'diplomacy' ? 'Yapay rakipler: sıralama, anlaşmalar, pazar, mektuplar' : panel === 'island' ? (mercanResources ? 'Kahve yetiştiriciliği, ada harikası ve tüccar' : 'Lüks mal yatağı, ada harikası ve tüccar') : panel === 'forest' ? 'Oduncular, kereste ve ormanın büyümesi' : panel === 'alliance' ? (empire?.world?.pact ? `${empire.world.pact.name} [${empire.world.pact.tag}]` : 'Birlikten kuvvet doğar') : currentCityName}
      hero={npc || panel === 'army' || panel === 'map' || panel === 'overview' || panel === 'reports' || panel === 'forest' || panel === 'island' || panel === 'research' || panel === 'merchant' || panel === 'build' || plot !== null ? undefined : panelHero()} className={panel === 'army' ? 'bp-muster bp-atlas bp-campaign bp-royal' : npc || panel === 'reports' ? 'bp-campaign bp-royal' : panel === 'forest' || panel === 'island' ? 'bp-island-register bp-royal' : plot !== null || panel === 'build' ? 'bp-construction bp-royal' : !npc && plot === null ? panel === 'people' || panel === 'cities' ? 'bp-population bp-royal' : panel === 'map' ? 'bp-mapview bp-atlas bp-royal' : panel === 'overview' ? 'bp-atlas bp-royal' : panel === 'objectives' ? 'bp-objectives bp-royal' : panel === 'changelog' ? 'bp-annals bp-royal bp-archive' : panel === 'journal' ? 'bp-annals bp-journal bp-royal' : panel === 'profile' ? 'bp-court bp-royal bp-profile' : panel === 'settings' ? 'bp-court bp-royal bp-settings' : panel === 'alliance' ? 'bp-diplomatic bp-royal bp-alliance' : panel === 'advisor-city' ? 'bp-vizier bp-royal' : panel === 'diplomacy' ? 'bp-diplomatic bp-royal' : panel === 'economy' || panel === 'merchant' ? 'bp-treasury bp-royal' : panel === 'research' ? 'bp-research bp-royal' : undefined : undefined}>{game && <>
      {plot !== null && <PlotPicker game={game} plot={plot} onBuild={(id, at) => { if (act({ type: 'build', id, plot: at })) setPlot(null) }} />}
      {panel === 'people' && <PeoplePage game={game} cityName={empire ? activeCity(empire).name : 'Şehir'} onAssign={(id, value) => act({ type: 'workers', id, value })} onBuilding={openBuilding} onForest={() => { setViewIsland(null); setView('island'); setPanel('forest') }} onIsland={() => { setViewIsland(null); setView('island'); setPanel('island') }} />}
      {panel === 'cities' && empire && <SettlementsPage initialTab={atlasRegister === 'cargo' ? 'cargo' : 'cities'} run={runOp} game={game} empire={empire} onBuilding={openBuilding} onSelectCity={visitCity} onCargo={dispatchCargo} onMap={() => openPanel('map')} />}
      {panel === 'map' && empire && <WorldMap backRef={atlasPreview} empire={empire} now={game.updatedAt} initial={atlasSelection}
        onOpenActivity={(kind, cityId) => { if (cityId) visitCity(cityId); openPanel(kind === 'cargo' ? 'cities' : 'army'); setAtlasRegister(kind) }} onSelectCity={visitCity} onColonize={foundIsland} onViewIsland={(id, camera, coastalSite) => { setAtlasSelection({ id, camera, coastalSite }); const keyboard = document.activeElement?.matches('[data-map-open-island]:focus-visible'); setAtlasOrigin({ view, island: viewIsland, keyboard }); setViewIsland(id); setPanel(null); setView('island'); if (keyboard) focusMapControl('.island-view [data-map-preview-back]') }} />}
      {panel === 'army' && empire && <ArmyRegister initialTab={atlasRegister === 'army' ? 'missions' : 'land'} game={game} empire={empire} run={runOp} onRecruit={(id, count) => act({ type: 'recruit', id, count })} onBuild={openBuilding} onIsland={() => { setViewIsland(null); setView('island'); setPanel(null) }} />}
      {panel === 'diplomacy' && empire && <WorldPanel empire={empire} now={game.updatedAt} run={runOp} onRival={openRival} initial={envoyTab ?? ((empire.world?.proposals ?? []).some(p => p.until > game.updatedAt) ? 'offers' : (empire.world?.messages ?? []).some(m => !m.read) ? 'mail' : 'diplo')} />}
      {panel === 'island' && empire && <IslandPanel game={game} onWorkshop={openBuilding} coffee={!!mercanResources} islandName={islandOf(activeCity(empire)).name} onMiners={value => act({ type: 'miners', value })} onDonate={amount => act({ type: 'donate', amount })} onTrade={(id, side, amount) => act({ type: 'trade', id, side, amount })}><TemplePanel game={game} now={game.updatedAt} onCommand={act} /></IslandPanel>}
      {panel === 'forest' && <ForestPanel game={game} onCommand={act} />}
      {panel === 'alliance' && empire && <AlliancePanel empire={empire} now={game.updatedAt} run={runOp} onRival={openRival} onEmbassy={() => openBuilding('elcilik')} />}
      {npc && empire && <NpcPanel key={npc} initialTab={envoyTab && npc.startsWith('r-') ? 'relations' : 'raid'} empire={empire} npcId={npc} now={game.updatedAt} onSpy={count => { const e = spy(npc, count); if (e) say.no(e); else say.ok('Casuslar yola çıktı.', 'sail') }} onRaid={units => { const e = raid(npc, units); if (e) say.no(e); else { say.ok('Ordu sefere çıktı.', 'sail'); setNpc(null) } }} onOccupy={units => runOp((e, t) => dispatchRaid(e, npc, units, t, 'occupy'), 'Ordu işgale çıktı.')} onBlockade={units => runOp((e, t) => dispatchBlockade(e, npc, units, t), 'Filo ablukaya çıktı.')} run={runOp} />}
      {panel === 'reports' && empire && <ArmyAdvisor empire={empire} game={game} run={runOp} onArmy={() => openPanel('army')} />}
      {panel === 'advisor-city' && empire && <CityAdvisor empire={empire} game={game} onCity={visitCity} onBuilding={openBuilding} onCities={() => openPanel('cities')} onBuildList={() => openPanel('build')} onOverview={() => openPanel('overview')} onJournal={() => openPanel('journal')} onDevelopment={target => {
        if (target === 'economy' || target === 'reports' || target === 'research') openPanel(target)
        else openBuilding(target)
      }} />}
      {panel === 'overview' && empire && <EmpireOverview empire={empire} onCity={visitCity} />}
      {panel === 'build' && <BuildingList game={game} onSelect={chooseConstruction} onResearch={() => openPanel('research')} />}
      {panel === 'research' && <><ResearchPanel game={game} onResearch={id => act({ type: 'research', id })} /><details className="academy-advice"><summary>Âlimin önerisi</summary><div className="academy-counsel"><PersonArt kind="alim" size={64} /><p>{researchAdvice(game)}</p></div></details><details className="academy-advice"><summary>Gelecek araştırmaları</summary><FuturePanel game={game} onCommand={act} /></details></>}
      {panel === 'journal' && <JournalPage game={game} cityName={currentCityName} />}
      {panel === 'profile' && empire && <SovereignPage empire={empire} now={game.updatedAt} run={runOp} onCity={visitCity} onSettings={() => openPanel('settings')} onChangelog={() => openPanel('changelog')} />}
      {panel === 'changelog' && <ChangelogPage />}
      {panel === 'merchant' && <MarbleMerchant game={game} onCommand={act} />}
      {panel === 'economy' && <TreasuryPage game={game} cityName={currentCityName} onBuilding={id => { setView('city'); setViewIsland(null); openBuilding(id) }} onPeople={() => { setView('city'); openPanel('people') }} onForest={() => { setViewIsland(null); setView('island'); setPanel('forest') }} onIsland={() => { setViewIsland(null); setView('island'); setPanel('island') }} />}
      {panel === 'objectives' && <ObjectivesPage game={game} empire={empire} showExpansion={showExpansion} foundingCity={foundingCity} cityName={currentCityName}
        onExpansion={goExpansion} onClaim={id => act({ type: 'claim', id })} onGo={target} onFoundingCity={() => visitCity(empire!.cities[0].id)} run={runOp} />}
      {panel === 'settings' && <SettingsPanel empire={empire} run={runOp} warning={warning} native={native}
        pwa={{ installed, installAvailable, install, offlineState, prepareOffline, canPrepareOffline }} notify={notify}
        onBackup={() => void backupSaveFile()} onRestore={file => void restoreSaveFile(file)}
        onReset={() => { reset(); say.ok('Yeni şehrin kuruldu.') }} onTitle={onTitle} onChangelog={() => openPanel('changelog')} />}
    </>}</IkaPage>}
    {warning && <button className="save-warning" onClick={() => openPanel('settings')}>Kayıt uyarısı · Ayrıntıları gör</button>}<Toaster theme="light" position="top-center" visibleToasts={2} duration={2600} gap={6}
      offset={{ top: 'calc(var(--sa-top) + 8px)' }} mobileOffset={{ top: 'calc(var(--sa-top) + 8px)', left: '12px', right: '12px' }} />
  </main></BannerContext.Provider>
}
