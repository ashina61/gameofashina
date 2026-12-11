'use client'

/**
 * ALT ÇEKMECE (V2 Faz 1.6) — haritada seçilen şeyin bilgisi tam sayfa yerine
 * alttan açılır; harita arkada görünür kalır. Tutamaçtan ya da başlıktan
 * aşağı çekince (90 px) ya da arka plana dokununca kapanır. Escape de kapatır.
 * modeless: arka perde yok; harita çekmece açıkken de kaydırılıp dokunulur.
 */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

export function BottomSheet({ label, onClose, children, modeless = false, mapFocus = false, mapFocusOrigin, className = '' }: { label: string; onClose: () => void; children: ReactNode; modeless?: boolean; mapFocus?: boolean; mapFocusOrigin?: HTMLElement | SVGElement | null; className?: string }) {
  const [drag, setDrag] = useState(0)
  const start = useRef<number | null>(null)
  const sheet = useRef<HTMLDivElement>(null)
  // Move keyboard focus into a map inspector without moving its scrollable map.
  // Touch keeps its existing modeless interaction.
  useEffect(() => {
    const from = mapFocusOrigin ?? document.activeElement
    const panel = sheet.current
    if (!mapFocus || !panel || !(from instanceof HTMLElement || from instanceof SVGElement) ||
      (!mapFocusOrigin && !from.matches('.map-viewport [aria-haspopup="dialog"]:focus-visible'))) return
    const frame = requestAnimationFrame(() => panel.querySelector<HTMLElement>('.bp-close')?.focus({ preventScroll: true }))
    return () => {
      cancelAnimationFrame(frame)
      requestAnimationFrame(() => {
        if (from.isConnected && document.activeElement === document.body &&
          !document.querySelector('[data-map-focus="true"]')) from.focus({ preventScroll: true })
      })
    }
  }, [mapFocus, mapFocusOrigin])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const dialogs = document.querySelectorAll('.bp[role="dialog"]')
      if (!mapFocus || dialogs[dialogs.length - 1] === sheet.current) onClose()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose, mapFocus])
  const down = (e: PointerEvent<HTMLDivElement>) => {
    // Yalnız tutamaç/başlık şeridinden sürüklenir; içerideki düğmeler etkilenmez.
    const t = e.target as HTMLElement
    if (!t.closest('.sheet-handle, .bp-bar') || t.closest('button, a, input, select, textarea')) return
    start.current = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)) }
  const up = () => {
    if (start.current === null) return
    start.current = null
    if (drag > 90) onClose()
    else setDrag(0)
  }
  return <>
    {!modeless && <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />}
    <div ref={sheet} data-map-focus={mapFocus || undefined} className={`bp bp-sheet ${modeless ? 'is-modeless' : ''} ${className}`} role="dialog" aria-modal={!modeless} aria-label={label}
      style={drag ? { transform: `translateY(${drag}px)`, transition: 'none' } : undefined}>
      <div className="sheet-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span className="sheet-handle" aria-hidden="true" />
        {children}
      </div>
    </div>
  </>
}
