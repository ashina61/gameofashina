'use client'
import { KahveArt, KeresteArt, KumSaatiArt, NufusArt } from './resource-art'

/**
 * ADA GÖRÜNÜMÜ — Ikariam'daki ada ekranının karşılığı.
 *
 * Boyalı ada haritasının (tools/art/islands.py) üstünde oyuncunun şehri,
 * adanın lüks madeni ve üç bağımsız yerleşim durur. Yerleşimlere casus ve
 * ordu gönderilir; yoldaki görevler hedefin üstünde geri sayımla görünür.
 * Şehir sahnesi arkada açık kalır: ada görünümü onun üstüne biner.
 */
import { rivalWarLine } from './ai-panels'
import { RivalPortrait } from './deep-art'
import { Hint } from './hint'
import { CourtTabs } from './court-kit'
import { useImperativeHandle, useMemo, useState, type Ref } from 'react'
import { ArrowLeft, ScrollText, Eye, Crown, Swords, ShieldCheck, LockKeyhole, Minus, Plus, Ship, Anchor, Skull, Flag, Bookmark, BookmarkCheck, Trash2 } from './ui-art'
import { GameButton } from './game-button'
import layout from '@/lib/game/island-layout.json'
import { coastalSettlement, islandLandmark, islandReservedSites } from '@/lib/game/island-geography'
import { asset } from '@/lib/asset'
import { islandDepositName } from '@/lib/game/island-point-art'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { LUXURY_NAMES, MIRACLES, UNITS, type UnitId } from '@/lib/game/engine'
import { activeCity, ISLANDS, type Empire, type IslandId } from '@/lib/game/empire'
import {
  NPC_KINDS, NPC_SETTLEMENTS, RAID_UNITS, npcById, seaTravelMs, TROOPS_PER_SHIP, WARSHIPS, availableUnits, npcState, spyChance,
  strikeForce, targetTravelMs, transportsNeeded, recallMission, spyMission, spyTaskChance, SPY_TYPES, SPY_TYPE_IDS, type Mission,
} from '@/lib/game/expeditions'
import { UnitPicker } from './ikariam-panels'
import { RivalDiplomacy, RivalSupport, RivalWar, type Run } from './world-panels'
import { FACTIONS, RIVALS, STYLE_NAMES, rivalById, rivalLevel , isAlly } from '@/lib/game/rivals'
import { clearReports, deleteReport, keepReport, targetInfo, type Report } from '@/lib/game/expeditions'
import { BattleSummary, BattleView } from './battle-view'
import { IslandSheet } from './world-map'
import { IslandResourceSheet } from './island-resource-sheet'
import { MapLayerControl, mapDiplomacy, type MapLayer } from './map-layers'
import { MapViewport } from './map-viewport'
import { RETREAT_MORALE, fieldSize } from '@/lib/game/battle'
import { raidForecast } from '@/lib/game/raid-forecast'
import { t } from '@/lib/i18n/tr'

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function IslandView({ backRef, empire, islandId, now, onCity, returningToAtlas = false, previewCoastalSite, onSelectCity, onIsland, onMine, onForest, onNpc, onReports, onColonize, onColony }: {
  backRef: Ref<() => boolean>; empire: Empire; islandId: IslandId; now: number
  onCity: () => void; returningToAtlas?: boolean; previewCoastalSite?: string; onSelectCity: (id: string) => void; onIsland: (id: IslandId) => void; onMine: (cityId?: string) => void; onForest: (cityId?: string) => void; onNpc: (id: string) => void; onReports: () => void; onColony: (id: IslandId, coastalSite?: string) => void; onColonize: (id: IslandId, coastalSite?: string) => void
}) {
  const [layer, setLayer] = useState<MapLayer>('base')
  const [inspection, setInspection] = useState<string | null>(null)
  const [resource, setResource] = useState<'mine' | 'forest' | null>(null)
  useImperativeHandle(backRef, () => () => {
    if (resource) { setResource(null); return true }
    if (inspection) { setInspection(null); return true }
    return false
  }, [resource, inspection])
  const active = activeCity(empire)
  const island = ISLANDS.find(i => i.id === islandId)!
  const paintedLandmarks = island.id === 'mercan'
  const mapHeight = paintedLandmarks ? 1125 : layout.size[1]
  const home = island.id === active.islandId
  const depositName = islandDepositName(island.id, LUXURY_NAMES[island.luxury])
  // Bu adadaki kendi şehrin (varsa); yoksa ada yalnızca hedeflerle görünür.
  const city = empire.cities.find(c => c.islandId === island.id)
  const rivals = RIVALS.filter(r => r.islandId === island.id)
  const seaMinutes = Math.max(1, Math.round(seaTravelMs(active.islandId, island.id, active.game) / 60_000))
  const coast = coastalSettlement(island.id, city?.coastalSite)
  const reserved = islandReservedSites(island.id)
  const npcs = NPC_SETTLEMENTS.filter(n => n.islandId === island.id)
  const missions = (empire.missions ?? []).filter(m => m.cityId === active.id)
  const unread = (empire.reports ?? []).filter(r => r.cityId === active.id).length
  const locate = ([x, y]: readonly number[]) => ({ left: `${x * 100}%`, top: `${y * 100}%` })
  const place = (key: keyof typeof layout.spots) => locate(islandLandmark(island.id, key))
  const STATION: Record<string, string> = { occupy: 'işgal', blockade: 'abluka', spy: 'casus', support: 'destek' }
  const missionTag = (m: Mission) => m.battle
    ? <span className="island-mission island-fight"><Swords aria-hidden="true" />tur {m.battle.state.round}</span>
    : m.stationed ? <span className="island-mission island-station">{m.kind === 'spy' ? <Eye aria-hidden="true" /> : <Anchor aria-hidden="true" />}{STATION[m.kind] ?? ''}</span>
    : m.resolved ? <span className="island-mission island-return"><ArrowLeft aria-hidden="true" />{clock(m.returnAt - now)}</span>
    : <span className="island-mission">{m.kind === 'spy' ? <Eye aria-hidden="true" /> : m.kind === 'support' ? <ShieldCheck aria-hidden="true" /> : m.units.nakliye ? <Ship aria-hidden="true" /> : <Swords aria-hidden="true" />}{clock(m.arriveAt - now)}</span>
  return <section className="island-view" data-island={island.id} aria-label={`${island.name} ada görünümü`}>
    <div className="island-toolbar">
      <GameButton size="sm" variant="outline" data-map-preview-back data-guide={returningToAtlas ? undefined : 'to-city'} onClick={onCity}><ArrowLeft aria-hidden="true" data-icon="inline-start" /><span className="sr-only">{returningToAtlas ? 'Dünya haritasına dön' : 'Şehre dön'}</span></GameButton>
      <label className="island-title"><select className="island-select" value={island.id} aria-label="Ada seç" onChange={e => { setInspection(null); setResource(null); onIsland(e.target.value as IslandId) }}>
        {ISLANDS.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <small className="island-key-facts">
          <strong>{paintedLandmarks ? depositName : `${LUXURY_NAMES[island.luxury]} yatağı`}</strong>
          <span>{home ? 'Buradasın' : '~' + seaMinutes + ' dk deniz yolu'}</span>
        </small></label>
      <GameButton size="sm" variant="outline" aria-haspopup="dialog" onClick={onReports}><ScrollText aria-hidden="true" data-icon="inline-start" /><span className="sr-only">Raporlar{unread > 0 ? ` · ${unread}` : ''}</span></GameButton>
    </div>
    <MapLayerControl value={layer} onChange={setLayer} />
    <MapViewport key={island.id} width={layout.size[0]} height={mapHeight} fitContain openingScale={paintedLandmarks ? 1.08 : 1} className="island-map-viewport">
    <div className="island-map">
      <img className="island-bg" src={asset(`/images/game/islands/${island.id}.webp`)} alt="" width={layout.size[0]} height={mapHeight} />
      {city && <button className="island-spot island-city" data-coastal-site={coast?.id} style={coast ? locate(coast.at) : place('city')} onClick={() => onSelectCity(city.id)} aria-label={`${city.name} şehri`}>
        <img src={cityBuildingImage('divan', city.game.buildings.divan)} alt="" />
        <span className="island-label"><Crown aria-hidden="true" /><strong>{city.name}</strong><small>{layer !== 'base' ? 'Senin şehrin' : home ? `Divanhane ${city.game.buildings.divan}` : 'Senin şehrin · Dokun ve aç'}</small></span>
      </button>}
      <button className="island-spot island-mine" data-painted-landmark={paintedLandmarks ? "mine" : undefined} style={place('mine')} aria-haspopup="dialog" aria-pressed={resource === 'mine'} onClick={() => { setInspection(null); if(home)onMine(); else setResource('mine') }} aria-label={depositName}>
        {!paintedLandmarks && <img src={asset(`/images/game/buildings/mine-${island.luxury}.webp`)} alt="" />}
        <span className="island-label">{paintedLandmarks ? <KahveArt className="island-workplace-icon" /> : city ? <span className="island-kind-mark" aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />}<strong>{depositName}</strong><small>{city ? `Seviye ${city.game.mine.level} · ${city.game.mine.miners} işçi` : 'Koloni kurulursa işlenir'}</small></span>
      </button>
      {npcs.map(npc => {
        const state = npcState(empire, npc.id)
        const active = missions.filter(m => m.npcId === npc.id)
        return <button key={npc.id} className="island-spot island-npc" aria-haspopup="dialog" data-painted-landmark={paintedLandmarks ? npc.kind : undefined} data-guide={`npc-${npc.kind}`} style={place(npc.kind)} onClick={() => { setResource(null); setInspection(null); onNpc(npc.id) }}
          aria-label={`${npc.name}, ${NPC_KINDS[npc.kind].name}, seviye ${state.level}`}>
          {!paintedLandmarks && <img src={asset(`/images/game/buildings/npc-${npc.kind}.webp`)} alt="" />}
          <span className="island-label"><strong>{npc.name}</strong><small>{layer !== 'base' ? 'Bağımsız yerleşim' : `${NPC_KINDS[npc.kind].name} · Sv. ${state.level}`}</small></span>
          {active.map(m => <span key={m.id}>{missionTag(m)}</span>)}
        </button>
      })}
      {<button className="island-spot island-forest" data-painted-landmark={paintedLandmarks ? "forest" : undefined} style={place('forest')} aria-haspopup="dialog" aria-pressed={resource === 'forest'} onClick={() => { setInspection(null); if(home)onForest(); else setResource('forest') }} aria-label={city ? `Ada ormanı, seviye ${city.game.forest.level}` : 'Ada ormanı; koloni kurulursa işlenir'}>
        {!paintedLandmarks && <img src={asset('/images/game/buildings/forest-hero.webp')} alt="" width={600} height={440} />}
        <span className="island-label">{paintedLandmarks ? <KeresteArt className="island-workplace-icon" /> : city ? <span className="island-kind-mark" aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />}<strong>Ada ormanı</strong><small>{city ? 'Sv. ' + city.game.forest.level + ' · ' + city.game.forest.workers + ' oduncu' : 'Koloni kurulursa işlenir'}</small></span>
      </button>}
      {reserved.map((site, i) => city && coast?.id === site.id ? null : <button type="button" aria-haspopup="dialog"
        aria-pressed={city ? inspection === (site.name ?? `Yerleşim bölgesi ${i + 1}`) : undefined} onClick={() => {
        setResource(null)
        if (city) setInspection(site.name ?? `Yerleşim bölgesi ${i + 1}`)
        else onColony(island.id, site.name ? site.id : undefined)
      }} key={site.id} data-coastal-site={paintedLandmarks ? site.id : undefined} aria-current={paintedLandmarks && previewCoastalSite === site.id ? 'location' : undefined} className={city ? 'island-reserved' : 'island-reserved island-settle'} style={locate(site.at)}
        aria-label={city ? site.name ?? `Yerleşim bölgesi ${i + 1}` : `Boş alan ${i + 1}: ${site.name ?? 'Koloni şartlarını gör'}`}>
        <Flag aria-hidden="true" /><span>{site.name ?? `Yerleşim ${i + 1}`}</span>
      </button>)}
      {rivals.map((r, i) => {
        const level = rivalLevel(empire, r, now)
        const rel = empire.world?.rivals[r.id]?.relation ?? 0
        const tags = missions.filter(m => m.npcId === r.id)
        const diplomacy = mapDiplomacy(empire, r.id)
        return <button key={r.id} className="island-spot island-rival" aria-haspopup="dialog" style={place(i === 0 ? 'rakip1' : 'rakip2')} onClick={() => { setResource(null); setInspection(null); onNpc(r.id) }}
          aria-label={`${r.city}, ${r.ruler}, yapay rakip, seviye ${level}`} aria-description={layer === 'diplomacy' ? diplomacy.detail : undefined}>
          <img src={cityBuildingImage('divan', Math.min(30, level * 2))} alt="" />
          <span className={`island-label rival-label ${rel >= 0 ? 'rival-friend' : 'rival-foe'}`}><span className="island-kind-mark" aria-hidden="true" /><strong>{r.city}</strong><small data-relation={layer === 'diplomacy' ? diplomacy.tone : undefined}>{layer === 'diplomacy' ? diplomacy.summary : layer === 'ownership' ? 'Yapay rakip' : `${r.ruler} · YZ · Sv. ${level}`}</small></span>
          {tags.map(m => <span key={m.id}>{missionTag(m)}</span>)}
        </button>
      })}
    </div>
    </MapViewport>
    {resource && <IslandResourceSheet empire={empire} islandId={island.id} resource={resource} onClose={() => setResource(null)} onManage={resource === 'mine' ? onMine : onForest} onColony={onColony} />}
    {inspection && <IslandSheet empire={empire} now={now} id={island.id} context={inspection} onClose={() => setInspection(null)} onSelectCity={onSelectCity} onColonize={onColonize} />}
    <div className="island-map-note">
      <p>Harika: {MIRACLES[island.wonder].wonder} · {rivals.length} yapay rakip · {reserved.length - (city && coast ? 1 : 0)} boş alan</p>
      {city ? <p>{home ? 'Yapıya dokun: üretim, sefer veya yerleşim.' : 'Üretim için bu şehre geç.'}</p> : <GameButton size="sm" variant="outline" onClick={() => onColony(island.id)}>Koloni şartlarını gör</GameButton>}
    </div>
  </section>
}

/** Bağımsız yerleşimin ya da yapay rakip şehrinin paneli: bilgi, casus, sefer (ve rakipte diplomasi, işgal, abluka). */
type TargetTab = 'raid' | 'spy' | 'relations'
export function NpcPanel({ empire, npcId, now, initialTab = 'raid', onSpy, onRaid, onOccupy, onBlockade, run }: {
  empire: Empire; npcId: string; now: number; initialTab?: TargetTab
  onSpy: (count: number) => void
  onRaid: (units: Partial<Record<UnitId, number>>) => void
  onOccupy: (units: Partial<Record<UnitId, number>>) => void
  onBlockade: (units: Partial<Record<UnitId, number>>) => void
  run: Run
}) {
  const npc = targetInfo(empire, npcId, now)!
  const rival = rivalById(npcId)
  const city = activeCity(empire)
  const g = city.game
  const state = { level: npc.level }
  const free = availableUnits(empire, city.id)
  const [tab, setTab] = useState<TargetTab>(initialTab)
  const [spies, setSpies] = useState(1)
  const [pick, setPick] = useState<Partial<Record<UnitId, number>>>({})
  const overseas = npc.islandId !== city.islandId
  const ships = transportsNeeded(pick)
  const spyReports = (empire.reports ?? []).filter(r => r.npcId === npcId && r.cityId === city.id && r.kind === 'spy' && r.success)
  // Her görev türünün en son raporu (eski kayıtlardaki genel rapor da gösterilir).
  const intelByType = SPY_TYPE_IDS.map(t => spyReports.find(r => r.intel === t)).filter(r => !!r)
  const legacy = spyReports.find(r => !r.intel && r.lines.some(l => l.startsWith('Garnizon')))
  const intel = [...intelByType, ...(legacy && !intelByType.length ? [legacy] : [])]
  const inside = (empire.missions ?? []).find(m => m.kind === 'spy' && m.stationed && m.cityId === city.id && m.npcId === npcId)
  const lastRaid = (empire.reports ?? []).find(r => r.npcId === npcId && r.cityId === city.id && r.kind === 'raid')
  const busy = (kind: Mission['kind']) => (empire.missions ?? []).some(m => m.cityId === city.id && m.npcId === npcId && m.kind === kind && !m.resolved && !m.battle)
  const fighting = (empire.missions ?? []).find(m => m.npcId === npcId && m.battle)
  const field = fieldSize(npc.field)
  const force = Math.round(strikeForce(g, pick))
  const pool = npc.loot
  const forecast = useMemo(() => tab === 'raid' ? raidForecast(empire, npcId, pick, now) : null, [tab, empire, npcId, pick, now])
  return <div className="npc-panel">
    {tab !== 'relations' && <figure className="academy-banner"><img src={asset('/images/game/ui/campaign/command.webp')} alt="" width={960} height={320} /></figure>}
    <article className="city-card">
      <div className="city-card-top">
        <span className="city-emblem npc-emblem"><img src={rival ? cityBuildingImage('divan', Math.min(30, npc.level * 2)) : asset(`/images/game/buildings/npc-${npcById(npcId)!.kind}.webp`)} alt="" /></span>
        <span><span className="eyebrow">{npc.kindName.toLocaleUpperCase('tr')} · SEVİYE {state.level}</span>
          <strong>{npc.name}</strong><span>{rival ? `${rival.ruler} · ${STYLE_NAMES[rival.style]} · ${FACTIONS[rival.faction].name}` : NPC_KINDS[npcById(npcId)!.kind].description}</span></span>
      </div>
      {rival && rivalWarLine(empire, rival.id) && <p className="rival-war"><Swords className="size-3" />{rivalWarLine(empire, rival.id)}</p>}
      <p className="fine-print">{rival
        ? `Yapay rakip hükümdar (gerçek oyuncu değil). Gücü dünya yaşıyla büyür; yağmalanan hazinesi 2 saatte dolar${pool.gold > 0 ? '' : ' — şu an boş'}.`
        : `Bağımsız bir yerleşim (gerçek oyuncu değil). Yağmalanınca toparlanır ve bir seviye güçlenir; hazinesi ${npc.lootRefill} dolar${pool.gold > 0 ? '' : ' — şu an boş'}.`}</p>
    </article>

    <CourtTabs items={[{ id: 'raid', label: 'Sefer', Icon: Flag }, { id: 'spy', label: 'Casusluk', Icon: ScrollText }, ...(rival ? [{ id: 'relations' as const, label: 'İlişkiler', Icon: Flag }] : [])]} value={tab} onChange={setTab} label="Hedef defteri">
      {tab === 'raid' && <>

    <section className="empire-section">
      <h3><Swords className="size-4" /> Sefere çık</h3>
      {RAID_UNITS.every(id => free[id] <= 0) && <p className="fine-print">Boşta kara birliği yok. Kışla'da asker yetiştir.</p>}
      <UnitPicker painted ids={RAID_UNITS} free={free} pick={pick} onPick={setPick} step={5} />
      {overseas && <>
        <h4 className="picker-heading"><Anchor className="size-4" /> Eskort gemileri</h4>
        {WARSHIPS.every(id => free[id] <= 0)
          ? <p className="fine-print">Boşta savaş gemisi yok. Donanması olan hedefe eskortsuz çıkarma yapılamaz.</p>
          : <UnitPicker painted ids={WARSHIPS} free={free} pick={pick} onPick={setPick} />}
        <p className={ships > free.nakliye ? 'requirement' : 'fine-print'}><Ship className="size-4" /> Deniz aşırı sefer: {ships} nakliye gemisi gerekli (her gemi {TROOPS_PER_SHIP} asker taşır) · boşta {free.nakliye}. Önce deniz savaşı, sonra çıkarma.</p>
      </>}
      <div className="raid-summary">
        <span><Swords className="size-4" />Saldırı {force}</span>
        <span><ShieldCheck className="size-4" />Son raporda savunma {intel.flatMap(r => r.lines).find(l => l.includes('Toplam savunma'))?.match(/Toplam savunma (\d+)/)?.[1] ?? '?'}</span>
        <span title={`Ön cephe ${field.front}, kanat ${field.flank}, menzil ${field.range}, kuşatma ${field.artillery} yuva`}><Flag className="size-4" />{field.name}</span>
        <span title="Ordu en yavaş birliği kadar hızlıdır"><KumSaatiArt className="size-4" />Yol {clock(targetTravelMs(city, npcId, 'raid', state.level, pick))}</span>
        <span><NufusArt className="size-4" />Taşıma {overseas ? Math.max(ships * UNITS.nakliye.cargo, RAID_UNITS.reduce((s, id) => s + UNITS[id].pop * (pick[id] ?? 0) * 30, 0))
          : RAID_UNITS.reduce((s, id) => s + UNITS[id].pop * (pick[id] ?? 0) * 30, 0)}</span>
      </div>

      {forecast && <section className="raid-forecast" aria-label="Sefer öncesi tahmin">
        <h4>Sefer öncesi tahmin</h4>
        {forecast.state === 'pick' && <p>Önce sefere gidecek kara birliklerini seç.</p>}
        {forecast.state === 'blocked' && <p>{forecast.reason}</p>}
        {forecast.state === 'intel' && <p>Kayıp tahmini için güncel rapor gerekli: <b>{forecast.missing.join(', ')}</b>. Casusluk sekmesinden bilgi topla.</p>}
        {forecast.state === 'estimate' && <>
          {forecast.noEscort ? <p><b>Çıkarma yapılamıyor:</b> Raporda donanma var, seçili eskort yok.</p> : <>
            {forecast.sea && <p>Deniz: <b>{forecast.sea.win ? 'Geçiş mümkün' : 'Donanma geçişi kesebilir'}</b> · Tahmini kayıp: {forecast.sea.lost} gemi.</p>}
            {forecast.ground ? <p>Kara: <b>{forecast.ground.win ? 'Üstünlük sende' : 'Savunma üstün'}</b> · Tahmini kayıp: {forecast.ground.lost} asker.</p> : <p>Kara savaşı bu koşullarda başlamıyor.</p>}
          </>}
          <p className="fine-print">En eski rapor {Math.floor((now - forecast.oldest) / 60_000)} dk önce. Varışta durum değişebilir.</p>
        </>}
      </section>}
      {fighting && <p className="requirement"><Swords className="size-4" />Burada savaş sürüyor (tur {fighting.battle!.state.round}). {fighting.cityId === city.id ? 'Göndereceğin ordu takviye olarak katılır.' : 'Yeni ordu savaş bitene kadar önünde bekler.'}</p>}
      <GameButton size="sm" data-guide="raid" disabled={busy('raid') || !RAID_UNITS.some(id => (pick[id] ?? 0) > 0) || (overseas && ships > free.nakliye)} onClick={() => { onRaid(pick); setPick({}) }}><Swords data-icon="inline-start" />{fighting?.cityId === city.id ? 'Takviye gönder' : 'Sefere çık'}</GameButton>
      {busy('raid') && <p className="requirement"><KumSaatiArt className="size-4" />Bu hedefe giden bir ordu yolda.</p>}
      <details className="report-details"><summary>Savaş nasıl ilerler?</summary><Hint>Savaş {field.name.toLocaleLowerCase('tr')}da (Divanhane {npc.field} karşılığı) dakikada bir tur, bir taraf dağılana ya da kaçana kadar sürer; zar yoktur. Ön cephe hasarın çoğunu karşılar, kuşatma birlikleri (koçbaşı, mancınık, topçu) suru yıkar. Morali {RETREAT_MORALE}'in altına düşen taraf çekilir. Turlar arasında aynı şehirden gelen ordu takviye olarak katılır; Seferler panelinden geri çekilebilirsin. Ganimeti hayatta kalanlar taşır.</Hint></details>
    </section>

    {lastRaid && <section className="empire-section">
      <h3>Son sefer</h3>
      <p className={lastRaid.success ? 'report-win' : 'report-loss'}>{lastRaid.title}</p>
      <ReportLines lines={lastRaid.lines} />
    </section>}
      </>}
      {tab === 'spy' && <>
    <section className="empire-section">
      <h3><Eye className="size-4" /> Casus gönder</h3>
      {g.buildings.elcilik < 1
        ? <p className="fine-print">Casuslar Elçilik'te yetişir. Önce Elçilik kur.</p>
        : <>
          <div className="batch-row"><span>Casus</span>
            <GameButton size="sm" variant="outline" onClick={() => setSpies(n => Math.max(1, n - 1))} aria-label="Azalt"><Minus /></GameButton>
            <strong className="stepper-value">{spies}</strong>
            <GameButton size="sm" variant="outline" onClick={() => setSpies(n => Math.min(Math.max(1, free.casus), n + 1))} aria-label="Artır"><Plus /></GameButton>
            <small>{free.casus} boşta</small></div>
          <p className="fine-print">Sızma şansı %{Math.round(spyChance(g, spies, state.level) * 100)} · yol {clock(targetTravelMs(city, npcId, 'spy', state.level))}. Casuslar şehirde kalır ve görev bekler; sızamayan yakalanır.</p>
          <GameButton size="sm" disabled={busy('spy') || free.casus < spies} onClick={() => onSpy(spies)}><Eye data-icon="inline-start" />{inside ? 'Ağa casus ekle' : 'Casusları gönder'}</GameButton>
          {inside && <div className="spy-desk">
            <div className="spy-desk-top"><strong>İçeride {inside.units.casus ?? 0} casus</strong>
              <GameButton size="sm" variant="outline" onClick={() => run((e, t) => recallMission(e, inside.id, t), 'Casuslar geri çağrıldı.')}>Geri çağır</GameButton></div>
            {inside.spyTask && <p className="requirement"><KumSaatiArt className="size-4" />{SPY_TYPES[inside.spyTask.type].name} · {clock(inside.spyTask.at - now)}</p>}
            {SPY_TYPE_IDS.filter(t => t !== 'arastirma' || !!rival).map(t => <button key={t} type="button" className="spy-task" disabled={!!inside.spyTask}
              onClick={() => run((e, x) => spyMission(e, inside.id, t, x), `Görev verildi: ${SPY_TYPES[t].name}.`)}>
              <strong>{SPY_TYPES[t].name}</strong><small>{SPY_TYPES[t].description}</small>
              <small>Şans %{Math.round(spyTaskChance(g, inside.units.casus ?? 0, state.level, t) * 100)} · {clock(SPY_TYPES[t].minutes * 60_000)}</small>
            </button>)}
            <Hint>Başarısız görevde bir casus yakalanır. Casuslar geri çağrılana kadar şehirde kalır ve sefer hakkı harcamaz.</Hint>
          </div>}
        </>}
    </section>

    <section className="empire-section">
      <h3>Son istihbarat</h3>
      {intel.length
        ? intel.map(r => <div key={r.id} className="intel-block">
          <span className="eyebrow">{r.intel ? SPY_TYPES[r.intel].name.toUpperCase() : 'GENEL RAPOR'} · {new Date(r.time).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>
          <ReportLines lines={r.lines} />
        </div>)
        : <Hint>Bu yerleşim hakkında bilgi yok. Casus sızdır, sonra görev ver: garnizonu, suru, limanı ve hazineyi öğrenirsin.</Hint>}
    </section>
      </>}
      {tab === 'relations' && rival && <>
        <RivalDiplomacy empire={empire} rivalId={npcId} now={now} run={run} />
        <details className="report-details">
          <summary>{isAlly(empire, rival.id) ? 'Müttefike askerî destek' : 'Askerî seçenekler'}</summary>
          {isAlly(empire, rival.id)
            ? <RivalSupport painted empire={empire} rivalId={npcId} now={now} run={run} />
            : <RivalWar painted empire={empire} rivalId={npcId} onOccupy={onOccupy} onBlockade={onBlockade} />}
        </details>
      </>}
    </CourtTabs>
  </div>
}

/**
 * RAPOR SATIRLARI: "Tur 3: kaybımız … · düşman kaybı … · moral 80/60." gibi
 * ardışık tur satırları okunaklı bir tur tablosuna dönüşür; diğer satırlar
 * düz yazı kalır. Eski kayıtlardaki raporlar da aynı biçimde okunur.
 */
type RoundRow = { round: number; a: string; b: string; wall: string | null; moraleA: number; moraleD: number; labels: [string, string] }
const splitLoss = (part: string) => { const m = part.match(/^(.*?) ((?:\d|yok).*)$/); return m ? [m[1], m[2]] : [part, ''] }
function parseRound(line: string): RoundRow | null {
  const m = line.match(/^Tur (\d+): (.+)$/)
  if (!m) return null
  const parts = m[2].replace(/\.$/, '').split(' · ')
  const moral = parts.pop()?.match(/moral (\d+)\/(\d+)/)
  if (!moral || parts.length < 2) return null
  const wall = parts.length > 2 ? parts[2].replace(/^sur /, '') : null
  const [la, a] = splitLoss(parts[0]), [lb, b] = splitLoss(parts[1])
  return { round: +m[1], a, b, wall, moraleA: +moral[1], moraleD: +moral[2], labels: [la, lb] }
}
const cap = (t: string) => t.charAt(0).toLocaleUpperCase('tr') + t.slice(1)
function RoundTable({ rows, title }: { rows: RoundRow[]; title?: string }) {
  const [all, setAll] = useState(false)
  const long = rows.length > 6
  const shown = long && !all ? [...rows.slice(0, 3), ...rows.slice(-2)] : rows
  const hasWall = rows.some(r => r.wall)
  const loss = (t: string) => t === 'yok' || !t ? <span className="rt-none">—</span> : t
  return <div className="round-table">
    {title && <p className="round-table-title"><Swords className="size-3" />{title.replace(/:$/, '')}</p>}
    <table>
      <thead><tr><th>Tur</th><th className="rt-a">{cap(rows[0].labels[0])}</th><th className="rt-b">{cap(rows[0].labels[1])}</th>{hasWall && <th>Sur</th>}<th>Moral</th></tr></thead>
      <tbody>{shown.flatMap((r, i) => [...(long && !all && i === 3 ? [<tr key="gap" className="rt-gap"><td colSpan={hasWall ? 5 : 4}>⋯ {rows.length - 5} tur ⋯</td></tr>] : []), <tr key={r.round}>
        <td className="rt-round">{r.round}</td><td>{loss(r.a)}</td><td>{loss(r.b)}</td>{hasWall && <td>{r.wall ?? '—'}</td>}
        <td className="rt-morale"><span className="rt-bar"><i style={{ width: `${Math.min(100, r.moraleA)}%` }} /></span><span className="rt-bar is-foe"><i style={{ width: `${Math.min(100, r.moraleD)}%` }} /></span></td>
      </tr>])}</tbody>
    </table>
    {long && <button type="button" className="round-table-more" onClick={() => setAll(v => !v)}>{all ? 'Kısalt' : `Bütün turlar (${rows.length})`}</button>}
  </div>
}
export function ReportLines({ lines, compact }: { lines: string[]; compact?: boolean }) {
  const blocks: Array<{ kind: 'text'; text: string } | { kind: 'rounds'; rows: RoundRow[]; title?: string }> = []
  for (const l of lines) {
    const row = parseRound(l)
    const last = blocks[blocks.length - 1]
    if (row) {
      if (last?.kind === 'rounds') last.rows.push(row)
      else if (last?.kind === 'text' && /:$/.test(last.text)) { blocks.pop(); blocks.push({ kind: 'rounds', rows: [row], title: last.text }) }
      else blocks.push({ kind: 'rounds', rows: [row] })
    } else blocks.push({ kind: 'text', text: l })
  }
  // Özet kartı olan raporda tur tabloları "ayrıntılı kayıt" altına iner.
  const tables = blocks.filter(b => b.kind === 'rounds')
  return <div className="report-body">{blocks.map((b, i) => b.kind === 'rounds'
    ? (compact ? null : <RoundTable key={i} rows={b.rows} title={b.title} />)
    : <p key={i} className="report-line">{b.text}</p>)}
    {compact && tables.length > 0 && <details className="report-details"><summary>Tur tur kayıt</summary>
      {tables.map((b, i) => b.kind === 'rounds' && <RoundTable key={i} rows={b.rows} title={b.title} />)}</details>}</div>
}

/** Savaş ve casusluk raporları. */
export function ReportsPanel({ empire, run }: { empire: Empire; run?: Run }) {
  const city = activeCity(empire)
  const reports = (empire.reports ?? []).filter(r => r.cityId === city.id)
  // Toplu silme geri alınamaz: önce sorar.
  const [confirmClear, setConfirmClear] = useState(false)
  const [filter, setFilter] = useState<'all' | 'spy' | 'battle' | 'kept'>('all')
  const shown = reports.filter(r => filter === 'all' || (filter === 'kept' ? r.kept : filter === 'spy' ? r.kind === 'spy' : r.kind !== 'spy'))
  if (!reports.length) return <p className="campaign-empty">Henüz rapor yok. Ada görünümünden bir yerleşime casus ya da ordu gönder.</p>
  const loose = reports.filter(r => !r.kept).length
  return <div className="campaign-reports">
    <div className="campaign-filters" role="group" aria-label="Rapor türü">{([{ id: 'all', name: 'Tümü' }, { id: 'battle', name: 'Savaş' }, { id: 'spy', name: 'Casusluk' }, { id: 'kept', name: 'Arşiv' }] as const).map(f => <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.name}</button>)}</div>
    <p className="fine-print">{shown.length} kayıt gösteriliyor · {reports.length - loose} arşivde. Arşivlenen kayıtlar toplu silmede korunur.</p>
    {!shown.length && <p className="campaign-empty">Bu bölümde kayıt yok.</p>}
    {run && loose > 1 && <div className="report-tools">
      <span>{reports.length} rapor · {reports.length - loose} arşivde</span>
      {confirmClear
        ? <span className="report-confirm"><span>{loose} rapor silinsin mi?</span>
          <GameButton size="sm" variant="destructive" onClick={() => { setConfirmClear(false); run((e, t) => clearReports(e, city.id, t), 'Raporlar temizlendi.') }}>Evet, sil</GameButton>
          <GameButton size="sm" variant="outline" onClick={() => setConfirmClear(false)}>{t.action.cancel}</GameButton></span>
        : <GameButton size="sm" variant="outline" onClick={() => setConfirmClear(true)}><Trash2 data-icon="inline-start" />Arşivlenmemişleri sil</GameButton>}
    </div>}
    {shown.map(r => <article key={r.id} className={r.kept ? 'report-card is-kept' : 'report-card'}>
      <div className="report-head">{r.kind === 'spy' ? <Eye className="size-4" /> : r.kind === 'piracy' ? <Skull className="size-4" /> : r.kind === 'defense' ? <ShieldCheck className="size-4" /> : <Swords className="size-4" />}
        <strong className={r.success ? 'report-win' : 'report-loss'}>{r.title}</strong>
        <time>{new Date(r.time).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</time>
        {run && <span className="report-actions">
          <button type="button" aria-pressed={!!r.kept} aria-label={r.kept ? 'Arşivden çıkar' : 'Arşivle'} title={r.kept ? 'Arşivden çıkar' : 'Arşivle (silinmez)'}
            onClick={() => run((e, t) => keepReport(e, r.id, t))}>{r.kept ? <BookmarkCheck /> : <Bookmark />}</button>
          <button type="button" aria-label="Raporu sil" title="Sil" onClick={() => run((e, t) => deleteReport(e, r.id, t))}><Trash2 /></button>
        </span>}</div>
      {r.battles?.length ? <>{r.battles.map((b, i) => <BattleSummary key={i} stored={b} us={r.kind === 'defense' || r.kind === 'support' ? 'd' : 'a'} foe={rivalById(r.npcId) ? <RivalPortrait id={r.npcId} size={64} /> : undefined} />)}<ReportBattles report={r} /></> : null}
      <ReportLines lines={r.lines} compact={!!r.battles?.length} />
    </article>)}</div>
}

/** Rapordaki savaşların savaş alanı görünümü (açılır). */
function ReportBattles({ report }: { report: Report }) {
  const [open, setOpen] = useState<number | null>(null)
  return <div className="report-battles">
    <div className="report-battle-tabs">{report.battles!.map((b, i) =>
      <GameButton key={i} size="sm" variant={open === i ? 'default' : 'outline'} onClick={() => setOpen(open === i ? null : i)}>
        <Swords data-icon="inline-start" />{b.title}: savaş alanı
      </GameButton>)}</div>
    {open !== null && report.battles![open] && <BattleView stored={report.battles![open]} />}
  </div>
}
