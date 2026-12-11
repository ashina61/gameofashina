'use client'
import { displayRateBasis, usesStandardPace } from '@/lib/game/core/standard-pace'
import { forestDonationQuote } from '@/lib/game/core/types'
import { localWorkshopQuote } from '@/lib/game/island-specialization'
import { cityBuildingImage } from '@/lib/game/city-map/building-art-catalogue'

import { useState, type ReactNode } from 'react'
import { asset } from '@/lib/asset'
import { BUILDINGS, durationText, FOREST_MAX_LEVEL, MINE_MAX_LEVEL, LUXURY_IDS, LUXURY_NAMES, forestCapacity, forestProduction, forestUpgradeCost, mineCapacity, mineUpgradeCost, luxuryProduction, idleWorkers, capacity, formatRate, merchantBuyPrice, merchantSellPrice, merchantLimit, type Game, type Command, type Luxury, type BuildingId } from '@/lib/game/engine'
import { Box } from './building-page'
import { CourtTabs } from './court-kit'
import { PageDetails, PageSheet } from './mobile-page'
import { WorkforceSlider } from './workforce'
import { GameButton } from './game-button'
import { MapResourceReadout } from './map-resource-readout'
import { KeresteArt } from './resource-art'
import { luxuryIcons } from './game-widgets'
import { TreePine, Pickaxe, Sprout, Hammer } from './ui-art'

const num = (n: number) => Math.floor(n).toLocaleString('tr-TR')

function Donation({ game, forest, coffee, onDonate }: { game: Game; forest: boolean; coffee: boolean; onDonate: (amount: number) => void }) {
  const [gift, setGift] = useState(500)
  const site = forest ? game.forest : game.mine
  const max = forest ? FOREST_MAX_LEVEL : MINE_MAX_LEVEL
  const need = forest ? forestUpgradeCost(site.level, game) : mineUpgradeCost(site.level)
  const projected = forest ? { ...game, forest: { ...game.forest, level: site.level + 1 } } : { ...game, mine: { ...game.mine, level: site.level + 1 } }
  const standardForest = forest && usesStandardPace(game)
  const donation = forest ? forestDonationQuote(game, gift) : gift
  const finishing = standardForest && game.forest.upgradeEnd !== undefined ? game.forest.upgradeEnd : null
  const slots = forest ? forestCapacity(projected) : mineCapacity(projected)
  return <Box title={forest ? 'Ormanı büyüt' : coffee ? 'Kahve terasını genişlet' : 'Madeni genişlet'}>
    {site.level >= max ? <p>En yüksek seviye · {max}. Bağış tamamlandı.</p> : <>
      <p><b>{site.level + 1}. seviye</b>{finishing !== null ? ` · ${durationText(Math.max(0, Math.ceil((finishing - game.updatedAt) / 1000)))} kaldı` : ' için toplanan kereste'}</p>
      {finishing === null && <div className="island-donation-progress"><b>{num(site.wood)} / {num(need)}</b><span role="progressbar" aria-label="Toplanan kereste" aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.min(need, site.wood)}><i style={{ width: `${Math.min(100, site.wood / need * 100)}%` }} /></span></div>}
      <p>{finishing === null && `${num(Math.max(0, need - site.wood))} kereste daha gerekli. `}Yeni kapasite: <b>{slots} {forest ? 'oduncu' : coffee ? 'işçi' : 'madenci'}</b>.</p>
      <div className="island-gifts" role="group" aria-label="Kereste bağış miktarı">{(forest ? (standardForest ? [100, 500, 1000] : [250, 500, 1000]) : [100, 500, 2000]).map(n => <button key={n} type="button" aria-pressed={gift === n} onClick={() => setGift(n)}>{num(n)}</button>)}</div>
      <GameButton className="island-donate" disabled={donation === 0 || game.resources.wood < donation} onClick={() => onDonate(donation)}><KeresteArt aria-hidden="true" />{donation === 0 ? 'Kalan kademeler karşılandı' : `${num(donation)} kereste bağışla`}</GameButton>
      {game.resources.wood < donation && <p className="requirement">Bağış için {num(donation - game.resources.wood)} kereste daha gerekli.</p>}
      {finishing !== null && site.wood > 0 && <p>Sıradaki geliştirmeye ayrılan: {num(site.wood)} kereste.</p>}
      <p className="fine-print">{standardForest ? 'Gerekli kereste toplandığında orman geliştirmesi başlar. Artan bağış sonraki seviyeye ayrılır.' : 'Eşik tamamlanınca seviye hemen yükselir. Fazla bağış sonraki seviyeye aktarılır; son seviyede artan kereste ambarına döner.'}</p>
    </>}
  </Box>
}

