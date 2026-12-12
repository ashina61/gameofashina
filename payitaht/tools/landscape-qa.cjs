// Run against a static export with QA_URL and optional QA_CHROME_PATH.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { START_BUTTON, qaOrigin } = require('./lib/qa.cjs')
const fixture = require('./fixtures/late-game.json')

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.QA_CHROME_PATH,
    args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true })
    await page.addInitScript(data => {
      for (const city of data.cities) city.game.updatedAt = Date.now()
      localStorage.setItem('payitaht-adalari-v1', JSON.stringify(data))
      localStorage.setItem('payitaht-rehber', 'goruldu')
      localStorage.setItem('payitaht-qa', '1')
    }, fixture)
    await page.goto(qaOrigin('LANDSCAPE_QA_URL'))
    await page.getByRole('button', { name: START_BUTTON }).tap()
    await page.waitForFunction(() => window.__payitahtQa && document.documentElement.dataset.cityReady)
    await page.evaluate(() => document.fonts.ready.then(() => true))
    for (const [width, height] of [[844,390], [390,844], [740,360], [640,360]]) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => window.__payitahtQa.close())
      const top = await page.locator('.ika-top').boundingBox()
      const nav = await page.locator('.ika-nav').boundingBox()
      const landscape = width > height
      assert.ok(nav.y - top.y - top.height >= height - (landscape ? 90 : 166))
      const inside = async selector => {
        const el = page.locator(selector).first()
        await el.waitFor({ state: 'visible' })
        await el.evaluate(async node => {
          // Wait for the sheet entrance without scrolling the control into view.
          const animations = node.closest('.bp').getAnimations({ subtree: true })
          await Promise.allSettled(animations.filter(a => a.effect.getComputedTiming().endTime < 1000).map(a => a.finished))
        })
        const box = await el.boundingBox()
        assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= top.y + top.height &&
          box.y + box.height <= nav.y + 0.5, width + ' ' + selector + ' ' + JSON.stringify(box))
      }
      await page.locator('.ika-crest').tap()
      await inside('.royal-edit')
      await inside('.royal-summary')
      await page.locator('.royal-edit').tap()
      await page.locator('.is-sancaktar').waitFor()
      await page.evaluate(() => window.__payitahtQa.close())
      await page.locator('.bp-profile').waitFor({ state: 'hidden' })
      await page.evaluate(() => window.__payitahtQa.building('kisla'))
      await inside('.barracks-training .unit-bottom button')
      console.log(width + 'x' + height + ' OK')
    }
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
