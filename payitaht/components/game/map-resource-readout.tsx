import { usesStandardPace } from '@/lib/game/core/standard-pace'
import { capacity, forestCapacity, forestProduction, formatNumber, formatRate, LUXURY_NAMES, luxuryProduction, mineCapacity, type Game } from '@/lib/game/engine'

export type MapResource = 'mine' | 'forest'

export function MapResourceReadout({ game, resource, terrace = false }: { game: Game; resource: MapResource; terrace?: boolean }) {
  const standard = usesStandardPace(game)
  const forest = resource === 'forest'
  const specialty = game.mine.specialty
  const stock = forest ? game.resources.wood : game.luxury[specialty]
  const storage = capacity(game)
  const workers = forest ? game.forest.workers : game.mine.miners
  const slots = forest ? forestCapacity(game) : mineCapacity(game)
  const rate = forest ? forestProduction(game) : luxuryProduction(game)[specialty]
  const label = forest ? 'Orman · Kereste' : terrace ? 'Teras · Kahve' : `Maden · ${LUXURY_NAMES[specialty]}`
  return <section className="map-resource-readout" aria-label={label}>
    <h3>{label}</h3>
    <dl>
      <div><dt>{forest ? 'Temel üretim' : 'Brüt üretim'}</dt><dd>{formatRate(rate * (standard ? 60 : 1))} / {standard ? 'saat' : 'dk'}</dd></div>
      <div><dt>İşçi / sınır</dt><dd>{workers} / {slots}</dd></div>
      <div><dt>Ambar / sınır</dt><dd>{formatNumber(stock)} / {formatNumber(storage)}</dd></div>
    </dl>
    {stock >= storage && <small>Ambar dolu</small>}
  </section>
}