function WorkshopReadout({ game, onOpen }: { game: Game; onOpen: (id: BuildingId) => void }) {
  const quote = localWorkshopQuote(game)
  if (!quote) return null
  const { id, resource, level, current, next, workers, currentBenefit, nextBenefit, blocker } = quote
  const basis = displayRateBasis(game)
  const qty = (perMinute: number) => {
    const n = perMinute * basis.factor
    return n > 0 && n < .01 ? '<0,01' : n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
  }
  const name = BUILDINGS[id].name
  const label = LUXURY_NAMES[resource].toLocaleLowerCase('tr-TR')
  const stockFull = game.luxury[resource] >= capacity(game)
  return <PageDetails title={`Yerel atölye · ${name}`} className="island-workshop">
    <section aria-label={`Yerel atölye: ${name}`}>
      <div className="island-workshop-heading"><img src={cityBuildingImage(id, Math.max(1, level))} alt="" width={56} height={48} />
        <div><strong>{name}</strong><p>{level ? `Seviye ${level}` : 'Henüz kurulmadı'} · Yerel {label}</p></div>
      </div>
      <p>Yalnız bu doğal kaynağı üreten şehirde kurulabilir. Ambara getirilen mal bu şartı karşılamaz.</p>
      {workers === 0 ? <p>Görevli işçi yok; şu anda üretim katkısı yok.</p> : <>
        <dl className="island-facts">
          <div><dt>Atölyenin bugünkü katkısı</dt><dd data-workshop="current-benefit">{qty(currentBenefit)} {label}/{basis.unit}</dd></div>
          {next !== null && nextBenefit !== null && <>
            <div><dt>Sıradaki kademe · brüt üretim</dt><dd data-workshop="projection">{qty(current)} → {qty(next)} / {basis.unit}</dd></div>
            <div><dt>Ek üretim</dt><dd data-workshop="next-benefit">+{qty(nextBenefit)} {label}/{basis.unit}</dd></div>
          </>}
        </dl>
        <p>{stockFull ? 'Ambar dolu; boş yer açılana kadar ek üretim stoka girmez.' : resource === 'kahve' ? 'Aynı işçilerle, kahve ikramı düşülmeden önceki üretim.' : 'Hesap, mevcut işçi sayısı ve şehir koşullarıyla yapılır.'}</p>
      </>}
      {blocker && <p className="requirement">{blocker}</p>}
      {next === null && <p>Atölye en yüksek seviyede.</p>}
      <GameButton className="island-workshop-open" onClick={() => onOpen(id)}>Atölyeyi incele</GameButton>
    </section>
  </PageDetails>
}

function SiteRegister({ game, forest, coffee = false, onWorkers, onDonate, workshop, children }: { game: Game; forest: boolean; coffee?: boolean; onWorkers: (n: number) => void; onDonate: (n: number) => void; workshop?: ReactNode; children?: ReactNode }) {
  const [tab, setTab] = useState<'production' | 'development'>('production')
  const basis = displayRateBasis(game)
  const site = forest ? game.forest : game.mine
  const cap = forest ? forestCapacity(game) : mineCapacity(game)
  const workers = forest ? game.forest.workers : game.mine.miners
  const label = forest ? 'Oduncu' : coffee ? 'Kahve işçisi' : 'Madenci'
  const name = forest ? 'Ada ormanı' : coffee ? 'Kahve terası' : `${LUXURY_NAMES[game.mine.specialty]} madeni`
  const good = forest ? game.resources.wood : game.luxury[game.mine.specialty]
  const amount = (n: number) => forest ? forestProduction({ ...game, forest: { ...game.forest, workers: n } }) : luxuryProduction({ ...game, mine: { ...game.mine, miners: n } })[game.mine.specialty]
  const Icon = forest ? KeresteArt : luxuryIcons[game.mine.specialty]
  return <div className="island-register">
    <CourtTabs items={[{ id: 'production', label: 'Üretim', Icon: forest ? TreePine : coffee ? Sprout : Pickaxe }, { id: 'development', label: 'Gelişim', Icon: Hammer }]} value={tab} onChange={setTab} label={`${name} defteri`}>
      {tab === 'production' ? <><PageSheet title={name} detail={`Seviye ${site.level} · ${workers}/${cap} görevli`}>

        <MapResourceReadout game={game} resource={forest ? 'forest' : 'mine'} terrace={coffee} />
        {good >= capacity(game) && <p className="requirement">Ambar dolu. Kaynağı kullan veya depolama kapasitesini artır.</p>}
        <WorkforceSlider compact label={label} figure={forest ? 'oduncu' : coffee ? 'halk' : 'madenci'} value={workers} cap={cap} idle={idleWorkers(game)} preview={n => ({ amount: amount(n), icon: <Icon className="workforce-icon" />, text: <><b>{formatRate(amount(n) * basis.factor)}</b> {forest ? 'kereste' : LUXURY_NAMES[game.mine.specialty].toLocaleLowerCase('tr')}/{basis.unit}</> })} onCommit={onWorkers} commitLabel={n => n === 0 ? (forest ? 'Oduncuları geri çağır' : coffee ? 'İşçileri geri çağır' : 'Madencileri geri çağır') : `${n} ${forest ? 'oduncu' : coffee ? 'işçi' : 'madenci'} ata`} />
      </PageSheet>{workshop}<PageDetails title="Üretim hesabı ve işletme"><dl className="island-facts"><div><dt>Görevli / kapasite</dt><dd>{workers} / {cap}</dd></div><div><dt>Şehre gelen üretim</dt><dd>{formatRate(amount(workers) * basis.factor)} / {basis.unit}</dd></div><div><dt>Ambar stoğu</dt><dd>{num(good)} / {num(capacity(game))}</dd></div></dl><p>{basis.unit === 'saat' ? (forest ? 'Her oduncu şehir çarpanlarından önce saatte 1 kereste keser.' : coffee ? 'Her işçi çarpanlardan önce saatte 1 kahve toplar.' : 'Her madenci çarpanlardan önce saatte 1 birim üretir.') : (forest ? 'Her oduncu şehir çarpanlarından önce dakikada 4 kereste keser.' : coffee ? 'Her işçi çarpanlardan önce dakikada 3 kahve toplar.' : 'Her madenci çarpanlardan önce dakikada 3 birim üretir.')} Sayıyı değiştirdiğinde önce üretim önizlemesi görünür. Atama düğmesine basınca üretim değişir.</p><figure className="academy-banner"><img src={asset(`/images/game/ui/island/${forest ? 'forest' : game.mine.specialty === 'mermer' ? 'mine' : `mine-${game.mine.specialty}`}.webp`)} alt="" width={960} height={320} /></figure></PageDetails>{!forest && children}</> : <><Donation game={game} forest={forest} coffee={coffee} onDonate={onDonate} /><Box title="Ada emeği"><p>Şehirdeki boş halkı bu kaynağa ayırabilirsin. Kapasite ve boş halk, atayabileceğin işçi sayısını sınırlar.</p><p>{game.research.includes('yardim_eli') ? 'Yardım Eli araştırması kapasiteyi %25 artırıyor.' : 'Yardım Eli araştırması kapasiteyi %25 artırır.'}</p><p>Üretim önizlemesi mevcut şehir çarpanlarını içerir. Bağış yalnız bu şehrin kaynak işletmesini geliştirir.</p></Box></>}
    </CourtTabs>
  </div>
}

