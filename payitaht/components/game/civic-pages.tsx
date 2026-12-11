'use client'
import { displayRateBasis } from '@/lib/game/core/standard-pace'
import { useState } from 'react'
import { asset } from '@/lib/asset'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'
import { BUILDINGS, BUILDING_IDS, WORKER_IDS, RESOURCE_NAMES, rates, workerCapacity, idleWorkers, population, maxPopulation, housing, contentment, growthRate, unhousedByUnrest, soldiers, cityDefense, tradeCapacity, formatRate, type Game, type BuildingId, type WorkerId, type Luxury } from '@/lib/game/engine'
import { activeCity, capitalId, capitalCity, MAX_CITIES, ISLANDS, CARGO_IDS, CARGO_NAMES, moveCapital, abandonCity, shipmentReason, shipmentTiming, type Cargo, type Empire } from '@/lib/game/empire'
import { cargoPlan } from '@/lib/game/cargo-plan'
import { idleMerchants, shipCargo } from '@/lib/game/expeditions'
import { CourtTabs, CourtProgress } from './court-kit'
import { GameButton } from './game-button'
import { WorkforceSlider, type Figure } from './workforce'
import { resourceIcons } from './game-widgets'
import { UserRound, HeartHandshake, Landmark, Ship, Crown, ChevronRight } from './ui-art'
import type { Run } from './world-panels'
import { t } from '@/lib/i18n/tr'
import { PageDetails } from './mobile-page'

