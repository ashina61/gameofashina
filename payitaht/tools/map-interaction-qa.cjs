/* Touch audit of the compiled game. No QA hook invokes the actions under test. */
const assert=require('node:assert/strict');const fs=require('node:fs/promises');const {chromium}=require('playwright');require('tsx/cjs');
const {initialEmpire,shipmentDuration,parseEmpire}=require('../lib/game/empire.ts');const {OBJECTIVES}=require('../lib/game/engine.ts');
const {SAVE_KEY,enterGame,skipGuide,seedSave,qaOrigin}=require('./lib/qa.cjs');
// Wait for GameShell to re-arm its history entry before traversing the next layer.
async function back(p){
 await p.waitForFunction(()=>history.state?.payitaht===1);
 await p.goBack();
}
const camera=p=>p.locator('.world-map-scroll .map-viewport').evaluate(el=>({scale:Number(el.dataset.mapScale),left:el.scrollLeft,top:el.scrollTop}));
(async()=>{
const root='visual-review/map-interactions';await fs.mkdir(root,{recursive:true});const results=[];
for(const width of [360,390,430]){
 const b=await chromium.launch({executablePath:process.env.QA_CHROME_PATH,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
 const now=Date.now(),e=initialEmpire(now),g=e.cities[0].game;g.buildings.divan=20;g.claimed=OBJECTIVES.map(o=>o.id);
 for(const id of Object.keys(g.buildings))if(id!=='divan'){g.buildings[id]=0;g.placement[id]=null;}
 for(const [id,index]of [['cami',2],['kisla',6],['medrese',9],['muze',3],['konut',10],['ambar',11]]){g.buildings[id]=20;g.placement[id]=index;}
 e.nextId=3;e.cities.push({...structuredClone(e.cities[0]),id:'city-2',islandId:'zeytin',name:'Üsküdar'});
 g.forest.workers=0;e.cities[1].game.forest.workers=0;
 e.cities[1].game.mine.specialty='kahve';e.cities[1].game.mine.level=3;e.cities[1].game.mine.miners=0;
 e.shipments.push({id:'audit-cargo',from:e.cities[0].id,to:'city-2',resource:'wood',amount:100,ships:1,eta:now+shipmentDuration(e,'city-2',100)/2});
 parseEmpire(JSON.stringify(e));
 const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});await skipGuide(c);await seedSave(c,e);await c.addInitScript(()=>localStorage.setItem('payitaht-qa','1'));
 const p=await c.newPage(),errors=[];p.setDefaultTimeout(15000);p.on('pageerror',x=>errors.push(x.message));
 await p.goto(qaOrigin());await enterGame(p);await p.waitForFunction(()=>document.documentElement.dataset.cityReady&&document.documentElement.dataset.parcelReview);
 await p.waitForTimeout(300);await p.screenshot({path:`${root}/city-${width}.png`});
 await p.locator('[data-nav=island]').tap();await p.locator('.island-map').waitFor();
 assert.match(await p.locator('.island-bg').getAttribute('src'),/sahil.webp/);
 await p.waitForTimeout(300);await p.screenshot({path:`${root}/island-${width}.png`});
 const region=p.getByRole('button',{name:'Yerleşim bölgesi 1',exact:true});const box=await region.boundingBox();assert.ok(box.width>=44&&box.height>=44);await region.tap();
 await p.getByText('Bu adadaki şehrin', {exact:false}).waitFor();await p.waitForTimeout(300);await p.screenshot({path:`${root}/settlement-${width}.png`});
 await back(p);await p.locator('.map-inspection').waitFor({state:'hidden'});assert.equal(await p.locator('.island-map').isVisible(),true);
 await p.locator('.island-mine').tap();await p.getByRole('dialog').waitFor();await p.locator('.bp-island-register .bp-close').tap();
 await p.locator('[data-nav=map]').tap();await p.locator('.world-map').waitFor();await p.waitForTimeout(300);await p.screenshot({path:`${root}/world-${width}.png`});
 const marker=p.locator('.wm-activity').first();const hit=await marker.boundingBox();await p.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);const activityDialog=p.getByRole('dialog',{name:'Harita hareketi',exact:true});await activityDialog.waitFor();await activityDialog.getByText('100 Kereste',{exact:false}).waitFor();
 await p.waitForTimeout(300);await p.screenshot({path:`${root}/shipment-${width}.png`});
 await back(p);await activityDialog.waitFor({state:'hidden'});assert.equal(await p.locator('.world-map').isVisible(),true);
 await p.locator('.world-map').getByRole('button',{name:'Haritayı yakınlaştır',exact:true}).tap();
 await p.waitForFunction(()=>Number(document.querySelector('.world-map-scroll .map-viewport')?.dataset.mapScale)>1);
 await p.getByLabel('Harita hareketleri',{exact:true}).selectOption('cargo:audit-cargo');
 await activityDialog.waitFor();
 await p.getByRole('button',{name:'Hedef adayı göster',exact:true}).tap();
 const savedCamera=await camera(p);
 await p.getByRole('button',{name:'Adayı gör',exact:true}).tap();
 assert.match(await p.locator('.island-bg').getAttribute('src'),/zeytin.webp/);
 await p.locator('.island-mine').tap();
 const mine=p.getByRole('dialog',{name:'Kahve madeni',exact:true});
 assert.equal(await p.locator('.island-mine').getAttribute('aria-pressed'),'true');
 await mine.getByText('Üretim / dk',{exact:true}).waitFor();
 await p.waitForTimeout(350);await p.screenshot({path:`${root}/resource-${width}.png`});
 await back(p);await mine.waitFor({state:'hidden'});
 assert.match(await p.locator('.island-bg').getAttribute('src'),/zeytin.webp/);
 assert.equal(await p.locator('.world-map').count(),0);
 assert.equal(await p.locator('.island-mine').getAttribute('aria-pressed'),'false');
 assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).activeCityId,SAVE_KEY),e.cities[0].id);
 await back(p);await p.getByRole('dialog',{name:'Zeytin Adası adası',exact:true}).waitFor();
 await p.waitForFunction(scale=>Number(document.querySelector('.world-map-scroll .map-viewport')?.dataset.mapScale)===scale,savedCamera.scale);
 const restored=await camera(p);assert.ok(Math.abs(restored.left-savedCamera.left)<=1 && Math.abs(restored.top-savedCamera.top)<=1);
 await back(p);await p.getByRole('dialog',{name:'Zeytin Adası adası',exact:true}).waitFor({state:'hidden'});
 assert.equal(await p.locator('.world-map').isVisible(),true);
 await p.locator('.world-map').getByLabel('Ada seç',{exact:true}).selectOption('zeytin');
 await p.getByRole('button',{name:'Adayı gör',exact:true}).tap();
 await p.locator('.island-mine').tap();
 await p.getByRole('button',{name:'Madeni yönet',exact:true}).tap();
 await p.getByRole('tab',{name:'Üretim',exact:true}).waitFor();
 await p.getByRole('button',{name:'Bir artır',exact:true}).tap();
 await p.getByRole('button',{name:'1 madenci ata',exact:true}).tap();
 await p.waitForFunction(key=>{const s=JSON.parse(localStorage.getItem(key));return s.activeCityId==='city-2'&&s.cities[1].game.mine.miners===1},SAVE_KEY);
 const saved=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);assert.equal(saved.cities[0].game.mine.miners,e.cities[0].game.mine.miners);
 await back(p);await p.locator('.bp-island-register').waitFor({state:'hidden'});
 assert.match(await p.locator('.island-bg').getAttribute('src'),/zeytin.webp/);
 await p.getByLabel('Ada seç',{exact:true}).selectOption('sahil');
 await p.locator('.island-forest').tap();await p.getByRole('button',{name:'Ormanı yönet',exact:true}).waitFor();
 assert.equal(await p.locator('.island-forest').getAttribute('aria-pressed'),'true');
 await p.getByRole('button',{name:'Ormanı yönet',exact:true}).tap();
 await p.getByRole('tab',{name:'Üretim',exact:true}).waitFor();
 assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).activeCityId,SAVE_KEY),e.cities[0].id);
 await p.getByRole('button',{name:'Bir artır',exact:true}).tap();
 await p.getByRole('button',{name:'1 oduncu ata',exact:true}).tap();
 await p.waitForFunction(key=>{const s=JSON.parse(localStorage.getItem(key));return s.cities[0].game.forest.workers===1},SAVE_KEY);
 const forestSave=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY);
 assert.equal(forestSave.cities[1].game.forest.workers,0);
 assert.equal(forestSave.cities[1].game.mine.miners,1);
 await p.locator('.bp-island-register .bp-close').tap();
 await p.getByLabel('Ada seç',{exact:true}).selectOption('hisarada');await p.locator('.island-forest').tap();await p.getByRole('dialog',{name:'Ada ormanı',exact:true}).getByText('Henüz kolonin yok',{exact:false}).waitFor();await back(p);await p.getByRole('dialog',{name:'Ada ormanı',exact:true}).waitFor({state:'hidden'});assert.equal(await p.locator('.island-forest').getAttribute('aria-pressed'),'false');await p.locator('.island-forest').tap();await p.getByRole('dialog',{name:'Ada ormanı',exact:true}).getByRole('button',{name:'Koloni şartlarını gör',exact:true}).tap();
 await p.getByRole('button',{name:'Koloni kur',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Koloni kur',exact:true}).isDisabled(),true);
 await p.waitForTimeout(300);await p.screenshot({path:`${root}/foreign-${width}.png`});
 assert.deepEqual(errors,[]);results.push({width,passed:true});
 }finally{await b.close();}
}
await fs.writeFile(`${root}/results.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1});
