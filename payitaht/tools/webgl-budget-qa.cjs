/* Reference benchmark, not a physical-device FPS/VRAM claim. No game-code hooks. */
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const { chromium } = require('playwright')
const { initialEmpire, parseEmpire } = require('../lib/game/empire.ts')
const { enterGame, qaOrigin, seedSave, skipGuide } = require('./lib/qa.cjs')

const width=390, height=844, sampleMs=4000
const repetitions=Number(process.env.WEBGL_BUDGET_REPS??3)
assert.ok(Number.isInteger(repetitions)&&repetitions>=1&&repetitions<=5,'WEBGL_BUDGET_REPS must be 1–5')
const ms=n=>Math.round(n*100)/100
const mib=n=>ms(n/1024/1024)
const quantile=(a,p)=>a[Math.max(0,Math.ceil(a.length*p)-1)]

function installProbe(){
  const native=HTMLCanvasElement.prototype.getContext
  const states=new Map()
  function hook(gl,name,after){
    const original=gl[name].bind(gl)
    gl[name]=(...args)=>{const value=original(...args);after(args,value);return value}
  }
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
    const gl=native.call(this,kind,...args)
    if(!gl||!/^(webgl2?|experimental-webgl)$/.test(kind)||states.has(gl))return gl
    const canvas=gl.canvas, textures=new Map(), units=new Map()
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    const s={canvas,textures,kind,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),clears:0,clearTimes:[]}
    states.set(gl,s)
    let unit=gl.TEXTURE0, framebuffer=null
    hook(gl,'activeTexture',([next])=>{unit=next})
    hook(gl,'bindTexture',([target,next])=>{if(target===gl.TEXTURE_2D)units.set(unit,next)})
    hook(gl,'createTexture',(_,tex)=>{if(tex)textures.set(tex,new Map())})
    hook(gl,'deleteTexture',([tex])=>{textures.delete(tex)})
    hook(gl,'texImage2D',a=>{
      const [target,level,internal]=a
      if(target!==gl.TEXTURE_2D)return
      const tex=textures.get(units.get(unit));if(!tex)return
      const source=a[5], fromSource=a.length===6
      const w=fromSource?(source?.naturalWidth||source?.videoWidth||source?.width):a[3]
      const h=fromSource?(source?.naturalHeight||source?.videoHeight||source?.height):a[4]
      const format=fromSource?a[3]:a[6], type=fromSource?a[4]:a[7]
      const rgba=(internal===gl.RGBA||internal===gl.RGBA8)&&format===gl.RGBA&&type===gl.UNSIGNED_BYTE
      tex.set(level,rgba&&w>0&&h>0?{w,h}:null)
    })
    if(typeof gl.texStorage2D==='function')hook(gl,'texStorage2D',([target,count,format,w,h])=>{
      if(target!==gl.TEXTURE_2D)return
      const tex=textures.get(units.get(unit));if(!tex)return
      for(let i=0;i<count;i++)tex.set(i,format===gl.RGBA8?{w:Math.max(1,w>>i),h:Math.max(1,h>>i)}:null)
    })
    hook(gl,'compressedTexImage2D',([target,level])=>{if(target===gl.TEXTURE_2D)textures.get(units.get(unit))?.set(level,null)})
    hook(gl,'generateMipmap',([target])=>{
      if(target!==gl.TEXTURE_2D)return
      const tex=textures.get(units.get(unit)), base=tex?.get(0)
      if(!base)return
      let {w,h}=base, level=0
      while(w>1||h>1){w=Math.max(1,w>>1);h=Math.max(1,h>>1);tex.set(++level,{w,h})}
    })
    hook(gl,'bindFramebuffer',([target,next])=>{if(target!==gl.READ_FRAMEBUFFER)framebuffer=next})
    hook(gl,'clear',()=>{if(!framebuffer){s.clears++;s.clearTimes.push(performance.now());if(s.clearTimes.length>4000)s.clearTimes.shift()}})
    canvas.addEventListener('webglcontextlost',()=>{textures.clear();units.clear()})
    return gl
  }
  window.__cityBudget=(from=Infinity)=>[...states.values()].filter(s=>s.canvas.isConnected&&s.canvas.closest('.city-canvas')).map(s=>{
    let bytes=0, present=0, unknown=0
    for(const levels of s.textures.values()){
      if(levels.size)present++
      for(const lv of levels.values()){
        if(lv)bytes+=lv.w*lv.h*4
        else unknown++
      }
    }
    return {kind:s.kind,renderer:s.renderer,bytes,present,unknown,clears:s.clears,clearTimes:s.clearTimes.filter(t=>t>=from),width:s.canvas.width,height:s.canvas.height}
  })
}

function makeFixture(kind,late){
  const now=Date.now()
  const save=kind==='new'?initialEmpire(now):parseEmpire(late)
  assert.ok(save?.cities.length,'invalid test fixture')
  for(const c of save.cities){c.game.updatedAt=now;c.game.queue=[];c.game.drills=[];c.game.study=null}
  save.threats=[];save.sieges=[];save.missions=[];save.shipments=[];save.nextThreat={}
  if(save.world){save.world.wars=[];save.world.start=now}
  return save
}

