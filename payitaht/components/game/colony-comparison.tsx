'use client'

import { useState } from 'react'
import { activeCity, nextColonyCost, COLONY_SHIPS, type Empire } from '@/lib/game/empire'
import { ISLANDS, type IslandId } from '@/lib/game/islands'
import { coastalPlotCounts } from '@/lib/game/island-geography'
import { seaTravelMs } from '@/lib/game/expeditions'

type Island = (typeof ISLANDS)[number]

const duration = (ms: number) => {
  const mins = Math.round(ms / 60_000)
  return mins >= 60 ? `${Math.floor(mins / 60)} sa ${mins % 60} dk` : `${mins} dk`
}
const site = (id: IslandId) => {
  const plots = coastalPlotCounts(id, false)
  return plots ? `${plots.vacant} boş kıyı yuvası` : 'Varsayılan şehir yeri'
}

/** Decision aid only: the parent keeps the actual island, plot and founding controls. */
export function ColonyComparison({ empire, island }: { empire: Empire; island: Island }) {
  const [otherId, setOtherId] = useState('')
  const from = activeCity(empire)
  const candidates = ISLANDS
    .filter(i => i.id !== island.id && !empire.cities.some(c => c.islandId === i.id))
    .map(i => ({ ...i, travel: seaTravelMs(from.islandId, i.id, from.game) }))
    .sort((a, b) => a.travel - b.travel)
  if (!candidates.length) return null
  const other = candidates.find(i => i.id === otherId)
  const currentTravel = seaTravelMs(from.islandId, island.id, from.game)
  const price = nextColonyCost(empire)
  return <details className="wm-colony-compare">
    <summary>Koloni yerlerini karşılaştır</summary>
    <div className="wm-colony-compare-body">
      <label className="atlas-site-picker">
        <span>İkinci ada</span>
        <select aria-label="Karşılaştırılacak ada" value={other?.id ?? ''} onChange={e => setOtherId(e.target.value)}>
          <option value="">Aday seç</option>
          {candidates.map(i => <option key={i.id} value={i.id}>{i.name} · {i.specialty}</option>)}
        </select>
      </label>
      {other && <>
        <table aria-label="Koloni adayları">
          <thead><tr><td /><th scope="col">{island.name}</th><th scope="col">{other.name}</th></tr></thead>
          <tbody>
            <tr><th scope="row">Özel kaynak</th><td>{island.specialty}</td><td>{other.specialty}</td></tr>
            <tr><th scope="row">Deniz yolu</th><td>~{duration(currentTravel)}</td><td>~{duration(other.travel)}</td></tr>
            <tr><th scope="row">Şehir yeri</th><td>{site(island.id)}</td><td>{site(other.id)}</td></tr>
          </tbody>
        </table>
        <p>Deniz yolu {from.name} şehrinden hesaplanır. İki adada da kereste üretilir.</p>
        <p><strong>İki adada aynı kurulum bedeli:</strong> {price.gold} akçe ve {price.wood} kereste (başkentten). {COLONY_SHIPS} boş ticaret gemisi gerekir.</p>
      </>}
    </div>
  </details>
}
