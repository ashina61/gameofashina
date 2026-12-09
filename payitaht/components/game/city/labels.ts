import * as Phaser from 'phaser'
import { canvasDpr } from '@/lib/render-dpr'
import { constructionCue, constructionHammer } from '@/lib/game/construction-cue'
import type { CityScene } from '../phaser-city'

/** Canvas yazıları için sayfanın başlık fontu (next/font değişkeninden). */
export function headingFont(scene: CityScene) {
  if (!scene.fontCache) {
    const css = typeof document !== 'undefined' ? getComputedStyle(document.body).getPropertyValue('--font-heading').trim() : ''
    const body = typeof document !== 'undefined' ? getComputedStyle(document.body).getPropertyValue('--font-body').trim() : ''
    scene.fontCache = { heading: css || 'Georgia, serif', body: body || 'system-ui, sans-serif' }
  }
  return scene.fontCache
}
/** Ikariam etiketi: kahverengi seviye dairesi + parşömen isim şeridi (vektör). */
export function makePaintedLabel(scene: CityScene, x: number, y: number, level: number, name: string, depth: number) {
  const f = scene.headingFont()
  const nameText = scene.add.text(57, 0, name, { fontFamily: f.heading, fontSize: '28px', color: '#fff0c5', fontStyle: '700' })
    .setOrigin(0, .5).setResolution(2)
  const w = Math.round(57 + nameText.width + 18)
  const g = scene.add.graphics()
  g.fillStyle(0x251d13, .94).fillRoundedRect(0, -26, w, 52, 9)
  g.lineStyle(2, 0xd5b56d, 1).strokeRoundedRect(0, -26, w, 52, 9)
  g.fillStyle(0x6c421e, 1).fillRoundedRect(4, -22, 43, 44, 7)
  const lvl = scene.add.text(25, 0, String(level), { fontFamily: f.heading, fontSize: '28px', color: '#ffe4a2', fontStyle: '800' })
    .setOrigin(.5, .5).setResolution(2)
  const c = scene.add.container(x, y, [g, nameText, lvl]).setData('labelWidth', w).setDepth(4e5 + depth / 1e4)
  scene.hudItems.push({ c, width: w, height: 56, css: 28, max: 3 })
  scene.fitHudItem(scene.hudItems[scene.hudItems.length - 1])
  return c
}
/** Yalnız seviye dairesi (sur kapısı): etiketin madalyonu, isim şeridi yok. */
export function makeLevelBadge(scene: CityScene, x: number, y: number, level: number, depth: number) {
  const f = scene.headingFont()
  const g = scene.add.graphics()
  g.fillStyle(0x2a170a, 0.35); g.fillCircle(64, 4, 58)
  g.fillStyle(0x5a3517, 1); g.fillCircle(60, 0, 56)
  g.lineStyle(7, 0xe2bd78, 1); g.strokeCircle(60, 0, 53)
  const t = scene.add.text(60, 2, String(level), { fontFamily: f.heading, fontSize: '58px', color: '#fbe9bb', fontStyle: '800' })
    .setOrigin(0.5, 0.5).setResolution(2)
  const c = scene.add.container(x, y, [g, t]).setDepth(4e5 + depth / 1e4)
  scene.hudItems.push({ c, width: 120, height: 120, css: 24, max: 4 }) // uzak görünümde de okunur
  scene.fitHudItem(scene.hudItems[scene.hudItems.length - 1])
  return c
}
export function fitHudItem(scene: CityScene, h: { c: Phaser.GameObjects.Container; width: number; height: number; css: number; max?: number }) {
  const dpr = canvasDpr()
  const zoom = scene.cameras.main.zoom || 1
  const s = Math.min(h.max ?? 0.6, (h.css * dpr) / zoom / h.height)
  h.c.setScale(s)
  // Konteyner sol kenardan kurulur; ortalamak için yarı genişlik kadar sola kayar.
  const baseX = h.c.getData('baseX') ?? h.c.x
  h.c.setData('baseX', baseX)
  h.c.x = baseX - (h.width * s) / 2
}
export type ConstructionTimer = {
  c: Phaser.GameObjects.Container; bar: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text
  hammer: Phaser.GameObjects.Graphics; scaffold?: Phaser.GameObjects.Image; start: number; end: number; percent: number
}

/** A live queue timer in the existing parchment badge; no additional scene layer. */
export function makeTimer(scene: CityScene, x: number, y: number, start: number, end: number, depth: number, scaffold?: Phaser.GameObjects.Image) {
  const f = scene.headingFont()
  const frame = scene.add.graphics()
  frame.fillStyle(0x2a170a, .35).fillRoundedRect(4, -40, 470, 84, 18)
  frame.fillStyle(0x5a3517).fillRoundedRect(0, -44, 470, 84, 18)
  frame.fillStyle(0xf3e3b6).fillRoundedRect(10, -34, 390, 64, 12)
  frame.fillStyle(0x6e4922).fillCircle(430, -2, 34)
  frame.lineStyle(5, 0xe2bd78).strokeCircle(430, -2, 32)
  frame.fillStyle(0xd6bb83).fillRoundedRect(26, 17, 358, 7, 3)
  const bar = scene.add.graphics()
  const text = scene.add.text(205, -7, '', { fontFamily: f.body, fontSize: '44px', color: '#2e1807', fontStyle: '800' })
    .setOrigin(.5, .5).setResolution(2)
  const hammer = scene.add.graphics({ x: 430, y: -1 })
  hammer.fillStyle(0xe9c780).fillRoundedRect(-14, -18, 28, 11, 2)
  hammer.fillStyle(0xb18851).fillRoundedRect(-3, -9, 6, 27, 2)
  hammer.fillStyle(0xffdf9a).fillRect(-11, -16, 22, 2)
  // Keep the whole badge readable above the night tint.
  const c = scene.add.container(x, y, [frame, bar, text, hammer]).setDepth(4e5 + depth / 1e4)
  scene.hudItems.push({ c, width: 478, height: 100, css: 25 })
  scene.fitHudItem(scene.hudItems[scene.hudItems.length - 1])
  const timer = { c, bar, text, hammer, scaffold, start, end, percent: -1 }
  scene.timers.push(timer)
  scene.paintTimer(timer)
  return c
}

export function paintTimer(t: ConstructionTimer, now: number, still: boolean) {
  if (!t.bar.active) return
  const cue = constructionCue(t.start, t.end, now)
  if (t.c.visible !== Boolean(cue)) t.c.setVisible(Boolean(cue))
  if (t.scaffold?.active && t.scaffold.visible !== Boolean(cue)) t.scaffold.setVisible(Boolean(cue))
  if (!cue) return
  if (t.percent !== cue.percent) {
    t.percent = cue.percent
    t.bar.clear()
    if (cue.percent > 0) t.bar.fillStyle(0x9a6325).fillRect(26, 17, 358 * cue.percent / 100, 7)
  }
  if (t.text.text !== cue.caption) {
    t.text.setText(cue.caption)
    t.text.setScale(Math.min(1, 352 / t.text.width))
  }
  const angle = constructionHammer(now - t.start, still)
  if (t.hammer.rotation !== angle) t.hammer.setRotation(angle)
}
