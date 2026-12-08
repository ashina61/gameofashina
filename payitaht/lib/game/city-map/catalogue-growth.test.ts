import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { BUILDING_IDS } from '../engine'
import { BUILDING_VISUAL_MILESTONES } from './building-visual-milestones'
import { cityBuildingArt, cityBuildingImage, cityBuildingTextureKey } from './building-art-catalogue'
import { wallGrowth, wallGrowthTowers } from './parcel-wall-ring'

test('Every buildable city family has five actual visual stages', () => {
  const issues: string[] = []
  for (const id of BUILDING_IDS) {
    // The parcel renderer builds the wall ring from real gates, masonry
    // spans and stage-dependent towers, not from a normal building sprite.
    if (id === 'surlar') {
      const stages = BUILDING_VISUAL_MILESTONES.map(level => {
        const stage = wallGrowth(level)
        return JSON.stringify([stage.height, wallGrowthTowers(stage)])
      })
      assert.equal(new Set(stages).size, 5)
      assert.deepEqual(BUILDING_VISUAL_MILESTONES.map(level => wallGrowth(level).level), BUILDING_VISUAL_MILESTONES)
      continue
    }
    for (const facing of (id === 'liman' || id === 'tersane') ? [undefined, 'straight'] as const : [undefined]) {
      for (const size of ['full', 'sm'] as const) {
        const files: string[] = BUILDING_VISUAL_MILESTONES.map(level => cityBuildingImage(id, level, facing, size))
        const keys: string[] = BUILDING_VISUAL_MILESTONES.map(level => cityBuildingTextureKey(id, level, facing))
        for (const [i, level] of BUILDING_VISUAL_MILESTONES.entries()) {
          assert.deepEqual(cityBuildingArt(id, level, facing, size), { key: keys[i], src: files[i] })
          if (facing === undefined) assert.deepEqual(cityBuildingArt(id, level, 'right', size), { key: keys[i], src: files[i] })
        }
        const hashes = new Set<string>()
        for (const path of files) {
          try {
            hashes.add(createHash('sha256').update(readFileSync('public' + path.split('?')[0])).digest('hex'))
          } catch {
            issues.push(path + ': missing active asset')
          }
        }
        if (new Set(files).size !== 5 || new Set(keys).size !== 5 || hashes.size !== 5) {
          issues.push(`${id}/${facing ?? 'default'}/${size}: paths=${new Set(files).size} keys=${new Set(keys).size} hashes=${hashes.size}`)
        }
      }
    }
  }
  assert.deepEqual(issues, [])
})
