'use client'
import { cost, divanSupplyBlocker, type Command, type Game } from '@/lib/game/engine'
import { materialForecast } from '@/lib/game/material-forecast'
import { Box } from './building-page'
import { GameButton } from './game-button'

const num = (n: number) => Math.floor(n).toLocaleString('tr-TR')

/** A focused path from Divanhane. Opening the quote never executes a trade. */
export function MarbleMerchant({ game, onCommand }: { game: Game; onCommand: (c: Command) => void }) {
  const blocker = divanSupplyBlocker(game)
  if (blocker) return <Box title="Divanhane’ye mermer"><p className="commerce-note">{blocker}</p></Box>
  const f = materialForecast(game, 'divan', 'mermer')
  const canBuy = game.buildings.carsi > 0 && f.fits && f.affordable > 0
  return <Box title="Divanhane’ye mermer">
    <p className="commerce-note">{f.missing ? `${num(f.missing)} mermer eksik.` : 'Yükseltme için gerekli mermer hazır.'}</p>
    {game.buildings.carsi < 1 ? <p className="commerce-note">Önce Çarşı kur.</p> : !f.fits ? <p className="commerce-note">Yükseltmenin mermeri için önce Ambar’ı geliştir.</p> : f.missing > 0 && <>
      <p className="commerce-note">Divanhane için {num(cost(game, 'divan').gold)} akçe ayrılır. Yalnız düğmeye bastığında bir parti alınır.</p>
      {canBuy ? <GameButton onClick={() => onCommand({ type: 'trade', id: 'mermer', side: 'buy', amount: f.affordable, reserveDivan: true })}>
        {num(f.affordable)} mermer al · {num(f.batchCost)} akçe
      </GameButton> : <p className="commerce-note">Artan akçe bu alıma yetmiyor.</p>}
    </>}
  </Box>
}
