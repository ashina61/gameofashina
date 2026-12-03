'use client'

import { useEffect, useRef, useState } from 'react'
import { asset } from '@/lib/asset'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
export type OfflineState = 'unavailable' | 'idle' | 'preparing' | 'ready' | 'error'

function gameResources(entries: PerformanceEntry[]) {
  const nextStatic = asset('/_next/static/'), gameImages = asset('/images/game/')
  return entries.map(entry => entry.name).filter(url => {
    const parsed = new URL(url)
    return parsed.origin === location.origin && (parsed.pathname.startsWith(nextStatic) || parsed.pathname.startsWith(gameImages))
  })
}
const seenAssets = () => gameResources(performance.getEntriesByType('resource'))

function askOffline(worker: ServiceWorker, type: 'OFFLINE_STATUS' | 'PREPARE_OFFLINE'): Promise<OfflineState> {
  return new Promise(resolve => {
    const channel = new MessageChannel()
    const finish = (state: OfflineState) => { clearTimeout(timer); channel.port1.close(); resolve(state) }
    const timer = window.setTimeout(() => finish('error'), type === 'OFFLINE_STATUS' ? 5000 : 300_000)
    channel.port1.onmessage = ({ data }) => finish(data === 'idle' || data === 'ready' ? data : 'error')
    try { worker.postMessage({ type, urls: type === 'PREPARE_OFFLINE' ? seenAssets() : [] }, [channel.port2]) }
    catch { finish('error') }
  })
}

export function usePwa() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [offlineState, setOfflineState] = useState<OfflineState>('unavailable')
  const worker = useRef<ServiceWorker | null>(null)
  const preparing = useRef(false)
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches)
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent) }
    const onInstall = () => { setInstalled(true); setPrompt(null) }
    window.addEventListener('beforeinstallprompt', beforeInstall)
    window.addEventListener('appinstalled', onInstall)
    let disposed = false
    const sent = new Set<string>(), pending = new Set<string>()
    let observer: PerformanceObserver | undefined, flushTimer: number | undefined
    const flush = () => {
      if (disposed || !worker.current || !pending.size) return
      const urls = [...pending]
      try {
        worker.current.postMessage({ type: 'CACHE_ASSETS', urls })
        for (const url of urls) sent.add(url)
        pending.clear()
      } catch { /* The next controlling worker will resync visited assets. */ }
    }
    const queue = (urls: string[]) => {
      for (const url of urls) if (!sent.has(url)) pending.add(url)
      clearTimeout(flushTimer)
      flushTimer = window.setTimeout(flush, 180)
    }
    const controlled = (current: ServiceWorker | null) => {
      if (!current || disposed || worker.current === current) return
      worker.current = current
      sent.clear()
      queue(seenAssets())
      flush()
      void askOffline(current, 'OFFLINE_STATUS').then(status => {
        if (!disposed && worker.current === current && !preparing.current) setOfflineState(status)
      })
    }
    const onControllerChange = () => controlled(navigator.serviceWorker.controller)
    // Android packages already contain their assets.
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_NATIVE !== '1') {
      const scope = asset('/')
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
      if (typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('resource')) {
        observer = new PerformanceObserver(list => queue(gameResources(list.getEntries())))
        observer.observe({ type: 'resource', buffered: true })
      }
      navigator.serviceWorker.register(asset('/sw.js'), { scope }).then(() => navigator.serviceWorker.ready).then(registration => {
        controlled(navigator.serviceWorker.controller || registration.active)
      }).catch(() => { if (!disposed) setOfflineState('error') })
    }
    return () => {
      disposed = true
      clearTimeout(flushTimer)
      observer?.disconnect()
      window.removeEventListener('beforeinstallprompt', beforeInstall)
      window.removeEventListener('appinstalled', onInstall)
      navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange)
    }
  }, [])
  async function install() { if (!prompt) return; await prompt.prompt(); await prompt.userChoice; setPrompt(null) }
  async function prepareOffline() {
    const current = worker.current
    if (!current || preparing.current) return
    preparing.current = true; setOfflineState('preparing')
    const result = await askOffline(current, 'PREPARE_OFFLINE')
    preparing.current = false
    setOfflineState(result === 'ready' ? 'ready' : 'error')
  }
  return { install, installed, installAvailable: !!prompt, offlineState, prepareOffline, canPrepareOffline: worker.current !== null && offlineState !== 'unavailable' }
}
