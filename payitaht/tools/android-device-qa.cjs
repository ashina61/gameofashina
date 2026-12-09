#!/usr/bin/env node
/* Run on a fresh Android emulator with the repository's debug APK. */
const assert = require('node:assert/strict')
const { execFileSync, spawn } = require('node:child_process')
const { createWriteStream } = require('node:fs')
const fs = require('node:fs/promises')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { _android } = require('playwright')

const APP = 'com.ashina.payitaht'
const CITY = 'Android QA Sahili'
const RULER = 'Android QA'
const SAVE_ROOT = '/storage/emulated/0'
const DOWNLOADS = SAVE_ROOT + '/Download'
const INVALID_FILE = 'payitaht-ci-bozuk.json'
const OUT = path.resolve(process.env.ANDROID_DEVICE_EVIDENCE || 'visual-review/android-device')
const APK = process.argv[2]
const report = { checks: [] }

function adb(...args) {
  return execFileSync('adb', args, { timeout: 30_000, maxBuffer: 4 * 1024 * 1024 })
}

function shell(...args) {
  return adb('shell', ...args).toString().trim()
}

async function until(label, read, timeout = 30_000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const value = await read()
    if (value) return value
    await delay(350)
  }
  throw new Error('Timed out waiting for ' + label)
}

async function screenshot(name) {
  return fs.writeFile(path.join(OUT, name + '.png'), adb('exec-out', 'screencap', '-p'))
}

async function start(device) {
  shell('am', 'start', '-W', '-n', APP + '/.MainActivity')
  const view = await device.webView({ pkg: APP }, { timeout: 45_000 })
  const page = await view.page()
  assert.ok(page, 'Capacitor WebView not found')
  await page.waitForURL('https://localhost/**', { timeout: 45_000 })
  page.setDefaultTimeout(35_000)
  return page
}

function saveIdentity(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('payitaht-adalari-v1')
    if (!raw) return null
    const empire = JSON.parse(raw)
    return {
      ruler: empire.profile?.ruler,
      active: empire.activeCityId,
      capital: empire.capitalId,
      cities: empire.cities.map(city => ({
        id: city.id, name: city.name, island: city.islandId,
        buildings: city.game.buildings, placement: city.game.placement,
      })),
    }
  })
}

async function savedCity(page) {
  const identity = await saveIdentity(page)
  return identity?.cities.find(city => city.id === identity.active)?.name
}

function record(check) {
  report.checks.push(check)
  console.log('Android emulator passed: ' + check)
}

async function settings(page) {
  await page.getByRole('button', { name: /^Hükümdar profili:/ }).click()
  await page.getByRole('button', { name: 'Ayarları aç', exact: true }).click()
  await page.getByRole('tab', { name: 'Kayıt', exact: true }).click()
}

function pickerIsOpen() {
  return shell('dumpsys', 'window').split('\n').some(line => line.includes('mCurrentFocus') && line.includes('documentsui'))
}

function pickerXml() {
  const xmlPath = '/data/local/tmp/payitaht-window.xml'
  const result = shell('uiautomator', 'dump', xmlPath)
  if (!result.includes('dumped to:')) return ''
  return shell('cat', xmlPath)
}

function pickerPoint(xml, labels, idSuffix) {
  for (const tag of xml.match(/<node\b[^>]*>/g) ?? []) {
    if (!/\benabled="true"/.test(tag)) continue
    if (idSuffix && !tag.match(/resource-id="([^"]+)"/)?.[1].endsWith(idSuffix)) continue
    const labelled = [...tag.matchAll(/(?:\btext|\bcontent-desc)="([^"]*)"/g)]
      .some(([, label]) => labels.includes(label))
    if (!labelled) continue
    const bounds = tag.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)
    if (!bounds) continue
    const [, left, top, right, bottom] = bounds.map(Number)
    if (right <= left || bottom <= top) continue
    return [Math.round((left + right) / 2), Math.round((top + bottom) / 2)]
  }
  return null
}

