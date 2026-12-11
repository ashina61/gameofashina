/* Touch audit of the compiled game. No QA hook invokes the actions under test. */
const assert=require('node:assert/strict');const fs=require('node:fs/promises');const {chromium}=require('playwright');require('tsx/cjs');
const {initialEmpire,shipmentDuration,parseEmpire}=require('../lib/game/empire.ts');const {OBJECTIVES,travelFactor}=require('../lib/game/engine.ts');
const {SAVE_KEY,enterGame,skipGuide,seedSave,qaOrigin}=require('./lib/qa.cjs');
// Wait for GameShell to re-arm its history entry before traversing the next layer.
async function back(p){
 await p.waitForFunction(()=>history.state?.payitaht===1);
 await p.goBack();
}
const camera=p=>p.locator('.world-map-scroll .map-viewport').evaluate(el=>({scale:Number(el.dataset.mapScale),left:el.scrollLeft,top:el.scrollTop}));
const stored = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
const closeGame = page => Promise.all([
 page.waitForEvent('close', {timeout:15000}), page.close({runBeforeUnload:true}),
]);
const workforce = empire => Object.fromEntries(empire.cities.map(({id,game}) => [
 id, {miners:game.mine.miners, loggers:game.forest.workers, coffee:game.luxury.kahve, wood:game.resources.wood},
]));
async function reopen(context, at, errors) {
 const page=await context.newPage();
 page.setDefaultTimeout(15000);
 page.on('pageerror', error=>errors.push(error.message));
 await page.addInitScript(now=>{ Date.now=()=>now; },at);
 await page.goto(qaOrigin());
 await enterGame(page);
 await page.waitForFunction(()=>Number(document.documentElement.dataset.cityReady)>0);
 return page;
}
async function verifyWorkerReopens(context, page, errors, root, width) {
 const before=await stored(page), start=workforce(before);
 const home='city-1', colony='city-2';
 const firstAt=Math.max(...before.cities.map(city=>city.game.updatedAt))+60_000;
 // Do not confuse merchant cargo arriving with workers producing wood.
 assert.ok(before.shipments.some(shipment=>shipment.id==='audit-cargo'&&shipment.eta>firstAt+60_000));
 function verify(data, previous, active) {
  const stock=workforce(data);
  assert.equal(data.activeCityId,active);
  assert.equal(stock[home].miners,start[home].miners);
  assert.equal(stock[home].loggers,1);
  assert.equal(stock[colony].miners,1);
  assert.equal(stock[colony].loggers,0);
  assert.equal(stock[home].coffee,start[home].coffee);
  assert.equal(stock[colony].wood,start[colony].wood);
  assert.ok(stock[colony].coffee>previous[colony].coffee,'only the colony produces coffee');
  assert.ok(stock[home].wood>previous[home].wood,'the capital forest produces wood');
  return stock;
 }
 await closeGame(page);
 const first=await reopen(context,firstAt,errors);
 const firstStock=verify(await stored(first),start,home);
 await first.locator('[data-nav=island]').tap();
 await first.locator('.island-forest').tap();
 const loggers=first.getByRole('slider',{name:'Oduncu sayısı',exact:true});
 await loggers.waitFor();
 assert.equal(await loggers.inputValue(),'1');
 await first.locator('.bp-island-register .bp-close').tap();
 await first.getByLabel('Ada seç',{exact:true}).selectOption('zeytin');
 await first.locator('.island-mine').tap();
 const coffee=first.getByRole('dialog',{name:'Kahve madeni',exact:true});
 await coffee.getByRole('button',{name:'Madeni yönet',exact:true}).tap();
 const miners=first.getByRole('slider',{name:'Madenci sayısı',exact:true});
 await miners.waitFor();
 assert.equal(await miners.inputValue(),'1');
 await first.screenshot({path:root+'/workforce-reopen-'+width+'.png'});
 await first.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).activeCityId==='city-2',SAVE_KEY);
 await closeGame(first);

 const second=await reopen(context,firstAt+60_000,errors);
 verify(await stored(second),firstStock,colony);
 await second.getByRole('button',{name:/^Şehir: Üsküdar/}).waitFor();
 await closeGame(second);
 return { capitalLoggers:1, colonyMiners:1, persistedTwoReopens:true };
}

