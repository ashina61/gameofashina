'use client'
import { coastalPlotCounts, coastalSettlement, islandLandmark, islandReservedSites } from '@/lib/game/island-geography'
import { KumSaatiArt } from './resource-art'

/**
 * DÜNYA HARİTASI (Ikariam'daki dünya görünümü): koordinatlı deniz, üstünde
 * adalar. Her adanın yeri [x:y], lüks yatağı, harikası; üstünde senin şehrin,
 * yapay rakip hükümdarlar ve bağımsız yerleşimler görünür. V2 Faz 2.4: harita
 * bütün sayfayı kaplar; bir adaya dokununca bilgisi alt çekmecede açılır,
 * harita arkada görünür ve dokunulabilir kalır.
 */
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { Anchor, Crown, Eye, X } from './ui-art'
import { GameButton } from './game-button'
import { MapResourceReadout } from './map-resource-readout'
import { ColonyComparison } from './colony-comparison'
import { MapLayerControl, mapDiplomacy, type MapLayer } from './map-layers'
import { MapViewport, type MapCamera, type MapControls } from './map-viewport'
import { BottomSheet } from './bottom-sheet'
import { asset } from '@/lib/asset'
import { MIRACLES } from '@/lib/game/engine'
import { activeCity, colonyPreparation, colonyPalaceLevel, colonyVoyageDuration, nextColonyCost, COLONY_START_RESOURCES, type Empire } from '@/lib/game/empire'
import { ISLANDS, type IslandId } from '@/lib/game/islands'
import { seaTravelMs } from '@/lib/game/expeditions'
import { RIVALS, rivalLevel } from '@/lib/game/rivals'
import { atlasActivities, atlasBadgePosition, atlasRoute, groupAtlasMarkers, type AtlasActivity } from '@/lib/game/atlas-activity'
import { rivalWarLine } from './ai-panels'
import { t } from '@/lib/i18n/tr'

const LUX_TINT: Record<string, string> = { kahve: '#7b9a5b', mermer: '#c5b99b', kristal: '#8eb0b2', kukurt: '#bca35d' }
const MOTION_KIND: Record<AtlasActivity['kind'], string> = { cargo: 'Ticaret', army: 'Askerî sefer', war: 'Ada savaşı' }
const MOTION_ORDER = ['cargo', 'army', 'war'] as const
const U = 44 // bir koordinat birimi (px, viewBox içinde)
const clock = (ms: number) => { const m = Math.round(ms / 60_000); return m >= 60 ? `${Math.floor(m / 60)} sa ${m % 60} dk` : `${m} dk` }


export type AtlasSelection = { id: IslandId; camera?: MapCamera; coastalSite?: string }