export function ForestPanel({ game, onCommand }: { game: Game; onCommand: (c: Command) => void }) {
  return <SiteRegister game={game} forest onWorkers={value => onCommand({ type: 'foresters', value })} onDonate={amount => onCommand({ type: 'forestDonate', amount })} />
}

export function IslandPanel({ game, islandName, coffee = false, onMiners, onDonate, onTrade, onWorkshop, children }: { game: Game; islandName: string; coffee?: boolean; onMiners: (n: number) => void; onDonate: (n: number) => void; onTrade: (id: Luxury, side: 'buy' | 'sell', n: number) => void; onWorkshop: (id: BuildingId) => void; children?: ReactNode }) {
  const [lot, setLot] = useState(50)
  const batch = Math.min(lot, merchantLimit(game))
  return <SiteRegister game={game} forest={false} coffee={coffee} onWorkers={onMiners} onDonate={onDonate} workshop={<WorkshopReadout game={game} onOpen={onWorkshop} />}>
    <details className="island-ledger"><summary>{islandName} · Lüks ambarı</summary><dl className="island-facts">{LUXURY_IDS.map(id => <div key={id}><dt>{LUXURY_NAMES[id]}{id === game.mine.specialty ? ' · ada kaynağı' : ''}</dt><dd>{num(game.luxury[id])}</dd></div>)}</dl><p>Kahve ikramlarda, mermer yapılarda, kristal ilim ve kültürde, kükürt top ve gemilerde kullanılır.</p></details>
    <details className="island-ledger"><summary>Çarşı tüccarı</summary>{game.buildings.carsi < 1 ? <p>Önce Çarşı kur.</p> : <><p>Alış {merchantBuyPrice(game)} akçe · satış {merchantSellPrice(game)} akçe. Tek işlem sınırı: {merchantLimit(game)} birim.</p><div className="island-gifts" role="group" aria-label="Tüccar parti miktarı">{[10, 50, 150].filter(n => n <= merchantLimit(game)).map(n => <button key={n} type="button" aria-pressed={lot === n} onClick={() => setLot(n)}>{n}</button>)}</div><p>İşlem miktarı: {batch} birim.</p>{LUXURY_IDS.map(id => <div key={id} className="island-trade"><h3>{LUXURY_NAMES[id]}</h3><div><GameButton disabled={game.resources.gold < Math.ceil(batch * merchantBuyPrice(game))} onClick={() => onTrade(id, 'buy', batch)}>Al · {num(Math.ceil(batch * merchantBuyPrice(game)))} akçe</GameButton><GameButton disabled={game.luxury[id] < batch} onClick={() => onTrade(id, 'sell', batch)}>Sat · {num(Math.floor(batch * merchantSellPrice(game)))} akçe</GameButton></div></div>)}</>}</details>
    <details className="island-ledger"><summary>Adanın harikası</summary>{children}</details>
  </SiteRegister>
}