async function verifyCrowdedTraffic(browser, width, root) {
 const now=Date.now(), empire=initialEmpire(now);
 const home=empire.cities[0];
 home.game.claimed=OBJECTIVES.map(o=>o.id);
 home.game.buildings.divan=3;
 empire.nextId=3;
 empire.cities.push({...structuredClone(home),id:'city-2',islandId:'zeytin',name:'Üsküdar'});
 const duration=shipmentDuration(empire,'city-2',100);
 empire.shipments.push({id:'dense-wood',from:home.id,to:'city-2',resource:'wood',amount:100,ships:1,eta:now+duration*.9});
 const { world, seaMinutes }=require('../lib/game/rivals.ts');
 const deliveryDuration=seaMinutes('sahil','zeytin')*60_000*travelFactor(empire.cities[1].game);
 world(empire).deliveries.push({id:'dense-market',cityId:'city-2',good:'mermer',amount:100,eta:now+deliveryDuration*.9,from:'Kemerkale'});
 const target=require('../lib/game/expeditions.ts').NPC_SETTLEMENTS.find(n=>n.islandId==='zeytin');
 empire.missions=[{id:'dense-army',cityId:home.id,npcId:target.id,kind:'raid',units:{mizrakci:5},departAt:now-60_000,arriveAt:now+540_000,returnAt:now+1_140_000,resolved:false,loot:{gold:0,wood:0}}];
 parseEmpire(JSON.stringify(empire));
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 try {
  await skipGuide(context);
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(time=>{Date.now=()=>time},now);
  await seedSave(page,empire);
  await page.goto(qaOrigin());await enterGame(page);
  await page.locator('[data-nav=map]').tap();
  const map=page.locator('.world-map'), cluster=map.getByRole('button',{name:'3 deniz hareketini göster',exact:true});
  await cluster.waitFor();
  assert.equal(await map.locator('.wm-activity').count(),1);
  const homeMarker=map.getByRole('button',{name:/^Sahil Adası/});
  await homeMarker.tap();
  await map.getByRole('dialog',{name:'Sahil Adası adası',exact:true}).waitFor();
  await back(page);
  await map.getByRole('dialog',{name:'Sahil Adası adası',exact:true}).waitFor({state:'hidden'});
  await map.getByRole('button',{name:'Haritayı yakınlaştır',exact:true}).tap();
  await page.waitForFunction(()=>Number(document.querySelector('.world-map-scroll .map-viewport')?.dataset.mapScale)>1);
  await cluster.scrollIntoViewIfNeeded();
  const prev=await camera(page), before=await stored(page);
  for(const label of [/100 Kereste/,/Yapay rakipten gelen ticaret yükü/,/Askerî sefer/]){
   const hit=await cluster.boundingBox();
   await page.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);
   const groups=map.getByRole('dialog',{name:'Deniz hareketleri',exact:true});
   await groups.getByRole('heading',{name:'Deniz hareketleri · 3',exact:true}).waitFor();
   assert.equal(await groups.locator('.wm-traffic-list button').count(),3);
   if(width===390&&label.source==='100 Kereste') { await page.waitForTimeout(320); await page.screenshot({path:`${root}/deniz-hareketleri-390.png`}); }
   await groups.getByRole('button',{name:label}).tap();
   const details=map.getByRole('dialog',{name:'Harita hareketi',exact:true});
   await details.getByRole('heading',{name:label.source==='Askerî sefer'?'Sefer hareketi':'Ticaret filosu',exact:true}).waitFor();
   if(label.source!=='Askerî sefer') await details.getByText(label).waitFor();
   await back(page);
   await details.waitFor({state:'hidden'});
   assert.deepEqual(await camera(page),prev);
  }
  await page.keyboard.press('Tab'); await cluster.focus(); await page.keyboard.press('Enter');
  const keyboardCluster=map.getByRole('dialog',{name:'Deniz hareketleri',exact:true});
  await page.waitForFunction(()=>document.activeElement?.matches('.map-inspection .bp-close'));
  await keyboardCluster.getByRole('button',{name:/100 Kereste/}).focus();
  await page.keyboard.press('Enter');
  const keyboardDetail=map.getByRole('dialog',{name:'Harita hareketi',exact:true});
  await keyboardDetail.waitFor();
  await page.waitForFunction(()=>document.activeElement?.matches('.map-inspection .bp-close'));
  await page.keyboard.press('Escape'); await keyboardDetail.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement?.matches('.wm-traffic-cluster'));
  assert.deepEqual(await camera(page),prev);
  const after=await stored(page);
  assert.deepEqual(after.shipments,before.shipments);
  assert.deepEqual(after.missions,before.missions);
  assert.deepEqual(after.world.deliveries,before.world.deliveries);
 } finally { await context.close(); }
}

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
 const { world, rivalState } = require('../lib/game/rivals.ts');
 world(e);
 Object.assign(rivalState(e,'r-lale'),{relation:40,treaties:['baris']});
 rivalState(e,'r-cinar').relation=-40;

 e.cities[1].game.mine.specialty='kahve';e.cities[1].game.mine.level=3;e.cities[1].game.mine.miners=0;
 e.shipments.push({id:'audit-cargo',from:e.cities[0].id,to:'city-2',resource:'wood',amount:100,ships:1,eta:now+Math.max(300_000,shipmentDuration(e,'city-2',100)/2)});
 const { NPC_SETTLEMENTS } = require('../lib/game/expeditions.ts');
 const zeytinTarget=NPC_SETTLEMENTS.find(n=>n.islandId==='zeytin');
 e.missions=[{id:'audit-army',cityId:e.cities[0].id,npcId:zeytinTarget.id,kind:'raid',units:{mizrakci:5},departAt:now-300_000,arriveAt:now+300_000,returnAt:now+900_000,resolved:false,loot:{gold:0,wood:0}}];
 parseEmpire(JSON.stringify(e));
 const c=await b.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});await skipGuide(c);await c.addInitScript(()=>localStorage.setItem('payitaht-qa','1'));
 const p=await c.newPage(),errors=[];await seedSave(p,e);p.setDefaultTimeout(15000);p.on('pageerror',x=>errors.push(x.message));
 await p.goto(qaOrigin());await enterGame(p);await p.waitForFunction(()=>document.documentElement.dataset.cityReady&&document.documentElement.dataset.parcelReview);
 await p.waitForTimeout(300);await p.screenshot({path:`${root}/city-${width}.png`});
 await p.locator('[data-nav=island]').tap();await p.locator('.island-map').waitFor();
 assert.match(await p.locator('.island-bg').getAttribute('src'),/sahil.webp/);
 await p.waitForTimeout(300);await p.screenshot({path:`${root}/island-${width}.png`});
 const region=p.getByRole('button',{name:'Yerleşim bölgesi 1',exact:true});const box=await region.boundingBox();assert.ok(box.width>=44&&box.height>=44);await region.tap();
 await p.getByText('Bu adadaki şehrin', {exact:false}).waitFor();await p.waitForTimeout(300);await p.screenshot({path:`${root}/settlement-${width}.png`});
 assert.equal(await region.getAttribute('aria-pressed'),'true');
 await back(p);await p.locator('.map-inspection').waitFor({state:'hidden'});assert.equal(await p.locator('.island-map').isVisible(),true);
 assert.equal(await region.getAttribute('aria-pressed'),'false');
 await p.keyboard.press('Tab');
 await region.focus();
 await p.keyboard.press('Enter');
 const regionSheet=p.locator('.map-inspection');
 await regionSheet.getByRole('button',{name:'Kapat',exact:true}).waitFor();
 await p.waitForFunction(()=>document.activeElement?.matches('.map-inspection .bp-close'));
 await p.keyboard.press('Escape');
 await regionSheet.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Yerleşim bölgesi 1');
 await p.locator('.island-mine').tap();await p.getByRole('dialog').waitFor();await p.locator('.bp-island-register .bp-close').tap();
 const checks=[['.island-npc','Escape'],['.island-rival','Back'],['.island-mine','Escape'],['.island-forest','Back'],['.island-toolbar [aria-haspopup=dialog]','Escape']];
 for (const [selector,key] of checks) {
   const trigger=p.locator(selector).first();
   await p.keyboard.press('Tab');
   await trigger.focus();
   await p.keyboard.press('Enter');
   await p.waitForFunction(()=>document.activeElement?.matches('.bp[role=dialog]:not(.bp-sheet)'));
   if(key==='Back') await back(p); else await p.keyboard.press(key);
   await p.waitForFunction(s=>document.activeElement===document.querySelector(s),selector);
   assert.equal(await p.locator('.island-map').isVisible(),true);
 }
 await p.locator('.island-city').focus();
 await p.keyboard.press('Enter');
 await p.locator('.island-view').waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.matches('[data-nav=city][aria-current=page]'));
 await p.locator('[data-nav=map]').tap();await p.locator('.world-map').waitFor();await p.waitForTimeout(300);await p.screenshot({path:`${root}/world-${width}.png`});
 const worldView=p.locator('.world-map');
 const worldLayer=worldView.getByLabel('Harita katmanı',{exact:true});
 await worldLayer.selectOption('ownership');
 const homeMark=worldView.getByRole('button',{name:/^Sahil Adası/});
 assert.match(await homeMark.getAttribute('aria-description'),/Şehrin var · 1 rakip/);
 await p.keyboard.press('Tab');
 await homeMark.focus();
 await p.keyboard.press('Space');
 const homeSheet=worldView.getByRole('dialog',{name:'Sahil Adası adası',exact:true});
 await homeSheet.waitFor();
 assert.equal(await homeMark.getAttribute('aria-pressed'),'true');
 await p.waitForFunction(()=>document.activeElement?.matches('.map-inspection .bp-close'));
 await back(p);await homeSheet.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')?.startsWith('Sahil Adası ['));
 assert.equal(await homeMark.getAttribute('aria-pressed'),'false');
 await p.keyboard.press('Enter');
 await homeSheet.waitFor();
 await p.waitForFunction(()=>document.activeElement?.matches('.map-inspection .bp-close'));
 await p.keyboard.press('Escape'); await homeSheet.waitFor({state:'hidden'});
 assert.equal(await worldView.isVisible(),true);
 await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')?.startsWith('Sahil Adası ['));
 const mercan=worldView.getByRole('button',{name:/^Mercan Adası/});
 await p.keyboard.press('Tab'); await mercan.focus(); await p.keyboard.press('Enter');
 const mercanSheet=worldView.getByRole('dialog',{name:'Mercan Adası adası',exact:true});
 const viewMercan=mercanSheet.getByRole('button',{name:'Adayı gör',exact:true});
 await viewMercan.focus(); await p.keyboard.press('Enter');
 const previewBack=p.getByRole('button',{name:'Dünya haritasına dön',exact:true});
 await previewBack.waitFor();
 await p.waitForFunction(()=>document.activeElement?.matches('[data-map-preview-back]'));
 await p.keyboard.press('Enter'); await mercanSheet.waitFor();
 await p.waitForFunction(()=>document.activeElement?.matches('[data-map-open-island]'));
 await p.keyboard.press('Enter'); await previewBack.waitFor();
 const flag=p.locator('.island-settle[data-coastal-site]').first();
 const site=await flag.getAttribute('data-coastal-site');
 await flag.focus(); await p.keyboard.press('Enter'); await mercanSheet.waitFor();
 await p.waitForFunction(()=>document.activeElement?.matches('.world-map .map-inspection .bp-close'));
 assert.equal(await mercanSheet.locator('select').first().inputValue(),site);
 await p.keyboard.press('Escape'); await mercanSheet.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.matches('.wm-island[data-map-island=mercan]'));
 await worldLayer.selectOption('ownership');
 await worldView.getByLabel('Ada seç',{exact:true}).selectOption('zeytin');
 const ownedInfo=worldView.getByRole('region',{name:'Ada sahipliği',exact:true});
 await ownedInfo.getByText('Senin şehrin: Üsküdar', {exact:false}).waitFor();
 await worldLayer.selectOption('diplomacy');
 const dip=worldView.getByRole('region',{name:'Ada diplomasisi',exact:true});
 await dip.getByText('Barış anlaşması',{exact:true}).waitFor();
 await dip.getByText('Gergin',{exact:true}).waitFor();
 if(width===390){
   await dip.scrollIntoViewIfNeeded();
   await p.screenshot({path:`${root}/diplomasi-390.png`});
 }
 await worldLayer.selectOption('base');
 await back(p);
 await worldView.getByRole('dialog',{name:'Zeytin Adası adası',exact:true}).waitFor({state:'hidden'});
 await worldView.getByLabel('Ada seç',{exact:true}).selectOption('sahil');
 await back(p);

 const tradePath=worldView.locator('.wm-motion-path.is-cargo'), armyPath=worldView.locator('.wm-motion-path.is-army');
 assert.notEqual(await tradePath.getAttribute('d'),await armyPath.getAttribute('d'),'same-endpoint routes have separate tracks');
 assert.equal(await worldView.locator('.wm-route').count(),0,'idle connector does not compete with active lanes');
 assert.equal(await tradePath.evaluate(el=>getComputedStyle(el).strokeDasharray),'none');
 assert.notEqual(await armyPath.evaluate(el=>getComputedStyle(el).strokeDasharray),'none');
 const routeLegend=worldView.locator('.wm-legend');
 await routeLegend.getByText('Ticaret',{exact:true}).waitFor();
 await routeLegend.getByText('Askerî sefer',{exact:true}).waitFor();
 const motionPicker=worldView.getByLabel('Harita hareketleri',{exact:true});
 assert.equal(await motionPicker.locator('optgroup[label="Askerî sefer"] option').count(),1);
 await motionPicker.selectOption('mission:audit-army');
 const battleSheet=p.getByRole('dialog',{name:'Harita hareketi',exact:true});
 await battleSheet.getByRole('heading',{name:'Sefer hareketi',exact:true}).waitFor();
 await battleSheet.getByRole('button',{name:'Sefer defteri',exact:true}).waitFor();
 await back(p);await battleSheet.waitFor({state:'hidden'});
 if(width===390) await p.screenshot({path:`${root}/ayri-rotalar-390.png`});
 const marker=p.locator('.wm-activity.wm-motion-cargo').first();const hit=await marker.boundingBox();await p.touchscreen.tap(hit.x+hit.width/2,hit.y+hit.height/2);const activityDialog=p.getByRole('dialog',{name:'Harita hareketi',exact:true});await activityDialog.waitFor();await activityDialog.getByText('100 Kereste',{exact:false}).waitFor();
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
 const islandLayer=p.locator('.island-view').getByLabel('Harita katmanı',{exact:true});
 await islandLayer.selectOption('diplomacy');
 await p.locator('.island-rival').filter({hasText:'Lalezar'}).getByText('Barış',{exact:true}).waitFor();
 await p.locator('.island-rival').filter({hasText:'Çınaraltı'}).getByText('Gergin',{exact:true}).waitFor();
 await islandLayer.selectOption('ownership');
 await p.locator('.island-city').getByText('Senin şehrin',{exact:true}).waitFor();
 await p.locator('.island-npc').getByText('Bağımsız yerleşim',{exact:true}).first().waitFor();
 await islandLayer.selectOption('base');
 await p.locator('.island-mine').tap();
 const mine=p.getByRole('dialog',{name:'Kahve madeni',exact:true});
 assert.equal(await p.locator('.island-mine').getAttribute('aria-pressed'),'true');
 const mineSummary=mine.getByRole('region',{name:'Maden · Kahve',exact:true});
 await mineSummary.getByText('Brüt üretim',{exact:true}).waitFor();
 await mineSummary.getByText('0 / dk',{exact:true}).waitFor();
 await mineSummary.getByText('Ambar / sınır',{exact:true}).waitFor();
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
 const workforceResult=await verifyWorkerReopens(c,p,errors,root,width);
 assert.deepEqual(errors,[]);await c.close();await verifyCrowdedTraffic(b,width,root);results.push({width,passed:true,crowdedTraffic:3,...workforceResult});
 }finally{await b.close();}
}
await fs.writeFile(`${root}/results.json`,JSON.stringify(results,null,2));console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exitCode=1});
