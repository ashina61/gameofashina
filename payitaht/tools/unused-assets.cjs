#!/usr/bin/env node
/**
 * KULLANILMAYAN GÖRSELLER (V2 Faz 6.5) — public/ altındaki her görselin
 * koddan anılıp anılmadığını raporlar. APK'ye boşuna giren dosyaları bulur.
 *
 * Bir dosya "anılıyor" sayılır:
 *   0. gerçek çizim seçicilerinden veya çevrimdışı önbellek listesinden geliyorsa;
 *   1. adı (uzantısız) kodda geçiyorsa (ör. 'cypress-b', 'tower-round');
 *   2. ya da kod onu şablonla kuruyorsa: `npc-${...}` (ön ek + şablon),
 *      `${id}-painted-${...}` (boyalı bina) ya da `islands/${...}` (klasör +
 *      şablon) ve değişken kısım kodda tırnaklı bir ad olarak geçiyorsa.
 *
 * Varsayılan olarak yalnız uyarır (CI'da ::warning::). --strict ile
 * kullanılmayan dosya varsa 1 döner.
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const ASSET_DIR = path.join(ROOT, 'public')
const CODE_DIRS = ['app', 'components', 'lib', 'hooks'].map(d => path.join(ROOT, d))
const CODE_FILES = [path.join(ROOT, 'public', 'sw.js'), path.join(ROOT, 'next.config.mjs'), path.join(ROOT, 'capacitor.config.ts')]
const ASSET_EXT = /\.(webp|png|jpe?g|svg|gif|mp3|ogg|wav)$/i
// Tarayıcı ve mağaza simgeleri dosya adıyla değil sözleşmeyle aranır.
const ALWAYS = new Set(['apple-icon.png', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-dark-32x32.png', 'icon-light-32x32.png'])

const walk = (dir, out = []) => {
  if (!fs.existsSync(dir)) return out
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

function codeText() {
  // Standalone browser routes (e.g. /building-fit.html) also load public art.
  const pages = walk(ASSET_DIR).filter(file => /\.html?$/i.test(file))
  const files = [...CODE_DIRS.flatMap(d => walk(d)), ...CODE_FILES, ...pages]
    .filter(f => fs.existsSync(f) && /\.(tsx?|jsx?|mjs|cjs|css|json|html?)$/.test(f) && !/\.test\.ts$/.test(f))
  return files.map(f => fs.readFileSync(f, 'utf8')).join('\n')
}

/** Kodda tırnak içinde geçen kimlikler ('ambar', "zeytin", `kizil`). */
function quotedNames(code) {
  const out = new Set()
  for (const m of code.matchAll(/['"`]([a-z0-9_-]{2,40})['"`]/g)) out.add(m[1])
  for (const m of code.matchAll(/\b([a-z0-9_]{2,40})\s*:/g)) out.add(m[1])
  return out
}

function isUsed(rel, code, names) {
  const base = path.basename(rel)
  if (ALWAYS.has(base)) return true
  const stem = base.replace(ASSET_EXT, '')
  if (code.includes(stem)) return true
  const dir = path.dirname(rel).split(path.sep).pop()
  // Dekor telefon kopyası: preloadTerrain kimliği + isteğe bağlı -sm.
  const decorSmall = stem.match(/^(.+)-sm$/)
  if (dir === 'decor' && decorSmall && code.includes('decor/${d}') && names.has(decorSmall[1])) return true
  // Boyalı bina: `${id}-painted-${stage}` (+ telefon boyu -sm).
  const painted = stem.match(/^(.+?)-painted-\d(?:-sm)?$/)
  if (painted && code.includes('-painted-${')) return names.has(painted[1].replace(/-duz$/, ''))
  // Ön ek + şablon: `npc-${kind}`, `mine-${lux}`, `map-${id}`, `surlar-${n}`.
  for (let i = stem.indexOf('-'); i > 0; i = stem.indexOf('-', i + 1)) {
    const prefix = stem.slice(0, i + 1), rest = stem.slice(i + 1)
    if (code.includes(prefix + '${') && (names.has(rest) || /^\d+$/.test(rest))) return true
  }
  // Klasör + şablon: `islands/${id}.webp`.
  if (code.includes(`${dir}/\${`) && names.has(stem)) return true
  return false
}

function exactAssetPaths() {
  require('tsx/cjs')
  const { runInNewContext } = require('node:vm')
  const { asset, buildingImage } = require('../lib/asset.ts')
  const { BUILDING_IDS } = require('../lib/game/core/types.ts')
  const { cityBuildingImage } = require('../lib/game/city-map/parcel-city.ts')
  const { masterBuildingImage } = require('../lib/game/city-map/master-building-art.ts')
  const origin = 'https://assets.invalid'
  const base = new URL(asset('/'), origin).pathname
  const result = new Set()
  const add = (url, prefix) => {
    if (!url) return
    const parsed = new URL(url, origin)
    if (parsed.origin === origin && parsed.pathname.startsWith(prefix)) {
      const relative = parsed.pathname.slice(prefix.length)
      if (ASSET_EXT.test(relative)) result.add(relative)
    }
  }
  for (const id of BUILDING_IDS) {
    // Include construction state, all playable levels, both sizes and both dock variants.
    for (let level = 0; level <= 40; level++) {
      for (const facing of [undefined, 'left', 'straight', 'right']) {
        for (const size of ['sm', 'full']) {
          for (const resolve of [buildingImage, cityBuildingImage, masterBuildingImage]) {
            add(resolve(id, level, facing, size), base)
          }
        }
      }
    }
  }
  // Evaluate only the local, trusted worker declarations; no browser events or network.
  const scope = '/inventory/'
  const sw = fs.readFileSync(path.join(ASSET_DIR, 'sw.js'), 'utf8')
  const groups = runInNewContext(sw + '\n;[ASSETS, SHELL]', {
    URL,
    self: { registration: { scope: origin + scope }, addEventListener() {} },
  }, { timeout: 5000 })
  for (const group of groups) for (const url of group) add(url, scope)
  return result
}

function main() {
  const code = codeText()
  const names = quotedNames(code)
  const exact = exactAssetPaths()
  const missing = [...exact].filter(rel => !fs.existsSync(path.join(ASSET_DIR, rel)))
  const files = walk(ASSET_DIR).filter(f => ASSET_EXT.test(f))
  const unused = files.map(f => path.relative(ASSET_DIR, f)).filter(rel => !exact.has(rel) && !isUsed(rel, code, names))
  const bytes = unused.reduce((s, rel) => s + fs.statSync(path.join(ASSET_DIR, rel)).size, 0)
  const total = files.reduce((s, f) => s + fs.statSync(f).size, 0)
  console.log(`${files.length} görsel · ${(total / 1e6).toFixed(1)} MB · yalnızca aday ${unused.length} (${(bytes / 1e6).toFixed(2)} MB)`)
  for (const rel of unused) {
    const msg = `public/${rel} koddan anılmıyor (${Math.round(fs.statSync(path.join(ASSET_DIR, rel)).size / 1024)} KB)`
    console.log(process.env.GITHUB_ACTIONS ? `::warning file=payitaht/public/${rel}::${msg}` : `  ${msg}`)
  }
  for (const rel of missing) console.log(`  Etkin görsel eksik: public/${rel}`)
  if (process.argv.includes('--strict') && (unused.length || missing.length)) process.exitCode = 1
}

if (require.main === module) main()
module.exports = { exactAssetPaths, isUsed, quotedNames }