export function WorldMap({ backRef, empire, now, initial, onSelectCity, onColonize, onViewIsland, onOpenActivity }: {
  backRef: Ref<() => boolean>; empire: Empire; now: number; initial?: AtlasSelection | null
  onOpenActivity: (kind: 'cargo' | 'army', cityId?: string) => void
  onSelectCity: (id: string) => void; onColonize: (id: IslandId, coastalSite?: string) => void; onViewIsland: (id: IslandId, camera: MapCamera, coastalSite?: string) => void
}) {
  const here = activeCity(empire)
  const [layer, setLayer] = useState<MapLayer>('base')
  const [sel, setSel] = useState<IslandId | null>(initial?.id ?? null)
  const [coastalSite, setCoastalSite] = useState(initial?.coastalSite)
  const pickIsland = useCallback((id: IslandId | null) => { setCoastalSite(undefined); setSel(id) }, [])
  const maxX = Math.max(...ISLANDS.map(i => i.x)) + 2.35, maxY = Math.max(...ISLANDS.map(i => i.y)) + 2.25
  const W = maxX * U, H = maxY * U
  const routes = useMemo(() => empire.cities.filter(c => c.id !== here.id).map(c => ISLANDS.find(i => i.id === c.islandId)!), [empire.cities, here.id])
  const home = ISLANDS.find(i => i.id === here.islandId)!
  const at = (id: IslandId) => { const i = ISLANDS.find(x => x.id === id)!; return { x: (i.x + 0.75) * U, y: (i.y + 0.75) * U } }
  const [activityId, setActivityId] = useState<string | null>(null)
  const [clusterIds, setClusterIds] = useState<string[]>([])
  const clusterKeyboardOrigin = useRef<SVGElement | null>(null)
  const [motionKeyboardOrigin, setMotionKeyboardOrigin] = useState<SVGElement | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const mapControls = useRef<MapControls>(null)
  const closeIslandSheet = useCallback(() => {
    const keyboard = document.activeElement?.matches('.world-map .map-inspection :focus-visible')
    pickIsland(null)
    if (keyboard && sel) requestAnimationFrame(() => {
      scroller.current?.querySelector<SVGElement>(`.wm-island[data-map-island="${sel}"]`)?.focus({ preventScroll: true })
    })
  }, [pickIsland, sel])
  const activities = atlasActivities(empire, now)
  const motionKinds = MOTION_ORDER.filter(kind => activities.some(a => a.kind === kind))
  // Use a consistent bend per category regardless of sailing direction.
  const motionRoutes = activities.map(a => {
    const side = a.from < a.to ? 1 : -1
    const bend = a.kind === 'cargo' ? .31 : a.kind === 'army' ? -.27 : .06
    const route = atlasRoute(a.from, a.to, a.progress, U, side * bend)
    const same = a.from === a.to
    return { a, route, same, id: a.id, x: route.x + (same ? 40 : 0), y: route.y - (same ? 35 : 0) }
  })
  const groups = groupAtlasMarkers(motionRoutes)
  const singles = groups.filter(g => g.length === 1).map(g => g[0])
  const islandTargets = ISLANDS.flatMap(i => { const p = at(i.id); return [p, { x: p.x, y: p.y + 51 }] })
  const badgeObstacles = [...islandTargets, ...groups.map(g => g[0])]
  const clusters = groups.filter(g => g.length > 1).map(g => {
    const anchor = g[0]
    const position = atlasBadgePosition(anchor, badgeObstacles.filter(p => p !== anchor), W, H)
    badgeObstacles.push({ ...position })
    return { anchor, position, members: g.map(item => item.a) }
  })
  const activity = activities.find(a => a.id === activityId)
  const inspectedCluster = activities.filter(a => clusterIds.includes(a.id))
  useImperativeHandle(backRef, () => () => {
    if (activity) { setActivityId(null); return true }
    if (clusterIds.length) { setClusterIds([]); return true }
    if (sel) { closeIslandSheet(); return true }
    return false
  }, [activity, clusterIds, sel, closeIslandSheet])
  const inspectActivity = (id: string, origin: SVGElement | null = null) => { pickIsland(null); setClusterIds([]); setMotionKeyboardOrigin(origin); setActivityId(id) }
  const inspectCluster = (members: AtlasActivity[], keyboardOrigin: SVGElement | null = null) => { clusterKeyboardOrigin.current = keyboardOrigin; pickIsland(null); setActivityId(null); setClusterIds(members.map(a => a.id)) }
  // Önizlemeden dönünce kamera korunur; Ada bayrağından gelince hedefe odaklanır.
  useEffect(() => {
    const el = scroller.current
    if (!el || initial?.camera) return
    const island = ISLANDS.find(i => i.id === initial?.id) ?? home
    mapControls.current?.centerAt((island.x + 0.75) * U, (island.y + 0.75) * U)
  }, [home, initial])
  const selectIsland = (id: IslandId) => {
    setActivityId(null)
    setClusterIds([])
    pickIsland(id)
    const point = at(id)
    mapControls.current?.centerAt(point.x, point.y)
  }
  const choices = ISLANDS.map(i => ({
    ...i, travel: seaTravelMs(here.islandId, i.id, here.game),
    owned: empire.cities.some(c => c.islandId === i.id),
  })).map(i => ({ ...i, plots: coastalPlotCounts(i.id, i.owned), voyage: i.owned ? 0 : colonyVoyageDuration(empire, i.id) })).sort((a, b) => a.travel - b.travel)
  const preview = sel && sel !== home.id ? at(sel) : null
  const origin = at(home.id)
  return <div className="world-map">
    <div className="atlas-map-tools">
      <label htmlFor="atlas-island">Ada seç</label>
      <select id="atlas-island" value={sel ?? ''} onChange={e => e.target.value ? selectIsland(e.target.value as IslandId) : pickIsland(null)}>
        <option value="">{ISLANDS.length} ada · yakından uzağa</option>
        {choices.map(i => <option key={i.id} value={i.id}>
          {i.plots ? `${i.name} · ${i.plots.vacant} boş yuva · ${i.specialty}` :
            `${i.name} · ${i.specialty} · ${i.id === home.id ? 'Buradasın' : i.voyage > 0 ? clock(i.voyage) + ' koloni' : '~' + clock(i.travel)}${i.owned && i.id !== home.id ? ' · Şehrin' : ''}`}
        </option>)}
      </select>
    </div>
    {activities.length > 0 && <label className="atlas-activity-picker">Hareketler
      <select aria-label="Harita hareketleri" value={activity?.id ?? ''} onChange={e => e.target.value ? inspectActivity(e.target.value) : setActivityId(null)}>
        <option value="">{activities.length} sefer ve ticaret hareketi</option>
        {motionKinds.map(kind => <optgroup key={kind} label={MOTION_KIND[kind]}>
          {activities.filter(a => a.kind === kind).map(a => <option key={a.id} value={a.id}>{a.title} · {a.detail}</option>)}
        </optgroup>)}
      </select>
    </label>}
    <MapLayerControl value={layer} onChange={setLayer} />
    <MapViewport width={W} height={H} viewportRef={scroller} controlsRef={mapControls} initialCamera={initial?.camera} className="world-map-scroll">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="group" aria-label="Dünya haritası, adalar">
        <defs>
          <linearGradient id="wm-sea-tone" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#073336" stopOpacity=".78" />
            <stop offset="1" stopColor="#062e45" stopOpacity=".86" />
          </linearGradient>
          <filter id="wm-shadow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" /></filter>
          <marker id="wm-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9 Z" fill="#f6ecd6" /></marker>
        </defs>
        <image href={asset('/images/game/terrain/world-sea.webp')} width={W} height={H} preserveAspectRatio="none" />
        <rect width={W} height={H} fill="url(#wm-sea-tone)" aria-hidden="true" pointerEvents="none" />
        {Array.from({ length: Math.ceil(maxX) }, (_, x) => <g key={`x${x}`}><path d={`M${x * U} 0 V${H}`} stroke="#d8cfad" strokeOpacity="0.035" /><text x={x * U + 3} y={11} className="wm-coord" data-tiny>{x}</text></g>)}
        {Array.from({ length: Math.ceil(maxY) }, (_, y) => <g key={`y${y}`}><path d={`M0 ${y * U} H${W}`} stroke="#d8cfad" strokeOpacity="0.035" /><text x={3} y={y * U + 11} className="wm-coord" data-tiny>{y}</text></g>)}
        <g className="wm-compass" transform={`translate(${W - 38} 36)`} aria-hidden="true"><circle r="18" fill="#102e38" fillOpacity=".45" stroke="#c8b57c" strokeOpacity=".7" /><path d="M0 -13 L3 -3 13 0 3 3 0 13 -3 3 -13 0 -3 -3Z" fill="#d7c58e" /><circle r="2.5" fill="#713b24" /><text y="-22">K</text></g>
        {/* Kendi şehirlerin arasındaki deniz yolları */}
        {routes.map(t => {
          // The itinerary is more useful than the idle connection on this lane.
          if (motionRoutes.some(({ a }) => (a.from === home.id && a.to === t.id) || (a.to === home.id && a.from === t.id))) return null
          // Kavisli deniz yolu: ortası hafif yana kayar, ucunda ok; altında koyu gölge çizgisi.
          const x0 = (home.x + 0.75) * U, y0 = (home.y + 0.75) * U, x1 = (t.x + 0.75) * U, y1 = (t.y + 0.75) * U
          const mx = (x0 + x1) / 2 - (y1 - y0) * 0.18, my = (y0 + y1) / 2 + (x1 - x0) * 0.18
          const d = `M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}`
          return <g key={t.id} className="wm-route">
            <path d={d} stroke="#0e2a33" strokeOpacity=".45" strokeWidth="4.5" fill="none" />
            <path d={d} stroke="#f6ecd6" strokeWidth="2.2" strokeDasharray="7 6" fill="none" markerEnd="url(#wm-arrow)" />
          </g>
        })}
        {preview && <g className="wm-route-preview" aria-hidden="true">
          <path d={['M',origin.x,origin.y,'L',preview.x,preview.y].join(' ')} fill="none" stroke="#0e2a33" strokeWidth="5" />
          <path d={['M',origin.x,origin.y,'L',preview.x,preview.y].join(' ')} fill="none" stroke="#fde59c" strokeWidth="2.4" strokeDasharray="3 6" />
        </g>}
        {motionRoutes.filter(({ same }) => !same).map(({ a, route }) => <path key={a.id} className={`wm-motion-path is-${a.kind}${activityId === a.id ? ' is-selected' : ''}`} d={route.path} aria-hidden="true" />)}
        {ISLANDS.map(i => {
          const cx = (i.x + 0.75) * U, cy = (i.y + 0.75) * U
          const mine = empire.cities.find(c => c.islandId === i.id)
          const islandRivals = RIVALS.filter(r => r.islandId === i.id)
          const rv = islandRivals.length
          const ownership = [mine ? 'Şehrin var' : '', rv ? `${rv} rakip` : '', !mine && !rv ? 'Şehir yok' : ''].filter(Boolean).join(' · ')
          const diplomacy = islandRivals.map(r => mapDiplomacy(empire, r.id))
          const display = layer === 'ownership' ? ownership : layer === 'diplomacy'
            ? [...new Set(diplomacy.map(r => r.summary))].join(' · ') || 'Rakip yok' : ''
          const active = i.id === sel
          const plots = coastalPlotCounts(i.id, !!mine)
          return <g key={i.id} className="wm-island" data-map-island={i.id} role="button" tabIndex={0} aria-haspopup="dialog" aria-label={`${i.name} [${i.x}:${i.y}]`} aria-description={i.specialty + ' yatağı' + (plots ? ` · ${plots.vacant}/${plots.total} boş yuva` : '') + (display ? ' · ' + display : '')} aria-pressed={active}
            onClick={() => { setActivityId(null); setClusterIds([]); pickIsland(i.id) }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActivityId(null); setClusterIds([]); pickIsland(i.id) } }}>
            <rect x={cx - 50} y={cy - 45} width="100" height="112" fill="transparent" />
            <ellipse cx={cx} cy={cy} rx="44" ry="44" className="wm-focus-ring" fill="none" aria-hidden="true" />
            {/* Ada, kendi boyalı ada görselinden kırpılmış simgeyle çizilir (tools/art/island-thumbs.py). */}
            <ellipse cx={cx + 3} cy={cy + 7} rx="26" ry="27" fill="#071e29" opacity=".5" filter="url(#wm-shadow)" />
            {/* Seçili adanın kıyı vurgusu; diğer adalar sade kalır. */}
            {active && <ellipse cx={cx} cy={cy + 6} rx="44" ry="44" fill="none" stroke="#e8f6f1" strokeOpacity=".35" strokeWidth="1" className="wm-foam" />}
            <image href={asset(`/images/game/islands/map-${i.id}.webp`)} x={cx - 42} y={cy - 47} width="84" height="94" preserveAspectRatio="xMidYMid meet" />
            {active && <ellipse cx={cx} cy={cy} rx="44" ry="44" fill="none" stroke="#fff2bf" strokeWidth="2.2" strokeDasharray="6 4" />}
            <circle cx={cx - 21} cy={cy + 22} r="5" fill={LUX_TINT[i.luxury]} stroke="#f6ecd6" strokeWidth="1.3"><title>{i.specialty} yatağı</title></circle>
            {mine && <g><circle cx={cx} cy={cy - 2} r="7" fill="#b3261e" stroke="#f6ecd6" strokeWidth="1.5" /><path d={`M${cx - 3} ${cy - 2} l2 2 4 -4`} stroke="#fff" strokeWidth="1.6" fill="none" /></g>}
            {Array.from({ length: rv }, (_, k) => <circle key={k} cx={cx + 10 + k * 7} cy={cy + 10} r="3.5" fill="#24406e" stroke="#f6ecd6" strokeWidth="1" />)}
            <text x={cx} y={cy + 51} className={active ? 'wm-label is-active' : 'wm-label'}>{i.name}</text>
            <text x={cx} y={cy + 65} className="wm-resource-label" textAnchor="middle" aria-hidden="true">{display || (plots ? `${i.specialty} · ${plots.vacant} boş` : i.specialty)}</text>
          </g>
        })}
        {singles.map(({ a, x, y }) => <g key={a.id}>
          <g className={`wm-activity wm-motion-${a.kind} ${a.kind === 'cargo' ? 'wm-ship' : a.kind === 'war' ? 'wm-war-mark' : ''}`} role="button" tabIndex={0} aria-haspopup="dialog" aria-label={`${MOTION_KIND[a.kind]}: ${a.title}: ${a.detail}`} aria-pressed={activityId === a.id}
            transform={`translate(${x} ${y})`}
            onClick={() => inspectActivity(a.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inspectActivity(a.id) } }}>
            <circle r="24" fill="#12313a" fillOpacity=".92" stroke={activityId === a.id ? '#fff2bf' : '#c9ab6e'} strokeWidth="2" />
            {a.kind === 'cargo' ? <image href={asset('/images/game/ships/ship-a.webp')} x="-18" y="-21" width="36" height="40" /> : <path d={a.kind === 'army' ? 'M0 -13 L11 -9 V-1 Q11 7 0 13 Q-11 7 -11 -1 V-9Z M0 -7 V7 M-5 0 H5' : 'M-10 -10 L10 10 M10 -10 L-10 10 M-13 5 L-5 13 M5 13 L13 5'} stroke="#fff0cb" strokeWidth="2.5" fill="none" />}
          </g>
        </g>)}
        {clusters.map(({ anchor, position, members }) => <g key={anchor.id}>
          {(anchor.x !== position.x || anchor.y !== position.y) && <path d={`M${anchor.x} ${anchor.y} L${position.x} ${position.y}`} stroke="#ffe3a6" strokeWidth="1.5" strokeDasharray="2 4" pointerEvents="none" aria-hidden="true" />}
          <g className="wm-activity wm-traffic-cluster" role="button" tabIndex={0} aria-haspopup="dialog" aria-label={`${members.length} deniz hareketini göster`}
            aria-pressed={members.some(a => clusterIds.includes(a.id) || a.id === activityId)} transform={`translate(${position.x} ${position.y})`}
            onClick={() => inspectCluster(members)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inspectCluster(members, e.currentTarget) } }}>
            <circle r="24" fill="#173540" stroke="#f4d48b" strokeWidth="2" />
            <text textAnchor="middle" dominantBaseline="central" aria-hidden="true">{members.length}</text>
          </g>
        </g>)}
      </svg>
    </MapViewport>
    <div className="wm-legend" aria-label="Harita işaretleri"><span><i className="wm-dot wm-you" />Şehrin</span><span><i className="wm-dot wm-rival" />Yapay rakip</span>{preview && <span className="wm-preview-key">Tahmini rota</span>}{motionKinds.map(kind => <span key={kind}><i className={`wm-motion-key is-${kind}`} aria-hidden="true" />{MOTION_KIND[kind]}</span>)}</div>
    {!sel && !activity && !clusterIds.length && <p className="wm-tip">Adaya dokun · haritayı sürükle</p>}
    {clusterIds.length > 0 && <BottomSheet label="Deniz hareketleri" onClose={() => setClusterIds([])} modeless mapFocus className="bp-atlas bp-royal map-inspection">
      <header className="bp-bar"><div className="bp-title"><h1>Deniz hareketleri · {inspectedCluster.length}</h1></div><button className="bp-back bp-close" onClick={() => setClusterIds([])} aria-label={t.action.close}><X /></button></header>
      <div className="bp-scroll wm-sheet wm-traffic-list">
        {inspectedCluster.length === 0 && <p>Bu hareketler tamamlandı.</p>}
        {inspectedCluster.map(a => <button type="button" key={a.id} onClick={e => inspectActivity(a.id, e.detail === 0 ? clusterKeyboardOrigin.current : null)}>
          <strong>{MOTION_KIND[a.kind]} · {a.title}</strong><small>{a.detail}</small>
        </button>)}
      </div>
    </BottomSheet>}
    {activity && <BottomSheet label="Harita hareketi" onClose={() => setActivityId(null)} modeless mapFocus mapFocusOrigin={motionKeyboardOrigin} className="bp-atlas bp-royal map-inspection">
      <header className="bp-bar"><div className="bp-title"><h1>{activity.settlement ? 'Koloni seferi' : activity.kind === 'cargo' ? 'Ticaret filosu' : activity.kind === 'war' ? 'Ada savaşı' : 'Sefer hareketi'}</h1></div><button className="bp-back bp-close" onClick={() => setActivityId(null)} aria-label={t.action.close}><X /></button></header>
      <div className="bp-scroll wm-sheet"><h2>{activity.title}</h2><p>{activity.detail}</p>
        {activity.eta !== undefined && <p role="timer">Varışa {Math.max(1, Math.ceil((activity.eta - now) / 60_000))} dk</p>}
        <div className="batch-row"><GameButton onClick={() => { selectIsland(activity.to); if (activity.settlement) setCoastalSite(empire.colonyVoyage?.coastalSite) }}>Hedef adayı göster</GameButton>
          {activity.kind !== 'war' && !activity.settlement && <GameButton variant="outline" onClick={() => onOpenActivity(activity.kind === 'cargo' ? 'cargo' : 'army', activity.cityId)}>{activity.kind === 'cargo' ? 'Nakliye defteri' : 'Sefer defteri'}</GameButton>}
        </div>
      </div>
    </BottomSheet>}
    {sel && <IslandSheet key={sel} empire={empire} now={now} id={sel} coastalSite={coastalSite} onChooseCoastalSite={setCoastalSite} layer={layer} onClose={closeIslandSheet}
      onSelectCity={onSelectCity} onColonize={onColonize} onViewIsland={id => {
        onViewIsland(id, mapControls.current?.camera() ?? { left: 0, top: 0, scale: 1 }, empire.colonyVoyage?.islandId === id ? empire.colonyVoyage.coastalSite : coastalSite)
      }} />}
  </div>
}

