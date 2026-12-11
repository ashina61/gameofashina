const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { SAVE_KEY, skipGuide, enterGame, qaOrigin } = require('./lib/qa.cjs')
const { initialEmpire } = require('../lib/game/empire.ts')

const PREF = 'payitaht-ses', START=Date.UTC(2026,11,11,9)
async function check(browser,width) {
  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
  try {
    const fixture=initialEmpire(START,'standard-1x')
    await skipGuide(ctx)
    await ctx.addInitScript(([key,string,pref,quiet])=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,string)
      if(!localStorage.getItem(pref))localStorage.setItem(pref,JSON.stringify({music:!quiet,sfx:false,ambient:false,haptics:false}))
      const state={contexts:0,loops:0,drones:0,notes:0,haptics:0,resumes:0,suspends:0,state:'none',hidden:false}
      window.__soundQA=state
      Object.defineProperty(navigator,'vibrate',{configurable:true,writable:true,value:()=>{state.haptics++;return true}})
      const Native=window.AudioContext
      window.AudioContext=class extends Native {
        constructor(...args){
          super(...args); state.contexts++;state.state=this.state
          this.addEventListener('statechange',()=>{state.state=this.state})
        }
        resume(...args){state.resumes++;return super.resume(...args)}
        suspend(...args){state.suspends++;return super.suspend(...args)}
      }
      const running=new WeakMap()
      for(const C of [AudioBufferSourceNode,OscillatorNode]){
        const start=C.prototype.start,stop=C.prototype.stop
        C.prototype.start=function(...args){
          const k=this instanceof AudioBufferSourceNode&&this.loop?'loops':
            this instanceof OscillatorNode&&args.length===0&&this.frequency.value>30?'drones':null
          if(k){running.set(this,k);state[k]++}
          else if(args.length)state.notes++
          return start.apply(this,args)
        }
        C.prototype.stop=function(...args){
          const k=running.get(this)
          if(k){state[k]--;running.delete(this)}
          return stop.apply(this,args)
        }
      }
    },[SAVE_KEY,JSON.stringify(fixture),PREF,width===360])
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error('Page error:',e.message)})
    await page.clock.install({time:START})
    await page.goto(qaOrigin(),{waitUntil:'domcontentloaded'})
    await page.getByRole('button',{name:'Devam et',exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>window.__soundQA.contexts),0,'no context before gesture')
    await page.evaluate(()=>document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})))
    assert.equal(await page.evaluate(()=>window.__soundQA.contexts),0,'synthetic pointer does not unlock')
    await enterGame(page)
    await page.waitForFunction(()=>!!document.documentElement.dataset.cityReady)
    await page.addStyleTag({content:'html{font-size:130%!important} *,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'})
    await page.getByRole('button',{name:/^Hükümdar profili:/}).tap()
    await page.getByRole('button',{name:'Ayarları aç',exact:true}).tap()
    const sw=name=>page.getByRole('switch',{name,exact:true})
    await sw('Müzik').waitFor()
    if(width===360){
      assert.equal(await page.evaluate(()=>window.__soundQA.contexts),0,'fully muted title remains silent')
      await sw('Müzik').tap()
    }
    await page.waitForFunction(()=>window.__soundQA.state==='running'&&window.__soundQA.drones===2)
    assert.equal(await page.evaluate(()=>window.__soundQA.contexts),1)
    await sw('Ortam sesi').tap()
    await page.waitForFunction(()=>window.__soundQA.loops===1)
    await sw('Müzik').tap()
    await page.waitForFunction(()=>window.__soundQA.drones===0&&window.__soundQA.loops===1)
    await sw('Müzik').tap()
    await page.waitForFunction(()=>window.__soundQA.drones===2&&window.__soundQA.loops===1)
    await sw('Müzik').tap()
    await page.waitForFunction(()=>window.__soundQA.drones===0)
    const notes=()=>page.evaluate(()=>window.__soundQA.notes)
    const before=await notes()
    await sw('Efekt sesleri').tap()
    await page.waitForFunction(n=>window.__soundQA.notes>n,before)
    await sw('Efekt sesleri').tap()
    const noMoreNotes=await notes()
    const beforeHaptic=await page.evaluate(()=>window.__soundQA.haptics)
    await sw('Titreşim').tap()
    assert.equal(await page.evaluate(()=>window.__soundQA.haptics),beforeHaptic+1)
    assert.equal(await notes(),noMoreNotes,'haptics preview does not play sound')
    await sw('Titreşim').tap()
    await sw('Müzik').tap()
    await page.waitForFunction(()=>window.__soundQA.drones===2)
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__soundQA.hidden})
      window.__soundQA.hidden=true;document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForFunction(()=>window.__soundQA.state==='suspended'&&window.__soundQA.drones===0&&window.__soundQA.loops===0)
    await page.evaluate(()=>{window.__soundQA.hidden=false;document.dispatchEvent(new Event('visibilitychange'))})
    await page.waitForFunction(()=>window.__soundQA.state==='running'&&window.__soundQA.drones===2&&window.__soundQA.loops===1)
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
    await page.waitForFunction(()=>window.__soundQA.state==='suspended'&&window.__soundQA.drones===0&&window.__soundQA.loops===0)
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
    await page.waitForFunction(()=>window.__soundQA.state==='running'&&window.__soundQA.drones===2&&window.__soundQA.loops===1)
    assert.equal(await page.evaluate(()=>window.__soundQA.contexts),1,'same real Web Audio context')
    assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),PREF),{music:true,sfx:false,ambient:true,haptics:false})
    assert.deepEqual(errors,[])
    console.log(width,'one trusted context, independent switches, two background/return cycles, no stacked audio loops')
  }finally{await ctx.close()}
}
;(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']})
  try{for(const width of [390,360,430])await check(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