function tapPoint(point) {
  if (!point) return false
  shell('input', 'tap', ...point.map(String))
  return true
}

function tapSave() {
  return tapPoint(pickerPoint(pickerXml(), ['Save', 'SAVE', 'save'], null))
}

async function chooseBackup(page, filename, evidence) {
  await page.getByRole('button', { name: /^Yedekten geri yükle/ }).click()
  await until('Android open-document picker', pickerIsOpen)
  const initial = pickerXml()
  let item = pickerPoint(initial, [filename], null)
  if (!item) {
    await until('DocumentsUI navigation drawer', () => tapPoint(pickerPoint(pickerXml(), ['Show roots'], null)))
    await until('Downloads storage root', () => tapPoint(pickerPoint(pickerXml(), ['Downloads'], ':id/title')))
    item = await until('document ' + filename + ' in Downloads', () => pickerPoint(pickerXml(), [filename], null))
  }
  await screenshot(evidence)
  tapPoint(item)
  await until('open-document picker returns to the game', () => !pickerIsOpen())
}

async function restartGame(device, page) {
  const closed = page.waitForEvent('close', { timeout: 30_000 })
  shell('am', 'force-stop', APP)
  await closed
  // CDP can close before Playwright's inventory removes the stopped WebView.
  await until('stopped WebView removed', () => !device.webViews().some(view => view.pkg() === APP))
  return start(device)
}

function findBackup() {
  return shell('find', SAVE_ROOT, '-maxdepth', '3', '-name', "'payitaht-yedek-*.json'", '2>/dev/null', '||', 'true').split('\n').find(Boolean)
}

