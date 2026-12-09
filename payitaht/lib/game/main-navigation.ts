export type MainDestination = 'city' | 'island' | 'map' | 'alliance' | 'objectives'

type Location = {
  view: 'city' | 'island'
  panel: string | null
  overlay: boolean
  fromAtlas: boolean
}

export function activeDestination({ view, panel, overlay }: Location): MainDestination | null {
  if (panel === 'map' || panel === 'alliance' || panel === 'objectives') return panel
  if (view === 'island') return 'island'
  return panel === null && !overlay ? 'city' : null
}

export function mainNavigationAction(to: MainDestination, location: Location) {
  if (activeDestination(location) === to && !location.overlay &&
      (location.panel === to || location.panel === null)) return 'stay'
  if (to === 'map' && location.fromAtlas) return 'restore-atlas'
  if (to === 'island') return activeDestination(location) === 'island' ? 'current-island' : 'home-island'
  return to
}

export const allianceNavigationHelp = 'İttifak kurmak için önce Elçilik kur.'
