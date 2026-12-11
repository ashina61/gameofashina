'use client'

import { isAlly, peek, TREATIES } from '@/lib/game/rivals'
import type { Empire } from '@/lib/game/empire'

export type MapLayer = 'base' | 'ownership' | 'diplomacy'

export function MapLayerControl({ value, onChange }: { value: MapLayer; onChange: (value: MapLayer) => void }) {
  return <label className="map-layer-tools">
    <span>Katman</span>
    <select value={value} onChange={e => onChange(e.target.value as MapLayer)} aria-label="Harita katmanı">
      <option value="base">Normal</option>
      <option value="ownership">Sahiplik</option>
      <option value="diplomacy">Diplomasi</option>
    </select>
  </label>
}

export function mapDiplomacy(empire: Empire, id: string) {
  const state = peek(empire, id)
  const allied = isAlly(empire, id)
  const peace = state.treaties.includes('baris')
  const tone = allied || peace || state.relation > 0 ? 'friendly' : state.relation < 0 ? 'tense' : 'neutral'
  const summary = allied ? 'Müttefik' : peace ? 'Barış' : state.relation > 0 ? 'Olumlu' : state.relation < 0 ? 'Gergin' : 'Nötr'
  const treaties = state.treaties.filter(treaty => !(peace && !allied && treaty === 'baris')).map(treaty => TREATIES[treaty].name)
  return { tone, summary, detail: [peace && !allied ? TREATIES.baris.name : summary, ...treaties].join(' · ') }
}