async function main() {
  await fs.mkdir(OUT, { recursive: true })
  assert.ok(APK, 'Pass the debug APK path')
  shell('wm', 'size', '720x1560')
  shell('wm', 'density', '320')
  adb('install', APK)
  console.log('Installed device-test APK')
  report.androidApi = Number(shell('getprop', 'ro.build.version.sdk'))
  shell('cmd', 'connectivity', 'airplane-mode', 'enable')
  shell('svc', 'wifi', 'disable')
  shell('svc', 'data', 'disable')
  assert.equal(shell('settings', 'get', 'global', 'airplane_mode_on'), '1')
  shell('input', 'keyevent', 'KEYCODE_WAKEUP')
  shell('wm', 'dismiss-keyguard')
  // Stream before launching: a dead emulator cannot provide logcat afterwards.
  const log = createWriteStream(path.join(OUT, 'logcat.txt'))
  const logcat = spawn('adb', ['logcat', '-v', 'threadtime'], { stdio: ['ignore', 'pipe', 'pipe'] })
  logcat.on('error', error => { report.logcatError = error.message })
  logcat.stdout.pipe(log, { end: false })
  logcat.stderr.pipe(log, { end: false })
  const devices = await _android.devices()
  assert.equal(devices.length, 1, 'Expected a single Android emulator')
  const [device] = devices
  const errors = []
  const watch = page => page.on('pageerror', error => errors.push(error.message))
  let page
  try {
    page = await start(device)
    console.log('Attached to Android WebView at ' + page.url())
    watch(page)
    await screenshot('00-title-launch')
    await fs.writeFile(path.join(OUT, 'launch.html'), await page.content())
    // Airplane mode and both radio settings are set before launch. WebView's
    // navigator.onLine can still be true for the emulator's virtual interface.
    await page.getByRole('button', { name: 'Hikâyeye başla', exact: true }).waitFor()
    record('Installed WebView reaches the bundled title screen in airplane mode')
    // The API 36 screenshot showed this button on screen even while CDP
    // reported it outside the viewport. Use Android's accessibility bounds
    // and a physical-coordinate tap; still require the form to actually open.
    const entryLabel = 'Hikâyeye başla'
    const entryPoint = await until('visible Android title action', async () => {
      const xml = pickerXml()
      if (xml) await fs.writeFile(path.join(OUT, 'title-accessibility.xml'), xml)
      return pickerPoint(xml, [entryLabel], null)
    })
    tapPoint(entryPoint)
    await page.getByLabel('Hükümdarın adı').fill(RULER)
    record('Android touch opens the new-city form from the title screen')
    await page.locator('#title-city').fill(CITY)
    await page.locator('.title-form button[type="submit"]').click()
    // New-game setup enters the city directly; the inline guide stays available.
    const cityStarted = Date.now()
    // Cold API 36 software rendering competes with first-boot system setup.
    // Keep requiring a rendered city; record its duration instead of treating
    // this emulator as a physical-device performance benchmark.
    await page.waitForFunction(() => Number(document.documentElement.dataset.cityReady) > 0, undefined, { timeout: 120_000 })
    report.cityReadyMs = Date.now() - cityStarted
    await page.locator('.city-boot').waitFor({ state: 'hidden' })
    await until('initial city saved', async () => await savedCity(page) === CITY)
    await screenshot('01-offline-city')
    record('Fresh install boots offline and saves a newly named city')

    page = await restartGame(device, page)
    watch(page)
    await page.getByRole('button', { name: 'Devam et', exact: true }).click()
    await page.getByRole('button', { name: new RegExp('^Şehir: ' + CITY) }).waitFor()
    assert.equal(await savedCity(page), CITY)
    record('City persists after process stop and restart')

    await page.locator('[data-nav=island]').click()
    await page.getByLabel('Ada seç', { exact: true }).selectOption('hisarada')
    await page.locator('.island-forest').click()
    const forest = page.getByRole('dialog', { name: 'Ada ormanı', exact: true })
    await forest.waitFor()
    await page.waitForFunction(() => history.state?.payitaht === 1)
    shell('input', 'keyevent', 'KEYCODE_BACK')
    await forest.waitFor({ state: 'hidden' })
    assert.equal(await page.locator('.island-select').inputValue(), 'hisarada')
    assert.equal(await page.locator('.island-forest').getAttribute('aria-pressed'), 'false')
    await page.waitForFunction(() => history.state?.payitaht === 1)
    shell('input', 'keyevent', 'KEYCODE_BACK')
    await page.locator('.island-view').waitFor({ state: 'hidden' })
    assert.equal(await savedCity(page), CITY)
    record('Android Back closes the forest preview first and then the island')

    await page.locator('.ika-stock-open:visible').first().click()
    await page.locator('.treasury-ledger-details > summary').click()
    await page.getByRole('button', { name: 'Konakları geliştir', exact: true }).click()
    const inspector = page.locator('.building-inspector[data-building="konut"]')
    await inspector.locator('.building-inspector-details').click()
    const housing = page.locator('.bp-of-konut')
    await housing.getByRole('button', { name: 'Halk ve iş gücü', exact: true }).click()
    const people = page.getByRole('dialog', { name: 'Şehrin halkı', exact: true })
    await people.waitFor()
    for (const layer of [housing, inspector]) {
      await page.waitForFunction(() => history.state?.payitaht === 1)
      shell('input', 'keyevent', 'KEYCODE_BACK')
      await layer.waitFor()
    }
    await page.waitForFunction(() => history.state?.payitaht === 1)
    shell('input', 'keyevent', 'KEYCODE_BACK')
    await inspector.waitFor({ state: 'hidden' })
    assert.equal(await savedCity(page), CITY)
    record('Android Back returns workforce to its building, preview, then city')


    await settings(page)
    const exportButton = page.getByRole('button', { name: /^Yedeği dışarı aktar/ })
    await exportButton.click()
    await until('Android create-document picker', pickerIsOpen)
    shell('input', 'keyevent', 'KEYCODE_BACK')
    await until('picker closes after cancel', () => !pickerIsOpen())
    assert.equal(findBackup(), undefined)
    assert.equal(await savedCity(page), CITY)
    record('Cancelling the Android document picker keeps the current save')

    await exportButton.click()
    await until('Android create-document picker', pickerIsOpen)
    await screenshot('02-android-document-picker')
    await until('enabled Save action in Android picker', tapSave)
    await until('picker closes after save', () => !pickerIsOpen())
    const backupPath = await until('backup file on shared storage', findBackup)
    const raw = adb('exec-out', 'cat', backupPath)
    const backup = JSON.parse(raw.toString())
    assert.equal(backup.cities.find(city => city.id === backup.activeCityId)?.name, CITY)
    assert.equal(backup.profile?.ruler, RULER)
    record('Actual Android document picker writes a valid game JSON')

    const validFile = path.posix.basename(backupPath)
    const exportedIdentity = await saveIdentity(page)
    assert.equal(exportedIdentity.ruler, RULER)
    assert.ok(exportedIdentity.cities.length > 0)
    shell('mkdir', '-p', DOWNLOADS)
    // Use the actual exported bytes even if the last-used create location was not Downloads.
    if (path.posix.dirname(backupPath) !== DOWNLOADS) {
      const copy = path.join(OUT, validFile)
      await fs.writeFile(copy, raw)
      adb('push', copy, DOWNLOADS + '/' + validFile)
    }
    const malformedPath = path.join(OUT, INVALID_FILE)
    await fs.writeFile(malformedPath, JSON.stringify({ ...backup, cities: [] }))
    adb('push', malformedPath, DOWNLOADS + '/' + INVALID_FILE)
    await chooseBackup(page, INVALID_FILE, '03-android-invalid-file-selected')
    await page.getByText('Şehir kayıtları okunamadı.', { exact: true }).waitFor()
    assert.deepEqual(await saveIdentity(page), exportedIdentity)
    await screenshot('04-invalid-file-rejected')

    page = await restartGame(device, page)
    watch(page)
    await page.getByRole('button', { name: 'Devam et', exact: true }).click()
    await page.getByRole('button', { name: new RegExp('^Şehir: ' + CITY) }).waitFor()
    assert.deepEqual(await saveIdentity(page), exportedIdentity)
    record('Native file picker rejects malformed JSON and preserves city, ruler and buildings after restart')

    await settings(page)
    await page.getByRole('button', { name: 'Yeni oyun başlat', exact: true }).click()
    await page.getByRole('button', { name: 'Evet, şehrimi sıfırla', exact: true }).click()
    await until('test reset saved', async () => {
      const identity = await saveIdentity(page)
      return identity?.cities.length && !identity.cities.some(city => city.name === CITY)
    })
    await chooseBackup(page, validFile, '05-android-valid-file-selected')
    await until('exported city restored', async () => await savedCity(page) === CITY)
    await page.getByRole('button', { name: new RegExp('^Şehir: ' + CITY) }).waitFor()
    assert.deepEqual(await saveIdentity(page), exportedIdentity)
    await screenshot('06-restored-city')
    record('Previously exported JSON restores the game through the native Android file picker')
    assert.deepEqual(errors, [])
    report.passed = true
  } catch (error) {
    if (page && !page.isClosed()) {
      await fs.writeFile(path.join(OUT, 'failure.html'), await page.content().catch(() => '')).catch(() => {})
    }
    try {
      if (pickerIsOpen()) await fs.writeFile(path.join(OUT, 'failure-picker.xml'), pickerXml())
    } catch { /* Preserve the original failure if the emulator has disconnected. */ }
    await screenshot('failure').catch(() => {})
    throw error
  } finally {
    logcat.kill()
    log.end()
    report.webViewErrors = errors
    await device.close().catch(() => {})
  }
}
// Keep Node alive if the emulator disconnects while a WebView request is pending.
const deadline = setTimeout(() => {
  console.error('Android emulator did not complete the expected game flow')
  process.exit(1)
}, 480_000)

main().catch(error => {
  report.error = error.message
  console.error(error)
  process.exitCode = 1
}).finally(async () => {
  try {
    await fs.writeFile(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  } finally {
    clearTimeout(deadline)
  }
})
