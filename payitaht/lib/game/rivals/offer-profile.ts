import type { Good } from '../engine'
import type { RivalStyle, TreatyId } from './core'

type OfferProfile = {
  treaties: readonly TreatyId[]
  buyChance: number
  goods: readonly Good[]
  greeting: string
}
export const OFFER_PROFILES: Record<RivalStyle, OfferProfile> = {
  tuccar: { treaties: ['ticaret','baris','kultur'], buyChance:.65, goods:[], greeting:'Pazarımız düzenli işlesin. Dostluğumuzu ticaretle güçlendirebiliriz.' },
  alim: { treaties: ['kultur','baris','ticaret'], buyChance:.30, goods:['kristal'], greeting:'Bilgi ve sanat paylaşıldıkça şehirler zenginleşir.' },
  denizci: { treaties: ['ticaret','baris','kultur'], buyChance:.80, goods:['wood'], greeting:'İki liman arasında güvenilir bir deniz yolu kuralım.' },
  savasci: { treaties: ['baris','ticaret','kultur'], buyChance:1, goods:['kukurt','wood'], greeting:'Hudutlar açıkça belli olsun; aramızdaki söze bir mühür basalım.' },
}

/** Only prefer goods which already satisfy the market's stock/shortage bounds. */
export function preferredOfferGood(style: RivalStyle, offered: readonly Good[]) {
  return OFFER_PROFILES[style].goods.find(good=>offered.includes(good))
}
