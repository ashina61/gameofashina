/* Five real building pages, unchanged game costs and responsive first views. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
require('tsx/cjs')
const { chromium } = require('playwright')
const { initialEmpire } = require('../lib/game/empire.ts')
const { BUILDINGS, MAX_LEVEL, OBJECTIVES, RESOURCE_NAMES, LUXURY_NAMES, RESEARCH, capacity, housing, population, cost, luxuryCost, duration, freePlotsFor, buildReason } = require('../lib/game/engine.ts')
const { formatUpgradeValue, upgradeReturn } = require('../lib/game/building-info.ts')
const { skipGuide, seedSave, enterGame, qaOrigin, SAVE_KEY } = require('./lib/qa.cjs')

async function main() {
  const baseline = process.env.BUILDING_SUMMARY_BASELINE === '1'
  const out = path.resolve('visual-review/building-summary', baseline ? 'before' : 'after')
  await fs.mkdir(out, { recursive: true })
  const ids = ['divan','ambar','kereste','medrese','konut']
  const now = Date.UTC(2026, 11, 8, 12)
  const seed = initialEmpire(now), g = seed.cities[0].game
  for (const id of ids) {
    if (g.placement[id] == null) g.placement[id] = freePlotsFor(g, id)[0]
    g.buildings[id] = id === 'divan' ? 5 : 2
  }
  g.resources = {gold: 1200, wood: 1000, knowledge: 80}
  g.luxury = {mermer: 1000, kristal: 4300, kahve: 200, kukurt: 200}
  g.claimed = OBJECTIVES.map(o => o.id)
  g.workers.kereste = 4; g.workers.medrese = 2
  const browser = await chromium.launch({ executablePath:process.env.QA_CHROME_PATH, args:['--no-sandbox','--enable-unsafe-swiftshader'] })
  const results = [], errors = []
  try {
    for (const width of (baseline ? [390] : [360,390,430])) {
      const c = await browser.newContext({ viewport:{width,height:width===360?740:844}, deviceScaleFactor:1, isMobile:true, hasTouch:true, serviceWorkers:'block' })
      await skipGuide(c); await seedSave(c, seed); await c.addInitScript(() => localStorage.setItem('payitaht-qa','1'))
      const page = await c.newPage()
      page.on('pageerror', e => errors.push(e.message))
      await page.clock.install({ time:now }); await page.goto(qaOrigin('BUILDING_SUMMARY_QA_URL')); await enterGame(page)
      await page.waitForFunction(() => document.documentElement.dataset.cityReady && window.__payitahtQa)
      for (const id of ids) {
        await page.evaluate(id => window.__payitahtQa.building(id), id)
        await page.clock.runFor(120)
        if (await page.locator('.building-inspector-details').isVisible()) await page.locator('.building-inspector-details').click()
        const panel = page.getByRole('dialog',{name:BUILDINGS[id].name+' sayfası'})
        await panel.waitFor(); await page.clock.runFor(300)
        if (!baseline) {
          const summary = panel.getByRole('region',{name:'Bina özeti'})
          assert.equal(await summary.count(), 1)
          assert.match(await summary.locator('header').innerText(), new RegExp('Seviye '+g.buildings[id]))
          const footer = panel.locator('.bp-action-footer')
          const button = footer.locator('.bp-upgrade-button')
          assert.equal(await panel.locator('.bp-upgrade-button:visible').count(),1)
          const current = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).cities[0].game, SAVE_KEY)
          const metric = summary.locator('.bp-first-metric')
          const metricLabels = { divan:'Nüfus', ambar:'en dolu stok', kereste:'Kereste üretimi', medrese:'İlim üretimi', konut:'Boş barınma' }
          assert.ok((await metric.innerText()).includes(metricLabels[id]), id+' concrete city status missing')
          const number = n => Math.floor(n).toLocaleString('tr-TR')
          if (id === 'ambar') assert.equal(await metric.locator('strong').innerText(), number(current.luxury.kristal)+' / '+number(capacity(current)))
          if (id === 'konut') assert.equal(await metric.locator('strong').innerText(), number(Math.max(0,housing(current)-population(current)))+' yer')
          const inFirstView = locator => locator.evaluate(el => {
            const r=el.getBoundingClientRect(), s=el.closest('.bp-scroll').getBoundingClientRect()
            return r.top>=s.top-1 && r.bottom<=s.bottom+1 && r.left>=-1 && r.right<=innerWidth+1
          })
          assert.ok(await inFirstView(metric), id+' key metric below the fold')
          if (id === 'ambar') {
            assert.equal(await panel.locator('.storage-capacity').count(),0)
            assert.match(await panel.locator('.storage-protection').innerText(),/birimi korunur/)
            const row=panel.getByRole('article',{name:'Kristal stoğu'})
            assert.equal(await row.getByRole('progressbar').count(),1)
            assert.match(await row.innerText(),/Boş yer[\s\S]*Korunan/)
          }
          if (id === 'kereste') {
            assert.equal(await panel.locator('.production-output').count(),0)
            assert.equal(await panel.getByRole('button',{name:'Ada ormanını yönet'}).count(),1)
            assert.equal(await panel.getByRole('button',{name:'Ambarı aç'}).count(),1)
          }
          if (id === 'konut') {
            assert.equal(await panel.getByText('Boş barınma',{exact:true}).count(),1)
            assert.equal(await panel.getByRole('button',{name:'Halk ve iş gücü'}).count(),1)
          }
          if (id === 'medrese') {
            const ledger=panel.locator('.academy-ledger')
            await ledger.locator('summary').click()
            assert.match(await ledger.innerText(),/Âlim maaşı[\s\S]*Tamamlanan araştırma/)
            assert.doesNotMatch(await ledger.innerText(),/İlim üretimi/)
            await ledger.locator('summary').click()
            await panel.locator('.bp-scroll').evaluate(el=>{ el.scrollTop=0 })
          }

          if (id==='medrese') {
            const shortcut=panel.getByRole('button',{name:'Araştırmalara git',exact:true})
            assert.equal(await shortcut.count(),1)
            assert.match(await summary.innerText(),/Süren araştırma yok/)
            assert.ok(await inFirstView(shortcut),'Medrese research link below the fold')
            await shortcut.click(); await page.clock.runFor(350)
            const research=page.locator('.bp-research')
            await research.waitFor()
            if (width===390) await research.getByRole('button',{name:'Geri',exact:true}).click()
            else {
              await page.waitForFunction(() => history.state?.payitaht === 1)
              await page.goBack()
            }
            await panel.waitFor()
            assert.equal(await research.count(),0,'research should close before the Medrese')
          }
          if (id==='konut' && width===390) {
            await panel.getByRole('button',{name:'Halk ve iş gücü',exact:true}).click()
            const people=page.getByRole('dialog',{name:'Şehrin halkı',exact:true})
            await people.waitFor()
            await page.waitForFunction(() => history.state?.payitaht === 1)
            await page.goBack()
            await panel.waitFor()
          }
          const preview = upgradeReturn(current,id), gain = preview.metrics[0]
          await summary.locator('.bp-return').waitFor()
          assert.equal(await summary.locator('.bp-return > span').innerText(), gain.label)
          assert.equal(await summary.locator('.bp-return > b').innerText(), formatUpgradeValue(gain.now,'')+' → '+formatUpgradeValue(gain.next,gain.unit))
          if (preview.note) assert.equal(await summary.locator('.bp-return > small').innerText(),preview.note)
          const numbers = {...cost(current,id),...luxuryCost(current,id)}
          const expected = Object.fromEntries(Object.entries(numbers).filter(([,n])=>n>0).map(([k,n])=>[RESOURCE_NAMES[k]??LUXURY_NAMES[k],Math.floor(n)]))
          const shown = await summary.locator('.bp-costs li').evaluateAll(rows=>Object.fromEntries(rows.map(row=>[row.title,Number(row.querySelector('strong').textContent.replace(/\D/g,''))])))
          assert.deepEqual(shown, expected, id+' cost differs from engine')
          const seconds = duration(current,id), expectedTime = seconds >= 3600 ? `${Math.floor(seconds/3600)} sa ${Math.floor(seconds/60)%60} dk` : seconds >= 60 ? `${Math.floor(seconds/60)} dk ${seconds%60} sn` : `${seconds} sn`
          assert.equal(await button.locator('.bp-up-time').innerText(), expectedTime)
          assert.equal(await button.isDisabled(), !!buildReason(current,id))
          const measure = () => summary.evaluate(el => {
            const bp = el.closest('.bp'), scroll = bp.querySelector('.bp-scroll'), r = el.getBoundingClientRect(), s = scroll.getBoundingClientRect()
            const button = bp.querySelector('.bp-action-footer button').getBoundingClientRect(), bottom = document.querySelector('.ika-nav').getBoundingClientRect()
            const control=bp.querySelector('.bp-action-footer button')
            const hit=document.elementFromPoint(button.x+button.width/2,button.y+button.height/2)
            return { visible:r.top>=s.top-1 && button.top>=s.bottom-1 && button.bottom<=bottom.top+1, hit:control.disabled || control.contains(hit), summaryWidth:r.width,height:button.height, overflow:scroll.scrollWidth>scroll.clientWidth+1,
              summaryTop:r.top, scrollTop:s.top, scrollBottom:s.bottom, buttonTop:button.top, buttonBottom:button.bottom, navTop:bottom.top, transform:getComputedStyle(bp).transform }
          })
          if (id==='ambar') {
            const entry = await panel.evaluate(el => {
              const animation = getComputedStyle(el).animationName
              if (animation==='none') return { stationary:true, opacityOnly:matchMedia('(prefers-reduced-motion: reduce)').matches }
              // Restart the actual CSS rule paused at its first frame, then
              // measure geometry; the mocked game clock does not drive the compositor.
              el.style.animationName='none'
              if (getComputedStyle(el).animationName!=='none') throw Error('panel animation did not reset')
              el.style.animationPlayState='paused'
              el.style.removeProperty('animation-name')
              const own=el.getAnimations().find(a=>a.animationName===animation)
              if (own) own.currentTime=0
              const result={stationary:!!own && getComputedStyle(el).transform==='none',opacityOnly:animation==='bp-action-appear'}
              el.style.removeProperty('animation-play-state')
              if (own) own.finish()
              return result
            })
            assert.equal(entry.opacityOnly && entry.stationary,true,'the fixed action must not move under the nav during panel entry')
          }
          let m=await measure()
          assert.ok(m.visible && m.hit && !m.overflow && m.height>=44, JSON.stringify({id,width,...m}))
          if (width===390) await page.screenshot({animations:'disabled',path:path.join(out,id+'-390.png')})
          await summary.evaluate(el => {
            const footer=el.closest('.bp').querySelector('.bp-action-footer'),els=[el,...el.querySelectorAll('*'),footer,...footer.querySelectorAll('*')], sizes=els.map(x=>parseFloat(getComputedStyle(x).fontSize))
            els.forEach((node,i)=>node.style.setProperty('font-size',sizes[i]*2+'px','important'))
          })
          m=await measure()
          assert.ok(m.visible && m.hit && !m.overflow && m.height>=44, JSON.stringify({id,width,largeText:true,...m}))
          if (id==='medrese') assert.ok(await inFirstView(panel.getByRole('button',{name:'Araştırmalara git',exact:true})), 'research link clipped at 200%')
          const scroll = panel.locator('.bp-scroll')
          const y = (await button.boundingBox()).y
          await scroll.evaluate(el => { el.scrollTop = el.scrollHeight })
          assert.ok(Math.abs((await button.boundingBox()).y-y)<2,'the action moved with content')
          assert.ok(await scroll.evaluate(el => {
            const r=el.getBoundingClientRect(), controls=[...el.querySelectorAll('button,summary,input,a[href]')]
            const last=controls.filter(e=>e.getClientRects().length&&!e.closest('[hidden]')).at(-1)
            return !last || last.getBoundingClientRect().bottom <= r.bottom+1
          }),'the last control is covered')
          if (width===390 && id==='medrese') {
            assert.equal(await button.isEnabled(),true,'Medrese upgrade fixture must be buildable')
            await button.click(); await page.clock.runFor(150)
            const saved = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cities[0].game,SAVE_KEY)
            assert.equal(saved.queue.filter(job=>job.id==='medrese').length,1)
            await page.evaluate(() => window.__payitahtQa.close()); await page.clock.runFor(150)
            await page.evaluate(() => window.__payitahtQa.building('medrese'))
            await page.clock.runFor(120)
            if (await page.locator('.building-inspector-details').isVisible()) await page.locator('.building-inspector-details').click()
            await panel.waitFor()
            assert.equal(await footer.locator('.bp-upgrade-button').count(),0,'active job must replace the button')
            assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).cities[0].game.queue.filter(job=>job.id==='medrese').length,SAVE_KEY),1)

          }
        } else {
          await page.screenshot({animations:'disabled',path:path.join(out,id+'-390.png')})
        }
        await page.evaluate(() => window.__payitahtQa.close()); await page.clock.runFor(150)
        results.push({id,width,baseline})
      }
      await c.close()
    }
    if (!baseline) {
      for (const state of ['short','full','max','active-study']) {
        const fixture=structuredClone(seed), testGame=fixture.cities[0].game
        if(state==='short') Object.assign(testGame.resources,{gold:0,wood:0})
        if(state==='full') testGame.queue=['divan','konut','kereste'].map((id,i)=>({id,kind:'build',start:now+i*60000,end:now+(i+1)*60000}))
        if(state==='max') testGame.buildings.medrese=MAX_LEVEL.medrese
        if(state==='active-study') testGame.study={id:'tools',kind:'research',start:now-60000,end:now+600000}
        const c=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'block'})
        await skipGuide(c); await seedSave(c,fixture); await c.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
        const page=await c.newPage()
        page.on('pageerror',e=>errors.push(e.message))
        await page.clock.install({time:now}); await page.goto(qaOrigin('BUILDING_SUMMARY_QA_URL')); await enterGame(page)
        await page.waitForFunction(()=>document.documentElement.dataset.cityReady && window.__payitahtQa)
        await page.evaluate(()=>window.__payitahtQa.building('medrese'))
        await page.clock.runFor(120)
        if(await page.locator('.building-inspector-details').isVisible()) await page.locator('.building-inspector-details').click()
        const panel=page.getByRole('dialog',{name:BUILDINGS.medrese.name+' sayfası'})
        await panel.waitFor()
        const footer=panel.locator('.bp-action-footer'),button=footer.locator('.bp-upgrade-button')
        if(state==='max') {
          assert.equal(await button.count(),0)
          assert.match(await footer.innerText(),/En yüksek seviyeye/)
        } else if (state==='active-study') {
          const study=panel.locator('.bp-research-glance .bp-study')
          assert.equal(await study.locator('strong').first().innerText(),RESEARCH.tools.name)
          assert.equal(await panel.getByRole('button',{name:'Araştırmalara git',exact:true}).count(),1)
        } else {
          assert.equal(await button.isDisabled(),true)
          const summary = panel.getByRole('region', { name: 'Bina özeti' })
          if (state === 'full') {
            const notice = summary.getByRole('complementary', { name: 'İnşaat bekleme bilgisi' })
            assert.match(await notice.innerText(), /İnşaat sırası dolu.*İlk yuva Divanhane bitince açılır/s)
            assert.match(await notice.locator('time').getAttribute('datetime'), /^PT[1-9]\d*S$/)
          } else assert.match(await summary.locator('.bp-warn').innerText(), /Yeterli kaynak yok/)
        }
        await c.close()
        results.push({state,width:360})
      }
    }
    assert.deepEqual(errors,[])
    console.log(JSON.stringify(results))
  } finally { await browser.close() }
}
main().catch(err => { console.error(err); process.exitCode=1 })