export function IslandSheet({ empire, now, id, onClose, onSelectCity, onColonize, onViewIsland, context, coastalSite, onChooseCoastalSite, layer = 'base' }: {
  empire: Empire; now: number; id: IslandId; onClose: () => void
  onSelectCity: (id: string) => void; onColonize: (id: IslandId, coastalSite?: string) => void; onViewIsland?: (id: IslandId) => void; context?: string; coastalSite?: string; onChooseCoastalSite?: (site: string) => void; layer?: MapLayer
}) {
  const here = activeCity(empire)
  const island = ISLANDS.find(i => i.id === id)!
  const own = empire.cities.find(c => c.islandId === id)
  const coast = coastalSettlement(id, empire.colonyVoyage?.islandId === id ? empire.colonyVoyage.coastalSite : coastalSite)
  const plots = coastalPlotCounts(id, !!own)
  const chooseSite = !!plots && !own && !!onChooseCoastalSite && empire.colonyVoyage?.islandId !== id
  const needsSite = chooseSite && (!coastalSite || !coast)
  const prep = own ? null : colonyPreparation(empire)
  const colonyCost = nextColonyCost(empire)
  const voyage = empire.colonyVoyage
  const settlingHere = voyage?.islandId === id
  const voyageDuration = colonyVoyageDuration(empire, id)
  const blockers = prep?.blockers ?? []
  const next = prep?.next ?? (!blockers.length && needsSite ? 'Haritada boş bir koloni yuvası seç.' : null)
  const rivals = RIVALS.filter(r => r.islandId === id)
  const travel = seaTravelMs(here.islandId, id, here.game)
  return <BottomSheet label={`${island.name} adası`} onClose={onClose} modeless mapFocus className="bp-atlas bp-royal map-inspection">
    <header className="bp-bar">
      <div className="bp-title"><h1>{context ?? island.name}</h1><small>[{island.x}:{island.y}] · {island.specialty} yatağı · Harika: {MIRACLES[island.wonder].wonder}</small></div>
      <button type="button" className="bp-back bp-close" onClick={onClose} aria-label={t.action.close}><X /></button>
    </header>
    <div className="bp-scroll wm-sheet">
      {context && <p className="map-inspection-context">{island.name} · {own ? `Bu adadaki şehrin ${own.name}. Ada başına bir şehir kurulabilir.` : 'Bu adaya koloni kurarak orman ve madenini işlet. Yerleşim bölgeleri ayrı şehir hakkı vermez.'}</p>}
      <dl className="wm-decision">
        <div><dt>Kaynak</dt><dd>{island.specialty}</dd></div>
        <div><dt>{!own && voyageDuration > 0 ? 'Koloni rotası' : 'Deniz yolu'}</dt><dd>{id === here.islandId ? 'Buradasın' : !own && voyageDuration > 0 ? clock(voyageDuration) : '~' + clock(travel)}</dd></div>
        <div><dt>{plots ? 'Koloni yuvası' : 'Yerleşim'}</dt><dd>{plots ? `${plots.vacant}/${plots.total} boş` : own ? own.name : rivals.length + ' rakip'}</dd></div>
      </dl>
      {plots && own && !context && <p className="map-inspection-context">{own.name} burada; bu adada ikinci şehir kuramazsın.</p>}
      {!own && <div className="atlas-colony" id="atlas-colony-requirements">
        {chooseSite ? <label className="atlas-site-picker">
          <span>Koloni yeri</span>
          <select aria-label="Koloni yeri" value={needsSite ? '' : coast?.id ?? ''} onChange={event => onChooseCoastalSite?.(event.target.value)}>
            <option value="" disabled>Yuva seç</option>
            {islandReservedSites(id).map(site => <option key={site.id} value={site.id}>{site.name}</option>)}
          </select>
        </label> : coast && <p>Yerleşim: <strong>{coast.name}</strong></p>}
        <p><strong>{colonyPalaceLevel(empire)}. koloni</strong> · Başkentte Saray {colonyPalaceLevel(empire)} gerekir.</p>
        {settlingHere ? <p>Erzak, sefer çıkışında başkentten ayrıldı.</p> : <p>Koloni bedeli: <strong>{colonyCost.gold} akçe, {colonyCost.wood} kereste</strong> (başkentten)</p>}
        {settlingHere && <p className="atlas-colony-next" role="status"><strong>Koloni gemileri yolda · {clock(Math.max(0, voyage.eta - now))} kaldı.</strong></p>}
        {!voyage && voyageDuration > 0 && <p>3 gemi varışa kadar ayrılır.</p>}
        {next && !settlingHere && <p className="atlas-colony-next"><strong>Sıradaki adım:</strong> {next}</p>}
        {!settlingHere && blockers.length > 0 && <ul className="atlas-warning">{blockers.map(reason => <li key={reason}>{reason}</li>)}</ul>}
      </div>}
      <div className="batch-row">
        {onViewIsland && <GameButton data-map-open-island variant={own?.id === here.id || blockers.length > 0 ? undefined : 'outline'} onClick={() => onViewIsland(id)}><Eye data-icon="inline-start" />Adayı gör</GameButton>}
        {own
          ? (own.id !== here.id || !!context) && <GameButton onClick={() => onSelectCity(own.id)}>Şehre git</GameButton>
          : <GameButton disabled={blockers.length > 0 || needsSite} aria-describedby="atlas-colony-requirements" onClick={() => {
            if (!needsSite) onColonize(id, coast?.id)
          }}>{settlingHere ? 'Gemi yolda' : voyageDuration > 0 ? 'Koloni seferine çık' : 'Koloni kur'}</GameButton>}
      </div>
      {layer !== 'base' && <section className="map-layer-summary" aria-label={layer === 'ownership' ? 'Ada sahipliği' : 'Ada diplomasisi'}>
        <h3>{layer === 'ownership' ? 'Ada sahipliği' : 'Ada diplomasisi'}</h3>
        {layer === 'ownership' && <p>{own ? `Senin şehrin: ${own.name}` : 'Bu adada şehrin yok.'} · 3 bağımsız yerleşim</p>}
        {rivals.length > 0 ? <ul>{rivals.map(r => {
          const status = mapDiplomacy(empire, r.id)
          return <li key={r.id}>{r.city}: <strong>{layer === 'ownership' ? 'Yapay rakip' : status.detail}</strong></li>
        })}</ul> : <p>Bu adada yapay rakip yok.</p>}
      </section>}
      {!own && <ColonyComparison empire={empire} island={island} />}
      {!own && !needsSite && <ColonyPreview island={island} coast={coast} />}
      {own ? <div className="map-resource-summary">
        <MapResourceReadout game={own.game} resource="forest" />
        <MapResourceReadout game={own.game} resource="mine" terrace={id === 'mercan'} />
      </div> : <p className="map-resources-locked">Kereste ve {island.specialty.toLocaleLowerCase('tr')} üretimi koloniyle açılır.</p>}
      <details className="wm-island-details">
        <summary>Ada ayrıntıları</summary>
        <ul className="wm-facts">
          <li><Crown className="size-4" />Harika: {MIRACLES[island.wonder].wonder} · [{island.x}:{island.y}]</li>
          {rivals.map(r => <li key={r.id}><span className="wm-dot wm-rival" />{r.city} · {r.ruler} · Sv. {rivalLevel(empire, r, now)} (yapay rakip){rivalWarLine(empire, r.id) ? ' · ⚔ ' + rivalWarLine(empire, r.id)!.split(' (')[0] : ''}</li>)}
          <li><Anchor className="size-4" />Üç bağımsız yerleşim: köy, korsan ini, asi kalesi</li>
          {id !== here.islandId && <li><KumSaatiArt className="size-4" />Deniz yolu hesabı: {here.name} şehrinden</li>}
        </ul>
      </details>
    </div>
  </BottomSheet>
}

function ColonyPreview({ island, coast }: {
  island: (typeof ISLANDS)[number]
  coast: ReturnType<typeof coastalSettlement>
}) {
  const [x, y] = coast?.at ?? islandLandmark(island.id, 'city')
  return <section className="colony-preview" aria-label="Koloni önizlemesi" data-colony-site={coast?.id ?? 'default'}>
    <div className="colony-preview-map" aria-hidden="true" data-island={island.id}>
      <img src={asset(`/images/game/islands/${island.id}.webp`)} alt="" />
      <i className="colony-preview-marker" style={{ left: `${x * 100}%`, top: `${y * 100}%` }} />
    </div>
    <div className="colony-preview-body">
      <h3>Koloni önizlemesi</h3>
      <strong>{coast?.name ?? 'Varsayılan şehir konumu'}</strong>
      <p>Başlangıç erzağı: {COLONY_START_RESOURCES.gold} akçe · {COLONY_START_RESOURCES.wood} kereste</p>
      <p>Koloni kaynağı: {island.specialty} ve kereste</p>
    </div>
  </section>
}