const JOBS: Record<WorkerId, { name: string; figure: Figure; res: 'gold' | 'wood' | 'knowledge' }> = {
  kereste: { name: 'Oduncular', figure: 'oduncu', res: 'wood' },
  medrese: { name: 'Âlimler', figure: 'alim', res: 'knowledge' },
  carsi: { name: 'Esnaf', figure: 'esnaf', res: 'gold' },
}
function Scene({ image, title, detail }: { image: string; title: string; detail: string }) {
  return <figure className="academy-banner"><img src={asset(`/images/game/terrain/${image}.webp`)} width={960} height={480} alt="" /><figcaption>{detail} · {title}</figcaption></figure>
}
function Stats({ items }: { items: { label: string; value: number | string }[] }) {
  return <dl className="civic-stats">{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{typeof item.value === 'number' ? Math.floor(item.value).toLocaleString('tr-TR') : item.value}</dd></div>)}</dl>
}
function BuildingLink({ game, id, onOpen }: { game: Game; id: BuildingId; onOpen: (id: BuildingId) => void }) {
  return <button type="button" className="civic-building" onClick={() => onOpen(id)}><img src={cityBuildingImage(id, game.buildings[id])} width={72} height={72} alt="" /><span><strong>{BUILDINGS[id].name}</strong><small>{game.buildings[id] ? `Seviye ${game.buildings[id]}` : 'Henüz kurulmadı'}</small></span><ChevronRight aria-hidden="true" /></button>
}
export function PeoplePage({ game, cityName, onAssign, onBuilding, onForest, onIsland }: {
  game: Game; cityName: string; onAssign: (id: WorkerId, n: number) => void; onBuilding: (id: BuildingId) => void; onForest: () => void; onIsland: () => void
}) {
  const [tab, setTab] = useState<'work' | 'life'>('work'), [job, setJob] = useState<WorkerId>('kereste')
  const basis = displayRateBasis(game)
  const selected = JOBS[job], cap = workerCapacity(game, job), Icon = resourceIcons[selected.res]
  return <div className="civic-page people-page">
    <CourtTabs items={[{ id: 'work', label: 'İşgücü', Icon: UserRound, art: '/images/game/icons/res-nufus.webp' }, { id: 'life', label: 'Yaşam', Icon: HeartHandshake, art: '/images/game/icons/res-huzur.webp' }]} value={tab} onChange={setTab} label="Halk yönetimi">
      {tab === 'work' ? <><div className="civic-jobs" role="group" aria-label="Meslek seçimi">{WORKER_IDS.map(id => <button key={id} type="button" aria-pressed={job === id} onClick={() => setJob(id)}><img src={cityBuildingImage(id, game.buildings[id])} width={64} height={64} alt="" /><strong>{JOBS[id].name}</strong><small>{game.workers[id]} kişi</small></button>)}</div>
        <section className="civic-section civic-work"><h3>{selected.name} ataması · {game.buildings[job]}. seviye</h3>
          {cap ? <WorkforceSlider compact key={job} label={selected.name} figure={selected.figure} value={game.workers[job]} cap={cap} idle={idleWorkers(game)} onCommit={n => onAssign(job, n)} goldUnit={basis.unit} preview={n => { const projected = rates({ ...game, workers: { ...game.workers, [job]: n } }), v = projected[selected.res]; return { amount: v, gold: selected.res === 'gold' ? undefined : projected.gold * basis.factor, icon: <Icon className="workforce-icon" />, text: <><b>{formatRate(v * basis.factor)}</b> {RESOURCE_NAMES[selected.res]}/{basis.unit}</> } }}  /> : <><p>Bu meslek için önce {BUILDINGS[job].name} kurulmalı.</p><GameButton onClick={() => onBuilding(job)}>Yapıyı aç</GameButton></>}
        </section><PageDetails title="Atama, nüfus ve ada işleri"><p>Dağılımı dene, Onayla ile uygula. Boştaki halk kadar yeni görev verebilirsin.</p>{job === 'medrese' && <p className="civic-note">Âlimler ilim üretir ve akçe gideri oluşturur. Üretim önizlemesi mevcut araştırma etkilerini içerir.</p>}
        <section className="civic-section"><h3>Halk yoklaması</h3><Stats items={[{ label: 'Nüfus', value: population(game) }, { label: 'Boşta', value: idleWorkers(game) }, { label: 'Barınma', value: housing(game) }, { label: 'Huzur', value: contentment(game) }]} /></section><section className="civic-section"><h3>Ada üzerindeki işler</h3><div className="civic-actions"><GameButton variant="outline" onClick={onForest}>Orman · {game.forest.workers} işçi</GameButton><GameButton variant="outline" onClick={onIsland}>Maden · {game.mine.miners} işçi</GameButton></div><p className="civic-note">Ada işleri ve askerler de aynı şehir nüfusundan ayrılır.</p></section><Scene image="town-square" title="Şehrin yaşayan gücü" detail={cityName} /></PageDetails></> : <><section className="civic-section"><h3>Nüfus nasıl büyür?</h3><Stats items={[{ label: 'Nüfus', value: population(game) }, { label: 'Boşta', value: idleWorkers(game) }, { label: 'Barınma', value: housing(game) }, { label: 'Huzur', value: contentment(game) }]} /><p className="civic-note" role="status">{growthRate(game) > 0 ? `Nüfus ${basis.period} +${formatRate(growthRate(game) * basis.factor)} kişi büyüyor.` : 'Nüfus şu anda büyümüyor.'}</p></section><section className="civic-section"><h3>Şehir yaşamını geliştir</h3>{(['konut', 'hamam', 'kahvehane'] as const).map(id => <BuildingLink key={id} game={game} id={id} onOpen={onBuilding} />)}</section><PageDetails title="Nüfus ve huzur hesabı"><p>Şehir, barınma ve huzurdan küçük olan tavana kadar büyür. Mevcut nüfus sınırı <b>{maxPopulation(game)}</b> kişidir.</p><CourtProgress label="Barınma kullanımı" value={population(game)} need={housing(game)} /><CourtProgress label="Huzurun desteklediği nüfus" value={population(game)} need={contentment(game)} /><p className="civic-note" role="status">{growthRate(game) > 0 ? `Nüfus ${basis.period} +${formatRate(growthRate(game) * basis.factor)} kişi büyüyor.` : 'Nüfus şu anda büyümüyor.'}{unhousedByUnrest(game) > 0 && ` Huzursuzluk yüzünden ${unhousedByUnrest(game)} kişilik konak boş duruyor.`}</p></PageDetails></>}
    </CourtTabs>
  </div>
}
function cargoStock(game: Game, id: Cargo) { return id === 'gold' || id === 'wood' ? game.resources[id] : game.luxury[id as Luxury] }
export function SettlementsPage({ game, empire, onBuilding, onSelectCity, onCargo, onMap, run, initialTab = 'cities' }: {
  initialTab?: 'cities' | 'cargo' | 'rule'
  game: Game; empire: Empire; onBuilding: (id: BuildingId) => void; onSelectCity: (id: string) => void; onCargo: (id: string, resource: Cargo, n: number) => void; onMap?: () => void; run?: Run
}) {
  const [tab, setTab] = useState<'cities' | 'cargo' | 'rule'>(initialTab)
  const [target, setTarget] = useState(''), [resource, setResource] = useState<Cargo>('wood'), [amount, setAmount] = useState('100')
  const [confirm, setConfirm] = useState<'move' | 'abandon' | null>(null)
  const current = activeCity(empire), isCapital = current.id === capitalId(empire), other = empire.cities.filter(c => c.id !== current.id)
  const shipment = empire.shipments.find(s => s.from === current.id)
  const limit = Math.floor(Math.min(idleMerchants(empire) * shipCargo(game), tradeCapacity(game))), stock = Math.floor(cargoStock(game, resource)), quantity = Number(amount)
  const plan = target && tab === 'cargo' && !shipment ? cargoPlan(empire, target, resource) : null
  const format = (n: number) => n.toLocaleString('tr-TR')
  const reason = shipmentReason(empire, target, resource, quantity)
  const valid = !reason
  const timing = valid ? shipmentTiming(empire, target, quantity) : null
  const minutes = (ms: number) => Math.ceil(ms / 60_000)
  const route = timing?.loadingMs ? `yaklaşık ${minutes(timing.totalMs)} dk toplam (yükleme ${minutes(timing.loadingMs)} dk, seyir ${minutes(timing.sailingMs)} dk)` : `Yaklaşık ${minutes(timing?.totalMs ?? 0)} dk yolculuk`
  const loading = shipment?.loadedAt !== undefined && game.updatedAt < shipment.loadedAt
  return <div className="civic-page settlements-page">
    <CourtTabs items={[{ id: 'cities', label: 'Yerleşimler', Icon: Landmark, art: '/images/game/buildings/divan-painted-1-sm.webp' }, { id: 'cargo', label: 'Nakliye', Icon: Ship, art: '/images/game/ships/ship-a.webp' }, { id: 'rule', label: 'İdare', Icon: Crown, art: '/images/game/icons/res-yolsuzluk.webp' }]} value={tab} onChange={next => { setTab(next); setConfirm(null) }} label="Şehir yönetimi">
      {tab === 'cities' ? <><section className="civic-section"><div className="civic-heading"><h3>Şehirlerin</h3><span>{empire.cities.length} / {MAX_CITIES}</span></div>{empire.cities.map(city => <button type="button" key={city.id} className="civic-settlement" aria-current={city.id === current.id ? 'true' : undefined} onClick={() => onSelectCity(city.id)}><img src={cityBuildingImage('divan', city.game.buildings.divan)} width={110} height={110} alt="" /><span><small>{city.id === capitalId(empire) ? 'BAŞKENT' : 'KOLONİ'} · {ISLANDS.find(i => i.id === city.islandId)?.name}</small><strong>{city.name}</strong><span>{population(city.game)} halk · {soldiers(city.game)} asker</span><b>{city.id === current.id ? 'Şu an bu şehirdesin' : 'Şehre git ›'}</b></span></button>)}</section><section className="civic-section"><h3>Yeni kıyılara yerleş</h3><p>Saray yeni şehirlerin önünü açar. Dünya haritasında bir ada seçerek yerleşim şartlarını incele.</p><div className="civic-actions">{onMap && <GameButton onClick={onMap}>Dünya haritasını aç</GameButton>}<GameButton variant="outline" onClick={() => onBuilding('saray')}>Saraya git</GameButton></div></section></> : tab === 'cargo' ? <><section className="civic-section"><h3>{current.name} limanından nakliye</h3><Stats items={[{ label: 'Boş gemiler', value: idleMerchants(empire) }, { label: 'Yük sınırı', value: limit }]} />{shipment ? <div className="civic-callout"><h4>{loading ? 'Gemiler yükleniyor' : 'Gemiler seferde'}</h4><p>{empire.cities.find(c => c.id === shipment.to)?.name} yönüne {shipment.amount} {CARGO_NAMES[shipment.resource]}.</p><p>{Date.now() >= shipment.eta ? 'Varış limanında ambarın boşalmasını bekliyor.' : `Tahmini varış: ${new Date(shipment.eta).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`}</p></div> : other.length === 0 ? <div className="civic-callout"><h4>İkinci şehirle deniz yolu açılır</h4><p>Kaynaklarını şehirler arasında taşımak için önce başka bir adaya yerleş.</p>{onMap && <GameButton onClick={onMap}>Adaları keşfet</GameButton>}</div> : <form className="civic-cargo" onSubmit={event => { event.preventDefault(); if (valid) onCargo(target, resource, quantity) }}><label>Varış şehri<select value={target} onChange={e => setTarget(e.target.value)}><option value="">Şehir seç</option>{other.map(city => <option key={city.id} value={city.id}>{city.name}</option>)}</select></label><label>Taşınacak kaynak<select value={resource} onChange={e => setResource(e.target.value as Cargo)}>{CARGO_IDS.map(id => <option key={id} value={id}>{CARGO_NAMES[id]}</option>)}</select></label><label>Yük miktarı<input type="number" min={1} max={Math.min(stock, limit)} step={1} inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} /></label>{plan && <p id="cargo-room" className="civic-note" role="status">Varışta {format(plan.room)} boş yer · {format(plan.incoming)} yoldaki yük.{quantity > plan.uncommittedRoom && <> Yük limanda bekleyebilir.</>}</p>}
<p id="cargo-preview" className="civic-note" role="status">{reason ?? `${Math.ceil(quantity / Math.max(1, shipCargo(game)))} gemi · ${route}`}</p>
<div className="civic-actions"><GameButton type="submit" aria-describedby={plan ? 'cargo-preview cargo-room' : 'cargo-preview'} disabled={!valid}>Gemileri gönder</GameButton><GameButton type="button" variant="outline" disabled={!plan || plan.fit < 1} onClick={() => { if (plan?.fit) setAmount(String(plan.fit)) }}>Sığan yükü yaz</GameButton></div>
<p className="civic-note">Çıkış ambarı: {format(stock)} · Sefer sınırı: {format(Math.min(stock, limit))}.</p>
{plan && (plan.incoming > 0 || plan.missing > 0) && <div className="civic-callout" aria-label="Varış ambarı" role="region">
  <h4>Varış planı · {CARGO_NAMES[resource]}</h4>
  {plan.incoming > 0 && <p>Yoldaki yük de gelirse kalan yer: <b>{format(plan.uncommittedRoom)}</b>.</p>}
  {plan.missing > 0 && <p>Yoldaki yükten sonra Divanhane açığı: <b>{format(plan.missing)} {CARGO_NAMES[resource]}</b>.</p>}
  {plan.suggested > 0 && <GameButton type="button" variant="outline" onClick={() => setAmount(String(plan.suggested))}>Önerilen yükü yaz · {format(plan.suggested)}</GameButton>}
  {plan.suggested > 0 && plan.keep > 0 && <p>Öneri, çıkış şehrinin sıradaki Divanhane malzemesini ayırır.</p>}
</div>}</form>}<PageDetails title="Nakliye ve liman bilgisi"><p className="civic-note">Yük çıkışta ambarından alınır. Hedef ambar doluysa gemiler boş yer açılmasını bekler.</p><BuildingLink game={game} id="liman" onOpen={onBuilding} /></PageDetails></section>{empire.shipments.length > 0 && <section className="civic-section"><h3>Denizdeki yükler</h3>{empire.shipments.map(s => <p key={s.id}>{empire.cities.find(c => c.id === s.from)?.name} → {empire.cities.find(c => c.id === s.to)?.name}<br /><b>{s.amount} {CARGO_NAMES[s.resource]}</b></p>)}</section>}</> : <section className="civic-section"><span className="eyebrow">{isCapital ? 'BAŞKENT İDARESİ' : 'KOLONİ İDARESİ'}</span><h3>{current.name}</h3><Stats items={[{ label: 'Kurulu yapılar', value: BUILDING_IDS.filter(id => game.buildings[id] > 0).length }, { label: 'Savunma', value: cityDefense(game) }]} /><BuildingLink game={game} id="divan" onOpen={onBuilding} />{!isCapital && run && <><div className="civic-actions"><GameButton variant="outline" onClick={() => setConfirm('move')}>Başkenti buraya taşı</GameButton><GameButton variant="ghost" onClick={() => setConfirm('abandon')}>Şehri terk et</GameButton></div>{confirm && <section className="civic-callout" role="alertdialog" aria-label={`${current.name} için ${confirm === 'move' ? 'başkenti taşıma' : 'şehri terk etme'} onayı`}><h4>{current.name} {confirm === 'move' ? 'başkent olsun mu?' : 'terk edilsin mi?'}</h4><p>{confirm === 'move' ? `${capitalCity(empire).name} şehrindeki Saray yıkılır; burada Valilik kalkar ve 1. seviye Saray kurulur. Başkent günde bir kez taşınabilir.` : 'Şehir, binaları, ambarı ve buradaki ordu kaybolur. Ticaret gemileri ortak filoda kalır. Bu geri alınamaz.'}</p><div className="civic-actions"><GameButton variant="destructive" onClick={() => { const action = confirm; setConfirm(null); run(action === 'move' ? (e, t) => moveCapital(e, current.id, t) : (e, t) => abandonCity(e, current.id, t), action === 'move' ? 'Saray taşındı; yeni başkent ilan edildi.' : 'Şehir terk edildi.') }}>{confirm === 'move' ? 'Başkenti taşı' : 'Terk et'}</GameButton><GameButton variant="outline" onClick={() => setConfirm(null)}>{t.action.cancel}</GameButton></div></section>}</>}</section>}
    </CourtTabs>
    <PageDetails title="Yerleşim ve ada bilgisi"><Scene image="island-harbour" title="Adalardan bir devlet" detail={`${empire.cities.length} yerleşim · ${capitalCity(empire).name} başkenti`} /></PageDetails>
  </div>
}
