import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import groundContacts from './building-contacts.json'
import tiles from './terrain-tiles.json'
import { PARCEL_PLOTS, cityArtOutline, cityBuildingArtFrame, cityBuildingImage } from './parcel-city'

test('pirate castle foundations touch the shipped rocky island, not water', async () => {
  const island = PARCEL_PLOTS.find(plot => plot.slot.slotId === 'islet_01')!
  assert.equal(island.index, 28)
  const terrain = tiles.find(tile => tile.id === '2-2')!
  const { data, info } = await sharp('public' + terrain.file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  for (const size of ['full', 'sm'] as const) for (const flip of [false, true]) {
    const m = await sharp('public' + cityBuildingImage('korsan_kalesi', 1, undefined, size)).metadata()
    const f = cityBuildingArtFrame('korsan_kalesi', island, m.width, m.height, cityArtOutline('korsan_kalesi', 1, size)!, flip)
    for (const [x, y] of groundContacts.korsan_kalesi) {
      const worldX = f.left + (flip ? 1 - x : x) * f.width
      const worldY = f.top + y * f.height
      const px = Math.round((worldX - terrain.left) * info.width / terrain.width)
      const py = Math.round((worldY - terrain.top) * info.height / terrain.height)
      const [r, g, b] = data.subarray((py * info.width + px) * 3, (py * info.width + px) * 3 + 3)
      assert.ok(b < Math.max(r, g), `Castle foundation lies on water: ${size}, ${flip}, ${worldX},${worldY}`)
    }
  }
})
