'use client'

import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { Minus, Plus } from './ui-art'

const MIN_ZOOM = .65, MAX_ZOOM = 3

export type MapCamera = { left: number; top: number; scale: number }
export type MapControls = { centerAt: (x: number, y: number) => void; camera: () => MapCamera }

/** Only the map artwork moves; controls and the surrounding game UI stay fixed. */
export function MapViewport({ children, width, height, fitWidth = false, fitContain = false, className = '', viewportRef, controlsRef, initialCamera, openingScale = 1 }: {
  children: ReactNode; width: number; height: number; fitWidth?: boolean; fitContain?: boolean
  className?: string; viewportRef?: RefObject<HTMLDivElement | null>; controlsRef?: RefObject<MapControls | null>; initialCamera?: MapCamera; openingScale?: number
}) {
  const localRef = useRef<HTMLDivElement>(null)
  const ref = viewportRef ?? localRef
  const spacer = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const zoom = useRef<(factor: number) => void>(() => {})
  const reset = useRef<() => void>(() => {})
  const zoomIn = useRef<HTMLButtonElement>(null), zoomOut = useRef<HTMLButtonElement>(null)
  const zoomReading = useRef<HTMLSpanElement>(null), zoomReadingId = useId()

  useEffect(() => {
    const el = ref.current!, space = spacer.current!, art = content.current!
    let scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, initialCamera?.scale ?? openingScale))
    let baseWidth = width, baseHeight = height, viewportWidth = 0, viewportHeight = 0, moved = false
    const points = new Map<number, { x: number; y: number }>()
    let last: { x: number; y: number; gap: number } | null = null
    let scrollFrame = 0
    let pending: MapCamera | null = null
    const cancelScroll = () => {
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      scrollFrame = 0
      pending = null
    }
    const placeScroll = (left: number, top: number) => {
      cancelScroll()
      const clamp = (value: number, extent: number, viewport: number) => Math.round(Math.max(0, Math.min(value, extent - viewport)))
      const target = { left: clamp(left, baseWidth * scale, el.clientWidth), top: clamp(top, baseHeight * scale, el.clientHeight), scale }
      const apply = (attempt: number) => {
        el.scrollLeft = target.left
        el.scrollTop = target.top
        if (attempt < 24 && (Math.abs(el.scrollLeft - target.left) > 1 || Math.abs(el.scrollTop - target.top) > 1)) {
          // DOM sizing can lag a mobile page transition. Retry only a
          // clamped position, and never fight a new user gesture.
          pending = target
          delete el.dataset.mapReady
          scrollFrame = requestAnimationFrame(() => apply(attempt + 1))
        } else {
          scrollFrame = 0
          pending = null
          el.dataset.mapReady = 'true'
        }
      }
      apply(0)
    }
    if (controlsRef) controlsRef.current = {
      centerAt: (x, y) => placeScroll(x * scale - el.clientWidth / 2, y * scale - el.clientHeight / 2),
      camera: () => pending ?? { left: el.scrollLeft, top: el.scrollTop, scale },
    }
    const draw = () => {
      space.style.width = `${baseWidth * scale}px`
      space.style.height = `${baseHeight * scale}px`
      art.style.width = `${baseWidth}px`
      art.style.height = `${baseHeight}px`
      art.style.transform = `scale(${scale})`
      el.dataset.mapScale = String(scale)
      if (zoomReading.current) zoomReading.current.textContent = `${Math.round(scale * 100)}%`
      if (zoomIn.current) zoomIn.current.disabled = scale >= MAX_ZOOM
      if (zoomOut.current) zoomOut.current.disabled = scale <= MIN_ZOOM
    }
    const zoomAt = (next: number, x: number, y: number) => {
      const old = scale
      scale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next))
      if (scale === old) return
      const mapX = (el.scrollLeft + x) / old, mapY = (el.scrollTop + y) / old
      draw()
      placeScroll(mapX * scale - x, mapY * scale - y)
    }
    zoom.current = factor => zoomAt(scale * factor, el.clientWidth / 2, el.clientHeight / 2)
    reset.current = () => zoomAt(1, el.clientWidth / 2, el.clientHeight / 2)
    const measure = () => {
      const nextWidth = el.clientWidth, nextHeight = el.clientHeight
      if (!nextWidth || !nextHeight || (nextWidth === viewportWidth && nextHeight === viewportHeight)) return
      const preserve = viewportWidth > 0 && viewportHeight > 0
      const x = ((pending?.left ?? el.scrollLeft) + viewportWidth / 2) / (baseWidth * scale)
      const y = ((pending?.top ?? el.scrollTop) + viewportHeight / 2) / (baseHeight * scale)
      viewportWidth = nextWidth
      viewportHeight = nextHeight
      if (fitWidth || fitContain) { baseWidth = Math.min(560, viewportWidth, fitContain ? viewportHeight * width / height : Infinity); baseHeight = baseWidth * height / width }
      draw()
      if (preserve) placeScroll(x * baseWidth * scale - viewportWidth / 2, y * baseHeight * scale - viewportHeight / 2)
      else if (initialCamera) placeScroll(initialCamera.left, initialCamera.top)
      else if (openingScale !== 1) placeScroll((baseWidth * scale - viewportWidth) / 2, (baseHeight * scale - viewportHeight) / 2)
      else el.dataset.mapReady = 'true'
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    const sample = () => {
      const [a, b] = [...points.values()]
      if (!a) return null
      return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, gap: 0 }
    }
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      if (!points.size) { moved = false; cancelScroll(); el.dataset.mapReady = 'true' }
      points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      last = sample()
      if (points.size > 1) moved = true
    }
    const move = (e: PointerEvent) => {
      if (!points.has(e.pointerId) || !last) return
      points.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const next = sample()!
      const dx = next.x - last.x, dy = next.y - last.y
      if (!moved && Math.hypot(dx, dy) < 5) return
      moved = true
      el.setPointerCapture(e.pointerId)
      e.preventDefault()
      if (next.gap && last.gap) {
        const box = el.getBoundingClientRect()
        zoomAt(scale * next.gap / last.gap, last.x - box.left, last.y - box.top)
      }
      el.scrollLeft -= dx
      el.scrollTop -= dy
      last = next
    }
    const up = (e: PointerEvent) => { points.delete(e.pointerId); last = sample() }
    // A drag must not click a marker, but a later keyboard activation still should.
    const click = (e: MouseEvent) => { if (moved && e.detail > 0) { e.preventDefault(); e.stopPropagation() } }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1)
      zoomAt(scale * Math.exp(-delta * .002), e.clientX - box.left, e.clientY - box.top)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('click', click, true)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      resize.disconnect()
      cancelScroll()
      if (controlsRef) controlsRef.current = null
      delete el.dataset.mapReady
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('click', click, true)
      el.removeEventListener('wheel', wheel)
    }
  }, [width, height, fitWidth, fitContain, ref, controlsRef, initialCamera, openingScale])

  return <div className={`map-viewport-frame ${className}`}>
    <div className="map-viewport" ref={ref}>
      <div className="map-viewport-space" ref={spacer} style={{ width, height }}>
        <div className="map-viewport-art" ref={content} style={{ width, height }}>{children}</div>
      </div>
    </div>
    <div className="map-zoom-controls" aria-label="Harita yakınlaştırma">
      <button type="button" ref={zoomOut} aria-label="Haritayı uzaklaştır" onClick={() => zoom.current(1 / 1.25)}><Minus /></button>
      <button type="button" className="map-zoom-reading" aria-label="Harita yakınlaştırmasını sıfırla" aria-describedby={zoomReadingId} onClick={() => reset.current()}>
        <span id={zoomReadingId} ref={zoomReading}>{Math.round((initialCamera?.scale ?? openingScale) * 100)}%</span>
      </button>
      <button type="button" ref={zoomIn} aria-label="Haritayı yakınlaştır" onClick={() => zoom.current(1.25)}><Plus /></button>
    </div>
  </div>
}
