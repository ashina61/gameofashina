/* Font loading through the actual built page; no internet fallback allowed. */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { qaOrigin } = require('./lib/qa.cjs')

async function main() {
  const url=qaOrigin('BUNDLED_FONT_QA_URL'), origin=new URL(url).origin
  const browser=await chromium.launch({ executablePath:process.env.QA_CHROME_PATH, args:['--no-sandbox'] })
  try {
    const context=await browser.newContext({ serviceWorkers:'block' })
    const fontRequests=[]
    await context.route('**/*', async route => {
      const request=route.request()
      if (request.resourceType()==='font') {
        fontRequests.push(request.url())
        if (new URL(request.url()).origin!==origin) return route.abort()
      }
      await route.continue()
    })
    const page=await context.newPage()
    await page.goto(url)
    const loaded=await page.evaluate(async () => {
      const text='ÇĞİÖŞÜçğıöşü Ağaç ve şehir'
      const result=[]
      for (const name of ['Cormorant Garamond','Manrope']) {
        for (const weight of [400,500,600,700]) {
          const faces=await document.fonts.load(weight+' 18px "'+name+'"',text)
          result.push(faces.filter(f=>f.family===name&&f.status==='loaded').length)
        }
      }
      return result
    })
    assert.ok(loaded.every(n=>n>=2),JSON.stringify(loaded))
    assert.ok(fontRequests.length>=4,fontRequests)
    assert.ok(fontRequests.every(url=>new URL(url).origin===origin),fontRequests)
    console.log('Both bundled font families loaded the Turkish text from same-origin files at four weights.')
  } finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})