async function sample(page,label){
  const raw=await page.evaluate(duration=>new Promise(resolve=>{
    const before=window.__cityBudget()[0], gaps=[], stamp=performance.now()
    let first=null,last=null
    function visit(t){
      if(first===null)first=t
      if(last!==null)gaps.push(t-last)
      last=t
      if(t-first<duration)requestAnimationFrame(visit)
      else resolve({before,after:window.__cityBudget(stamp)[0],gaps,elapsed:t-first})
    }
    requestAnimationFrame(visit)
  }),sampleMs)
  const b=raw.after
  assert.ok(raw.before&&b&&b.bytes>0&&b.present>0,'no live city WebGL textures')
  assert.equal(b.unknown,0,'unaccounted format: estimate would be incomplete')
  const ord=[...raw.gaps].sort((a,b)=>a-b)
  assert.ok(ord.length>3,'insufficient animation-frame samples')
  const drawGaps=b.clearTimes.slice(1).map((t,i)=>t-b.clearTimes[i]).sort((a,b)=>a-b)
  const round={label,textureMiB:mib(b.bytes),textureBytes:b.bytes,textures:b.present,unknownLevels:b.unknown,
    frameP50Ms:ms(quantile(ord,.5)),frameP95Ms:ms(quantile(ord,.95)),
    rafHz:ms(raw.gaps.length*1000/raw.elapsed),cityMainClears:b.clears-raw.before.clears,
    cityClearHz:ms(b.clearTimes.length*1000/raw.elapsed),
    cityClearP95Ms:drawGaps.length?ms(quantile(drawGaps,.95)):null,
    sampledMs:ms(raw.elapsed),canvas:[b.width,b.height],renderer:b.renderer,context:b.kind}
  console.log(JSON.stringify(round))
  return round
}

async function waitForCoveredCity(page){
  // The island DOM can commit before the city pause effect runs. Confirm
  // the actual GL draw counter settles, then start the four-second sample.
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    let count=window.__cityBudget()[0]?.clears, stableSince=performance.now(), frame
    const timeout=setTimeout(()=>{
      cancelAnimationFrame(frame)
      reject(new Error('Covered city did not settle within 8 seconds'))
    },8000)
    function step(){
      const now=performance.now(), next=window.__cityBudget()[0]?.clears
      if(next!==count){count=next;stableSince=now}
      if(next!==undefined&&now-stableSince>=750){clearTimeout(timeout);resolve();return}
      frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
  }))
}

async function session(browser,kind,index,late){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'})
  try{
    const seed=makeFixture(kind,late)
    await skipGuide(ctx);await seedSave(ctx,seed);await ctx.addInitScript(installProbe)
    await ctx.addInitScript(()=>localStorage.setItem('payitaht-qa','1'))
    const page=await ctx.newPage(),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(qaOrigin('WEBGL_BUDGET_QA_URL'),{waitUntil:'domcontentloaded'})
    await enterGame(page)
    const ready=()=>page.waitForFunction(()=>!!document.documentElement.dataset.cityReady&&window.__cityBudget().length===1)
    await ready()
    await page.evaluate(()=>document.fonts.ready.then(()=>undefined))
    const start=await sample(page,`${kind}-${index}:city`)
    assert.ok(start.cityMainClears>0,'visible city did not render')
    const returns=[]
    for(let i=1;i<=3;i++){
      await page.evaluate(()=>window.__payitahtQa.island())
      await page.locator('.island-view').waitFor()
      if(i===1){
        await waitForCoveredCity(page)
        const hidden=await sample(page,`${kind}-${index}:island`)
        assert.equal(hidden.cityMainClears,0,'covered city should sleep')
        returns.push(hidden)
      }
      await page.evaluate(()=>window.__payitahtQa.close())
      await page.locator('.island-view').waitFor({state:'hidden'})
      await ready()
    }
    const resumed=await sample(page,`${kind}-${index}:city-return`)
    assert.ok(resumed.cityMainClears>0,'city remained asleep after return')
    assert.equal(resumed.textureBytes,start.textureBytes,'same city texture allocation changed after 3 cycles')
    assert.equal(resumed.textures,start.textures,'same city texture count changed after 3 cycles')
    assert.deepEqual(errors,[])
    const placed=await page.evaluate(()=>JSON.parse(document.documentElement.dataset.parcelReview??'[]').length)
    return {kind,run:index,buildings:placed,frames:[start,...returns,resumed]}
  }finally{await ctx.close()}
}

async function main(){
  const late=await fs.readFile('tools/fixtures/late-game.json','utf8')
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  const report={test:'WebGL texture estimate and RAF',viewport:[width,height],dpr:1,repetitions,sampleMs,
    browser:browser.version(),cpu:os.cpus()[0].model,sessions:[]}
  try{
    for(let i=1;i<=repetitions;i++)for(const kind of ['new','dense'])report.sessions.push(await session(browser,kind,i,late))
  }finally{await browser.close()}
  await fs.writeFile(process.env.WEBGL_BUDGET_OUT??'/tmp/payitaht-webgl-budget.json',JSON.stringify(report,null,2)+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
