import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import tiles from './terrain-tiles.json'

test('the re-authored plaza shoulder stays within the native terrain texture budget and frame',async()=>{
 const tile=tiles.find(x=>x.id==='1-1')
 assert.ok(tile)
 const path='public'+tile.file
 const {width,height}=await sharp(path).metadata()
 assert.equal(width,tile.nativeWidth)
 assert.equal(height,tile.nativeHeight)
 assert.ok(statSync(path).size<952_000)
})
