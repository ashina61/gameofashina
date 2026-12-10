/**
 * Tempo simülasyonu tablosu: npx tsx tools/pace-sim.ts
 * Mantık ve hedefler: lib/game/pace.ts.
 */
import { PACE_TARGETS, dayReached, paceStudy, type Profile } from '../lib/game/pace'

const profiles: Profile[] = ['aktif', 'gunde3', 'gunde1']
const study = Object.fromEntries(profiles.map(p => [p, paceStudy(p)])) as Record<Profile, ReturnType<typeof paceStudy>>
const curves = Object.fromEntries(profiles.map(p => [p, study[p].map(day => day.divan)])) as Record<Profile, number[]>
console.log('Gün | ' + profiles.join(' | '))
for (const d of [1, 2, 3, 5, 7, 10, 14, 21, 30]) console.log(`${String(d).padStart(3)} | ${profiles.map(p => String(curves[p][d - 1]).padStart(5)).join(' | ')}`)
console.log('\nHedefe ulaşma günü (hedef ±%20):')
for (const t of PACE_TARGETS) console.log(`Divanhane ${t.level} → hedef ${t.day}. gün · ${profiles.map(p => `${p}: ${dayReached(curves[p], t.level) ?? 'yok'}`).join(' · ')}`)


console.log('\n30. gün görünümü (saat kaybı: Ambar sınırından dolayı işlenmeyen toplam süre):')
for (const p of profiles) {
  const day = study[p][29]
  console.log(`${p}: ${day.gold} akçe · ${day.wood} kereste · ${day.hoursUncredited.toFixed(1)} sa çevrimdışı üretim dışı · Divanhane: ${day.divanBlock ?? 'yükseltilebilir'}`)
}
