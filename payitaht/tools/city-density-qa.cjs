const assert = require('node:assert/strict')
const {mkdir,writeFile} = require('node:fs/promises')
const {chromium} = require('playwright')
const {initialEmpire} = require('../lib/game/empire.ts')
const {OBJECTIVES} = require('../lib/game/engine.ts')
const {parcelPlot} = require('../lib/game/city-map/parcel-city.ts')
const {seedSave,skipGuide,enterGame,qaOrigin,SAVE_KEY} = require('./lib/qa.cjs')
const out=process.env.DENSITY_OUT || 'visual-review/city-density'
const plots=[['divan',20,0],['saray',10,1],['konut',15,2],['kahvehane',19,3],
 ['kereste',15,4],['elcilik',10,5],['cami',15,6],['kisla',15,7],['ambar',10,8],
 ['medrese',20,9],['carsi',10,10],['kara_pazar',15,11],['liman',10,25],['tersane',10,26]]
const span=(pts,axis)=>Math.max(...pts.map(p=>p[axis]))-Math.min(...pts.map(p=>p[axis]))
async function main(){
 await mkdir(out,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,
  args:['--no-sandbox','--enable-unsafe-swiftshader']})
 const results=[]
 try{
  for(const width of [360,390,430]){
   const c=await b.newContext({viewport:{width,height:780},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'})
   const now=Date.now(),seed=initialEmpire(now),g=seed.cities[0].game
   for(const [id,level,plot] of plots){g.buildings[id]=level;g.placement[id]=plot}
   g.claimed=OBJECTIVES.map(o=>o.id)
   g.queue=[{id:'kahvehane',kind:'build',start:now-1000,end:now+90000}]
   await skipGuide(c);await seedSave(c,seed)
   await c.addInitScript(()=>{localStorage.setItem('payitaht-qa','1');localStorage.setItem('payitaht-hafif','kapali')})
   const p=await c.newPage(),errors=[]; p.on('pageerror',e=>errors.push(e.message))
   await p.clock.install({time:now})
   await p.goto(qaOrigin());await enterGame(p)
   await p.waitForFunction(()=>!!document.documentElement.dataset.parcelReview)
   const snap=()=>p.evaluate(()=>{const d=document.documentElement.dataset;return {camera:JSON.parse(d.parcelCamera),pieces:JSON.parse(d.parcelReview)}})
   const initial=await snap();assert.equal(initial.pieces.length,plots.length)
   await p.screenshot({path:out+'/landing-'+width+'.png'})
   async function pan(x,y,zoom){await p.evaluate(detail=>document.dispatchEvent(new CustomEvent('payitaht-qa-camera',{detail})),{x,y,zoom});await p.waitForTimeout(250)}
   await pan(1575,1000,.28);await p.screenshot({path:out+'/town-'+width+'.png'})
   await pan(1405,1110,.65);await p.screenshot({path:out+'/neighborhood-'+width+'.png'})
   const checked=[]
   for(const id of ['kahvehane','ambar']){
    const city=initial.pieces.find(x=>x.id===id);const {x,y}=parcelPlot(city.index).center
    await pan(x,y,.70)
    const band=await p.evaluate(()=>({top:document.querySelector('.ika-top').getBoundingClientRect().bottom,bottom:document.querySelector('.ika-nav').getBoundingClientRect().top}))
    await p.touchscreen.tap(width/2,(band.top+band.bottom)/2)
    const inspector=p.locator('.building-inspector[data-building="'+id+'"]')
    await inspector.waitFor({timeout:8000});checked.push(id)
    const close=inspector.getByRole('button',{name:/kapat/i})
    if(await close.count())await close.tap();else await p.keyboard.press('Escape')
    await inspector.waitFor({state:'hidden',timeout:7000})
   }
   const firstCoffee=initial.pieces.find(x=>x.id==='kahvehane')
   await p.clock.fastForward(91_000)
   await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).cities[0].game.buildings.kahvehane===20,SAVE_KEY)
   await p.waitForFunction(before=>JSON.stringify(JSON.parse(document.documentElement.dataset.parcelReview).find(x=>x.id==='kahvehane').outline)!==before,JSON.stringify(firstCoffee.outline))
   const lastCoffee=(await snap()).pieces.find(x=>x.id==='kahvehane')
   const warehouse=initial.pieces.find(x=>x.id==='ambar')
   assert.equal(lastCoffee.index,firstCoffee.index)
   assert.ok(span(firstCoffee.outline,'x')>185,'The café should fill its original plot at stage 15')
   assert.ok(span(lastCoffee.outline,'x')>span(firstCoffee.outline,'x')+5,'The courtyard must grow on stage 20')
   assert.ok(span(warehouse.outline,'x')>220,'A level-10 warehouse should have a wider facade')
   const {x,y}=parcelPlot(lastCoffee.index).center
   await pan(x,y,.70)
   await p.screenshot({path:out+'/coffee-20-'+width+'.png'})
   assert.deepEqual(errors,[]);results.push({width,checked,camera:initial.camera,pieces:initial.pieces.map(q=>[q.id,q.index,...['x','y'].map(k=>+span(q.outline,k).toFixed(1)),+span(q.ground,'x').toFixed(1)])})
   await c.close()
  }
 }finally{await b.close()}
 await writeFile(out+'/report.json',JSON.stringify(results,null,2)+'\n')
 console.log(results.map(x=>[x.width,x.checked,x.pieces.length,x.camera]))
}
main().catch(e=>{console.error(e);process.exitCode=1})
