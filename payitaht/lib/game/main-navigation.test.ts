import assert from 'node:assert/strict'
import test from 'node:test'
import { activeDestination, mainNavigationAction } from './main-navigation'

const city = { view: 'city' as const, panel: null, overlay: false, fromAtlas: false }
const island = { ...city, view: 'island' as const }
test('the five destinations each own one selection and repeat taps preserve their view', () => {
  assert.equal(activeDestination(city), 'city')
  assert.equal(activeDestination(island), 'island')
  assert.equal(mainNavigationAction('city', city), 'stay')
  assert.equal(mainNavigationAction('island', island), 'stay')
  for (const panel of ['map', 'alliance', 'objectives'] as const) {
    const state = { ...island, panel }
    assert.equal(activeDestination(state), panel)
    assert.equal(mainNavigationAction(panel, state), 'stay')
  }
  assert.equal(activeDestination({ ...city, panel: 'settings' }), null)
  assert.equal(activeDestination({ ...city, overlay: true }), null)
})
test('Ada and Harita separate a primary visit from an atlas return or an island subpage', () => {
  assert.equal(mainNavigationAction('island', { ...city, panel: 'map' }), 'home-island')
  assert.equal(mainNavigationAction('map', { ...island, fromAtlas: true }), 'restore-atlas')
  assert.equal(mainNavigationAction('map', island), 'map')
  assert.equal(mainNavigationAction('island', { ...island, panel: 'forest' }), 'current-island')
  assert.equal(mainNavigationAction('city', { ...city, overlay: true }), 'city')
  assert.equal(mainNavigationAction('objectives', { ...island, panel: 'alliance' }), 'objectives')
})
