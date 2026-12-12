import * as Phaser from 'phaser'
import { CityScene } from './phaser-city'
import { FlagField, SmokeField } from './city-life'
import { SkyLayer } from './city-sky'
import { asset, type ArtSize } from '@/lib/asset'
import { BUILDINGS, BUILDING_IDS, activeJob, freePlotsFor, plotOpen, type BuildingId, type Game } from '@/lib/game/engine'
import { visualSignature } from '@/lib/game/city-render'
import { PEACEFUL_CITY, siegeAppearanceKey, type SiegeAppearance } from '@/lib/game/siege-appearance'
import { PARCEL_PLOTS, PARCEL_WORLD, parcelPlot, CITY_ROADS, parcelContainsPoint, buildingRoadClear, parcelArtFrame, cityBuildingArtFrame, parcelBuildingName, cityBuildingVisualBoundary, harbourSailingRoute, HARBOUR_SHIP_WIDTH, type CityParcel, type ParcelPoint } from '@/lib/game/city-map/parcel-city'
import { cityArtOutline, cityBuildingArt, cityBuildingTextureKey, CITY_WALL_ART } from '@/lib/game/city-map/building-art-catalogue'
import { cityArtSize, isTap } from './city/shared'
import { parcelCameraViewport, parcelCityZoom } from '@/lib/game/city-map/parcel-camera'
import { CITY_WALL_PLAN, WALL_MASONRY, wallMasonrySlices, wallSpanDepth, wallTowerDepth, wallGrowth, wallGrowthTowers, type WallGrowth, type WallSpan } from '@/lib/game/city-map/parcel-wall-ring'
import terrainTiles from '@/lib/game/city-map/terrain-tiles.json'
import { ParcelLifeLayer, type LifeFrame } from './parcel-life'
import { EMPTY_LIFE_FLEET, type CityLifeFleet } from '@/lib/game/city-life-plan'
import { lowMotion } from '@/lib/motion'
import { TOPKAPI_GATES, TOPKAPI_PLOTS, TOPKAPI_WORLD, topkapiBuildingArt, topkapiFrame, topkapiRoad } from '@/lib/game/city-map/topkapi-preview'

import { cityEntranceRoute } from '@/lib/game/city-map/entrance-paths'
import { paintEntrancePath, pathBounds } from './city/entrance-path'

/** Main game renderer. Engine plot IDs and saved placements never change. */
export class ParcelCityScene extends CityScene {
  private life?:ParcelLifeLayer
  private lifeFleet:CityLifeFleet=EMPTY_LIFE_FLEET
  wallTextureKeys:string[]=[]
  private entranceTextureKeys:string[]=[]
  private entranceReview:Array<{id:BuildingId|'lane';plot:number;flip:boolean;points:ParcelPoint[]}>=[]
  private buildTarget:BuildingId|null=null
  private chosenPlot:number|null=null
  // The standard terrain remains the default, including on production builds.
  private topkapi=false
  private get plots(){return this.topkapi?TOPKAPI_PLOTS:PARCEL_PLOTS}
  private plotAt(i:number|null|undefined){return this.topkapi?(i==null?undefined:TOPKAPI_PLOTS[i]):parcelPlot(i)}
  private get mapWorld(){return this.topkapi?TOPKAPI_WORLD:PARCEL_WORLD}
  preload(){
    this.topkapi=new URLSearchParams(window.location.search).get('topkapi')==='1'
    if(this.topkapi)this.load.image('topkapi-city-terrain',asset('/images/game/city/topkapi/city.webp'))
    else {
    for(const tile of terrainTiles)this.load.image(`parcel-terrain-${tile.id}`,asset(tile.file))
    for(const [key,path] of Object.entries(CITY_WALL_ART))this.load.image(key,asset(path))
    }
    this.load.image('parcel-citizen',asset('/images/game/ui/people/citizen-figure.webp'))
    this.load.image('parcel-logger',asset('/images/game/ui/production/lumberjack.webp'))
    this.load.image('parcel-trader',asset('/images/game/ui/commerce/shopkeeper.webp'))
    this.load.image('parcel-scholar',asset('/images/game/ui/people/scholar-figure.webp'))
    this.load.image('parcel-soldier',asset('/images/game/units/mizrakci.webp'))
    this.load.image('parcel-wood',asset('/images/game/icons/res-kereste.webp'))
    this.load.image('parcel-coins',asset('/images/game/icons/res-akce.webp'))
    for(const key of ['ship-a','ship-b'])this.load.image(`parcel-${key}`,asset(`/images/game/ships/${key}.webp`))
    this.load.image('b_site',asset('/images/game/buildings/site.webp'))
    this.load.image('b_scaffold',asset('/images/game/buildings/scaffold.webp'))
    for(const id of BUILDING_IDS){
      const level=this.state.buildings[id]
      if(level<=0||id==='surlar'||(this.topkapi&&id==='divan'))continue
      const facing=id==='liman'||id==='tersane'?this.state.coastFacing[id]:undefined
      const name=parcelBuildingName(id,this.state.placement[id])
      const custom=this.topkapi?topkapiBuildingArt(id,level):null
      const art=custom?{key:custom.key,src:asset(custom.path)}:cityBuildingArt(name,level,facing,cityArtSize())
      this.load.image(art.key,art.src)
    }
  }
  ensureBuildingTexture(id:BuildingId,level:number){
    if(level<=0||id==='surlar'||(this.topkapi&&id==='divan'))return
    const name=parcelBuildingName(id,this.state.placement[id])
    const facing=id==='liman'||id==='tersane'?this.state.coastFacing[id]:undefined
    const custom=this.topkapi?topkapiBuildingArt(id,level):null
    const {key,src}=custom?{key:custom.key,src:asset(custom.path)}:cityBuildingArt(name,level,facing,cityArtSize())
    if(this.textures.exists(key)||this.loadingBuildingTextures.has(key))return
    this.loadingBuildingTextures.add(key)
    this.load.image(key,src)
    this.load.once(`filecomplete-image-${key}`,()=>this.loadingBuildingTextures.delete(key))
    this.load.once(Phaser.Loader.Events.COMPLETE,()=>{if(this.built){this.signature='';this.redraw()}})
    if(!this.load.isLoading())this.load.start()
  }
  create(){
    this.cameras.main.setBackgroundColor('#969b60')
    if(this.topkapi&&this.textures.exists('topkapi-city-terrain'))this.add.image(0,0,'topkapi-city-terrain').setOrigin(0).setDisplaySize(this.mapWorld.w,this.mapWorld.h).setDepth(-1000)
    else for(const tile of terrainTiles)this.add.image(tile.left,tile.top,`parcel-terrain-${tile.id}`).setOrigin(0).setDisplaySize(tile.width,tile.height).setDepth(-1000)
    this.flagField=new FlagField(this);this.flagField.setLook(this.sceneBanner())
    this.smoke=new SmokeField(this);this.sky=new SkyLayer(this,this.mapWorld)
    this.makeContactTexture()
    if(!this.topkapi)this.life=new ParcelLifeLayer(this,id=>this.lifeFrame(id))
    this.built=true;this.maxZoom=2.2;this.setupCamera();this.installCamera();this.redraw()
    // Fixture-only control makes maximum-zoom regressions reviewable in the
    // real scene without exposing extra controls to players.
    if(localStorage.getItem('payitaht-qa')==='1'){
      const reviewCamera=(event:Event)=>{
        const {x,y,zoom}=(event as CustomEvent<{x:number;y:number;zoom:number}>).detail
        const camera=this.cameras?.main
        if(!this.built||!camera||![x,y,zoom].every(Number.isFinite))return
        camera.setZoom(Phaser.Math.Clamp(zoom,this.minZoom,this.maxZoom))
        this.centerInBand(x,y);this.velocity={x:0,y:0};this.markReady()
      }
      document.addEventListener('payitaht-qa-camera',reviewCamera)
      const stopReview=()=>document.removeEventListener('payitaht-qa-camera',reviewCamera)
      this.events.once('shutdown',stopReview)
      this.events.once('destroy',stopReview)
    }
    const cleanup=()=>{
      this.built=false
      this.life?.destroy()
      this.clearWallTextures();this.clearEntranceTextures()
      const target=Phaser.GameObjects.Graphics.TargetCamera
      if(target.scene===this){target.destroy();Object.assign(Phaser.GameObjects.Graphics,{TargetCamera:new Phaser.Cameras.Scene2D.BaseCamera(0,0,0,0)})}
      delete document.documentElement.dataset.cityReady;delete document.documentElement.dataset.cityLayer;delete document.documentElement.dataset.parcelCamera;delete document.documentElement.dataset.entranceReview
    }
    this.events.once('shutdown',cleanup);this.events.once('destroy',cleanup)
    this.events$.onReady?.()
  }
  worldRect(){return this.mapWorld}
  townRect(){if(this.topkapi)return {x:90,y:60,w:3060,h:1440};return {x:300,y:250,w:2600,h:1350}}
  townZoom(){
    const cam=this.cameras.main
    return this.topkapi?Math.max(cam.width/this.mapWorld.w,cam.height/1550):parcelCityZoom(cam.width,cam.height,PARCEL_WORLD,PARCEL_PLOTS[0].center.y)
  }
  coverZoom(){
    const cam=this.cameras.main
    return Math.max(cam.width/this.mapWorld.w,cam.height/this.mapWorld.h)
  }
  cityViewport(){
    const canvas=this.game.canvas.getBoundingClientRect(),top=document.querySelector('.ika-top')?.getBoundingClientRect(),nav=document.querySelector('.ika-nav')?.getBoundingClientRect()
    const scale=this.scale.height/Math.max(1,canvas.height)
    return parcelCameraViewport(this.scale.width,this.scale.height,
      top?(top.bottom-canvas.top)*scale:undefined,nav?(nav.top-canvas.top)*scale:undefined)
  }
  setupCamera(){
    const cam=this.cameras.main
    let measured=false
    const layout=()=>{
      const focus=measured?{x:cam.scrollX+cam.width/2,y:cam.scrollY+cam.height/2,zoom:cam.zoom}:null
      const v=this.cityViewport()
      cam.setViewport(v.x,v.y,v.width,v.height)
      cam.setBounds(0,0,this.mapWorld.w,this.mapWorld.h)
      this.minZoom=this.coverZoom();this.cityZoom=this.townZoom()
      if(focus){
        cam.setZoom(Phaser.Math.Clamp(focus.zoom,this.minZoom,this.maxZoom))
        this.centerInBand(focus.x,focus.y);this.velocity={x:0,y:0}
      }else this.setCityView()
      measured=true;this.markReady()
    }
    layout()
    // Measure after React/HUD fonts settle as well as after orientation changes.
    this.time.delayedCall(0,layout)
    const observer=new ResizeObserver(()=>{if(this.built)layout()})
    for(const node of document.querySelectorAll('.ika-top,.ika-nav'))observer.observe(node)
    this.scale.on('resize',layout)
    this.events.once('shutdown',()=>{observer.disconnect();this.scale.off('resize',layout)})
  }
  centerInBand(x:number,y:number){this.cameras.main.centerOn(x,y)}
  setCityView(){
    this.cameras.main.setZoom(Phaser.Math.Clamp(this.cityZoom,this.minZoom,this.maxZoom))
    const p=this.plots[0]
    this.centerInBand(p.center.x,p.center.y+(this.topkapi?285:0));this.velocity={x:0,y:0}
  }
  setOverview(){this.cameras.main.setZoom(this.minZoom);this.centerInBand(this.mapWorld.w/2,this.mapWorld.h/2);this.velocity={x:0,y:0}}
  focusHarbour(){
    const plots=[this.plotAt(this.state.placement.liman),this.plotAt(this.state.placement.tersane)].filter((p):p is CityParcel=>!!p)
    const xs=(plots.length?plots:this.plots.slice(25,28)).map(p=>p.center.x)
    this.cameras.main.setZoom(Math.max(this.minZoom,Math.min(this.maxZoom,this.scale.width/(Math.max(...xs)-Math.min(...xs)+660))))
    this.centerInBand((Math.min(...xs)+Math.max(...xs))/2,1570);this.velocity={x:0,y:0}
  }
  sync(game:Game,showLabels:boolean,placing:boolean,moving:BuildingId|null=null,movePlot:number|null=null,siege:SiegeAppearance=PEACEFUL_CITY,buildTarget:BuildingId|null=null,chosenPlot:number|null=null){
    this.state=game;this.showLabels=showLabels;this.placing=placing;this.moving=moving;this.movePlot=movePlot;this.siege=siege
    if(this.built&&buildTarget&&!this.buildTarget)this.setCityView()
    this.buildTarget=buildTarget;this.chosenPlot=chosenPlot
    if(!this.built)return
    const next=`${visualSignature(game)}|${showLabels}|${placing}|${moving}|${movePlot}|${siegeAppearanceKey(siege)}|${buildTarget}|${chosenPlot}`
    if(next!==this.signature)this.redraw()
    this.life?.sync(game,siege,this.lifeFleet)
  }
  setLifeFleet(fleet:CityLifeFleet){this.lifeFleet=fleet}
  private lifeFrame(id:BuildingId):LifeFrame|undefined{
    const image=this.pieces.find(piece=>piece.getData('parcelBuilding')===id) as Phaser.GameObjects.Image|undefined
    const f=image?.getData('parcelFrame')
    return f?{...f,flip:image!.flipX,depth:image!.depth,outline:image!.getData('parcelOutline')}:undefined
  }
  updateMoveTarget(pointer:Phaser.Input.Pointer){
    const eligible=this.eligibleMovePlots(),point=this.cameras.main.getWorldPoint(pointer.x,pointer.y)
    const p=this.plots.filter(p=>eligible.has(p.index)).sort((a,b)=>Math.hypot(a.center.x-point.x,a.center.y-point.y)-Math.hypot(b.center.x-point.x,b.center.y-point.y))[0]
    if(p&&p.index!==this.movePlot){this.movePlot=p.index;this.redraw();this.events$.onMovePlot(p.index)}
  }
  redraw(){
    this.signature=`${visualSignature(this.state)}|${this.showLabels}|${this.placing}|${this.moving}|${this.movePlot}|${siegeAppearanceKey(this.siege)}|${this.buildTarget}|${this.chosenPlot}`
    for(const piece of this.pieces)piece.destroy()
    this.clearWallTextures();this.clearEntranceTextures()
    this.pieces=[];this.entranceReview=[];this.labelOf.clear();this.flagField?.removeGroup('pieces');this.smoke?.removeGroup('pieces');this.sky?.removeGroup('pieces')
    this.flagField?.setLook(this.sceneBanner());this.flagField?.setLevel(this.state.buildings.divan)
    const occupied=new Map<number,BuildingId>()
    for(const id of BUILDING_IDS){const at=id===this.moving&&this.movePlot!==null?this.movePlot:this.state.placement[id];if(at!=null&&id!=='surlar')occupied.set(at,id)}
    const running=activeJob(this.state)?.id,eligible=this.eligibleMovePlots()
    const buildPlots=this.buildTarget?new Set(freePlotsFor(this.state,this.buildTarget)):null
    for(const p of this.plots){
      const id=occupied.get(p.index)
      if(id)this.drawParcelBuilding(id,p,running===id)
      else if(buildPlots?buildPlots.has(p.index):plotOpen(this.state,p.index))this.drawParcelEmpty(p)
      if(this.moving&&eligible.has(p.index))this.parcelFrame(p,p.index===this.movePlot?0x85c46f:0xe8ce93)
    }
    if(this.topkapi)this.drawTopkapiGates()
    else {this.drawParcelWalls();this.drawParcelSiege()}
    this.life?.sync(this.state,this.siege,this.lifeFleet)
    this.markReady()
  }
  parcelFrame(p:CityParcel,color:number){
    const g=this.add.graphics().setDepth(1e5)
    g.fillStyle(color,.12).fillPoints(p.polygon,true);g.lineStyle(3,color,.85).strokePoints(p.polygon,true);this.pieces.push(g)
  }
  parcelHit(p:CityParcel,boundary=p.polygon){
    const polygon=new Phaser.Geom.Polygon(boundary.map(q=>({x:q.x-p.center.x+p.width/2,y:q.y-p.center.y+p.height/2})))
    return this.add.rectangle(p.center.x,p.center.y,p.width,p.height,0xffffff,0).setInteractive({hitArea:polygon,hitAreaCallback:Phaser.Geom.Polygon.Contains,useHandCursor:true})
  }
  drawParcelEmpty(p:CityParcel){
    const g=this.add.graphics().setDepth(p.center.y)
    const active=this.buildTarget!==null
    const selected=p.index===this.chosenPlot
    const water=p.slot.zone==='liman'
    const radius=active?30:25
    const {x,y}=p.center
    if(this.topkapi){
      if(!water){
        this.drawTopkapiLane(p.index)
        g.fillStyle(0xcaa56f,.48).fillPoints(p.polygon,true)
      }
      g.lineStyle(3,0x6e4c27).lineBetween(x,y,x,y-37)
      g.fillStyle(water?0x22639c:0xa02d25,1).fillTriangle(x+1,y-36,x+26,y-30,x+1,y-23)
    }else{
    g.fillStyle(water?0x234858:0x493921,active ? .94 : .72).fillCircle(x,y,radius)
    g.lineStyle(active?4:2,selected?0xa9d77c:0xecd49d,active ? 1 : .84).strokeCircle(x,y,radius)
    const arm=active?11:9
    g.lineStyle(active?4:3,0xffedc0,active ? 1 : .88)
      .lineBetween(x-arm,y,x+arm,y).lineBetween(x,y-arm,x,y+arm)
    }
    this.pieces.push(g)
    if(active||this.placing)this.parcelFrame(p,selected?0xa9d77c:0xe8ce93)
    const hit=this.parcelHit(p).setDepth(p.center.y+2)
    hit.on('pointerup',(pointer:Phaser.Input.Pointer)=>{if(isTap(pointer)&&!this.moving&&!this.pinchStart)this.events$.onPlot(p.index)})
    this.pieces.push(hit)
  }
  drawParcelBuilding(id:BuildingId,p:CityParcel,active:boolean){
    if(this.topkapi&&id==='divan'){
      const hit=this.parcelHit(p).setDepth(p.center.y+2)
      hit.on('pointerup',(pointer:Phaser.Input.Pointer)=>{if(isTap(pointer)&&!this.moving&&!this.buildTarget&&!this.pinchStart)this.events$.onBuilding(id)})
      this.pieces.push(hit)
      if(this.showLabels||active)this.pieces.push(this.makePaintedLabel(p.center.x,p.center.y+204,this.state.buildings[id],BUILDINGS[id].name,1e6))
      const job=activeJob(this.state)
      if(active&&job)this.pieces.push(this.makeTimer(p.center.x,p.center.y+249,job.start,job.end,1e6+1))
      return
    }
    const level=this.state.buildings[id],facing=id==='liman'||id==='tersane'?this.state.coastFacing[id]:undefined
    const variant=parcelBuildingName(id,p.index)
    const custom=this.topkapi?topkapiBuildingArt(id,level):null
    const key=level>0?(custom?.key??cityBuildingTextureKey(variant,level,facing)):'b_site'
    if(!this.textures.exists(key)){if(level>0)this.ensureBuildingTexture(id,level);return}
    const source=this.textures.get(key).getSourceImage() as HTMLImageElement,size:ArtSize=level>0?cityArtSize():'full'
    const name=level>0?(facing==='straight'?variant+'-duz':variant):'__site',flip=facing?facing==='right':this.state.flips.includes(id)
    const outline=(!custom&&cityArtOutline(name,level,size))||[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]
    const f=this.topkapi?topkapiFrame(p,source.width,source.height,outline,flip,!!custom&&id==='cami'):cityBuildingArtFrame(name,p,source.width,source.height,outline,flip,level)
    if(f.width<=0||f.height<=0)return
    if(this.topkapi)this.drawTopkapiLane(p.index,f.groundPolygon[2]&&{x:p.center.x,y:f.groundPolygon[2].y})
    const route=this.topkapi?null:cityEntranceRoute(id,p.index,level,flip,f)
    if(route){
      const tile=this.textures.get('parcel-terrain-1-1').getSourceImage() as HTMLImageElement
      const {x,y,w,h}=pathBounds(route)
      const key=`parcel-entrance-${this.sys.settings.key}-${p.index}`
      const texture=this.textures.createCanvas(key,w*2,h*2)
      if(texture){
        this.entranceTextureKeys.push(key)
        texture.context.scale(2,2);texture.context.translate(-x,-y)
        paintEntrancePath(texture.context,tile,route);texture.refresh()
        this.pieces.push(this.add.image(x,y,key).setOrigin(0).setDisplaySize(w,h).setDepth(-850))
      }
      if(localStorage.getItem('payitaht-qa')==='1')this.entranceReview.push({id,plot:p.index,flip,points:route})
    }
    if(!this.topkapi&&p.index<25)this.drawContactShade(p,f.groundPolygon)
    const image=this.add.image(f.x,f.y,key).setDisplaySize(f.width,f.height).setFlipX(flip).setDepth(p.center.y+1)
    image.setData('parcelIndex',p.index).setData('parcelBuilding',id).setData('parcelOutline',f.polygon).setData('parcelGround',f.groundPolygon).setData('parcelFrame',f)
    this.pieces.push(image)
    const hit=this.parcelHit(p,id==='korsan_kalesi'&&p.index===28&&level>0?f.polygon:p.polygon).setDepth(p.center.y+2)
    hit.on('pointerup',(pointer:Phaser.Input.Pointer)=>{
      if(!isTap(pointer)||this.moving||this.buildTarget||this.pinchStart)return
      image.setTint(0xffedce);this.time.delayedCall(110,()=>{if(image.active)image.clearTint()});this.events$.onBuilding(id)
    })
    this.pieces.push(hit)
    const labelY=Math.max(...f.groundPolygon.map(q=>q.y))+18
    if(this.showLabels||active){
      const label=this.makePaintedLabel(p.center.x,labelY,level,BUILDINGS[id].name,1e6+p.center.y)
      label.setInteractive(new Phaser.Geom.Rectangle(0,-40,label.getData('labelWidth'),80),Phaser.Geom.Rectangle.Contains)
      label.on('pointerup',(pointer:Phaser.Input.Pointer)=>{if(isTap(pointer)&&!this.moving&&!this.buildTarget&&!this.pinchStart)this.events$.onBuilding(id)})
      this.labelOf.set(id,label);this.pieces.push(label)
    }
    if(p.slot.zone==='sehir')this.sky?.addLight(p.center.x,p.center.y,'pieces',.55)
    const job=activeJob(this.state)
    if(active&&job){
      const sc=this.textures.get('b_scaffold').getSourceImage() as HTMLImageElement
      const sf=parcelArtFrame(p,sc.width,sc.height,cityArtOutline('__scaffold',1,'full')!)
      this.pieces.push(this.add.image(sf.x,sf.y,'b_scaffold').setDisplaySize(sf.width,sf.height).setDepth(p.center.y+5),this.makeTimer(p.center.x,labelY+53,job.start,job.end,1e6+p.center.y+1))
    }
  }
  makeContactTexture(){
    const texture=this.textures.createCanvas('parcel-contact-shade',96,96)
    if(!texture)return
    const ctx=texture.context
    const shade=ctx.createRadialGradient(48,48,17,48,48,48)
    shade.addColorStop(0,'rgba(53,41,19,0.46)')
    shade.addColorStop(.58,'rgba(53,41,19,0.24)')
    shade.addColorStop(1,'rgba(53,41,19,0)')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,96,96)
    texture.refresh()
  }
  drawContactShade(p:CityParcel,ground:ParcelPoint[]){
    const xs=ground.map(q=>q.x),ys=ground.map(q=>q.y)
    const x=(Math.min(...xs)+Math.max(...xs))/2+3
    const y=(Math.min(...ys)+Math.max(...ys))/2+3
    const w=Math.max(...xs)-Math.min(...xs)+24,h=Math.max(...ys)-Math.min(...ys)+16
    for(const factor of [1,.87,.72]){
      const points=Array.from({length:12},(_,i)=>{
        const angle=i*Math.PI/6
        return {x:x+Math.cos(angle)*w*factor/2,y:y+Math.sin(angle)*h*factor/2}
      })
      if(!points.every(q=>parcelContainsPoint(p,q,2))||!buildingRoadClear(points,18))continue
      this.pieces.push(this.add.image(x,y,'parcel-contact-shade').setDisplaySize(w*factor,h*factor).setDepth(p.center.y-.1))
      return
    }
  }
  wallTap(image:Phaser.GameObjects.Image){
    image.setInteractive({pixelPerfect:true,alphaTolerance:88,useHandCursor:true})
    image.on('pointerup',(pointer:Phaser.Input.Pointer)=>{
      if(isTap(pointer)&&!this.moving&&!this.buildTarget&&!this.pinchStart)this.events$.onBuilding('surlar')
    })
    this.pieces.push(image)
  }
  drawParcelWallSpan(span:WallSpan,stage:WallGrowth){
    const {height,merlonStep,merlonWidth,walkTrim}=stage
    const {start,end,backStart,backEnd}=span
    // The visible stone face is the side closest to the camera. Consecutive
    // sections use the same back vertices, including where the wall turns.
    const innerFace=start.y+end.y>=backStart.y+backEnd.y
    const [a,b,c,d]=innerFace?[start,end,backEnd,backStart]:[backStart,backEnd,end,start]
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)
    const corners=[a,b,c,d]
    const left=Math.floor(Math.min(...corners.map(q=>q.x)))-3
    const top=Math.floor(Math.min(...corners.map(q=>q.y))-height-16)
    const width=Math.ceil(Math.max(...corners.map(q=>q.x)))-left+17
    const canvasHeight=Math.ceil(Math.max(...corners.map(q=>q.y)))-top+13
    const key=`parcel-wall-face-${this.sys.settings.key}-${this.wallTextureKeys.length}`
    const texture=this.textures.createCanvas(key,width*2,canvasHeight*2)
    if(!texture)return
    this.wallTextureKeys.push(key)
    const ctx=texture.context
    const stone=this.textures.get('parcel-wall-masonry').getSourceImage() as HTMLImageElement
    ctx.scale(2,2);ctx.translate(-left,-top)

    const shape=(points:ParcelPoint[],fill?:string|CanvasGradient)=>{
      ctx.beginPath();ctx.moveTo(points[0].x,points[0].y)
      for(const point of points.slice(1))ctx.lineTo(point.x,point.y)
      ctx.closePath()
      if(fill){ctx.fillStyle=fill;ctx.fill()}
    }
    ctx.save()
    ctx.translate(a.x,a.y)
    ctx.transform(dx/length,dy/length,0,1,0,0)
    const shadow=ctx.createLinearGradient(0,0,0,11)
    shadow.addColorStop(0,'rgba(49,38,19,0.30)')
    shadow.addColorStop(1,'rgba(49,38,19,0)')
    ctx.fillStyle=shadow
    ctx.fillRect(0,0,length,11)
    ctx.save()
    ctx.beginPath();ctx.rect(0,-height,length,height);ctx.clip()
    for(const slice of wallMasonrySlices(length,span.masonryOffset)){
      for(let y=-WALL_MASONRY.height;y>-height-WALL_MASONRY.height;y-=WALL_MASONRY.height){
        ctx.drawImage(stone,stone.width*slice.sourceX,0,stone.width*slice.sourceWidth,stone.height,
          slice.x,y,slice.width,WALL_MASONRY.height)
      }
    }
    ctx.restore()
    const shade=ctx.createLinearGradient(0,-height,0,0)
    shade.addColorStop(0,innerFace?'rgba(60,44,22,.10)':'rgba(123,91,38,.02)')
    shade.addColorStop(.68,'rgba(68,51,20,.04)')
    shade.addColorStop(1,'rgba(52,45,17,.42)')
    ctx.fillStyle=shade;ctx.fillRect(0,-height,length,height)
    ctx.restore()

    const lift=(point:ParcelPoint,amount:number=height)=>({x:point.x,y:point.y-amount})
    const cap=[a,b,c,d].map(q=>lift(q))
    shape(cap,'#af9870')
    // Lay stone texture onto the horizontal patrol walk, clipped at the bend.
    ctx.save();shape(cap);ctx.clip()
    ctx.translate(a.x,a.y-height)
    ctx.transform(dx/length,dy/length,(d.x-a.x+c.x-b.x)/2,(d.y-a.y+c.y-b.y)/2,0,0)
    ctx.globalAlpha=.62
    ctx.drawImage(stone,0,stone.height*.4,stone.width,stone.height*.22,0,-.5,length,2)
    ctx.restore()

    if(walkTrim){
      ctx.beginPath();ctx.moveTo(cap[0].x,cap[0].y+1);ctx.lineTo(cap[1].x,cap[1].y+1)
      ctx.strokeStyle='#d9c59c';ctx.lineWidth=1.7;ctx.stroke()
    }

    // Short merlons are small solid blocks with a lit top and a shaded flank.
    const at=(u:number,v:number,z:number)=>({
      x:a.x+dx*u+((d.x-a.x)*(1-u)+(c.x-b.x)*u)*v,
      y:a.y+dy*u+((d.y-a.y)*(1-u)+(c.y-b.y)*u)*v-height-z,
    })
    const toothHeight=height*.21
    for(let x=11;merlonStep>0&&x+merlonWidth<length-5;x+=merlonStep){
      const u=x/length,v=(x+merlonWidth)/length
      const nearA=at(u,0,0),nearB=at(v,0,0),farB=at(v,.52,0)
      const topA=lift(nearA,toothHeight),topB=lift(nearB,toothHeight),topFar=lift(farB,toothHeight)
      const face=[nearA,nearB,topB,topA]
      shape(face,innerFace?'#a18c65':'#b39d75')
      // The parapet uses the same stone as the wall, not flat beige blocks.
      ctx.save();shape(face);ctx.clip()
      const faceTop=Math.min(topA.y,topB.y)
      ctx.drawImage(stone,stone.width*.25,stone.height*.12,stone.width*.18,stone.height*.24,
        nearA.x,faceTop,nearB.x-nearA.x,Math.max(nearA.y,nearB.y)-faceTop)
      ctx.restore()
      shape([nearB,farB,topFar,topB],'#796649')
      shape([topA,topB,topFar,at(u,.52,toothHeight)],'#ccba92')
    }
    texture.refresh()
    this.wallTap(this.add.image(left,top,key).setOrigin(0).setDisplaySize(width,canvasHeight).setDepth(wallSpanDepth(span)))
  }
  drawParcelWallTower(x:number,y:number,height:number){
    const source=this.textures.get('parcel-wall-tower').getSourceImage() as HTMLImageElement
    const h=height*1.65
    this.pieces.push(this.add.image(x+5,y+4,'parcel-contact-shade').setDisplaySize(h*1.42,h*.58).setDepth(y-1))
    this.wallTap(this.add.image(x,y+4,'parcel-wall-tower').setOrigin(.5,.96)
      .setDisplaySize(h*source.width/source.height,h).setDepth(wallTowerDepth({x,y},CITY_WALL_PLAN.spans)))
  }
  private clearEntranceTextures(){
    for(const key of this.entranceTextureKeys)this.textures.remove(key)
    this.entranceTextureKeys=[]
  }
  clearWallTextures(){
    for(const key of this.wallTextureKeys)this.textures.remove(key)
    this.wallTextureKeys=[]
  }
  private drawTopkapiLane(index:number,from?:ParcelPoint){
    const route=topkapiRoad(index,from)
    if(!route)return
    const g=this.add.graphics().setDepth(-850)
    g.lineStyle(17,0x9e7953,.85).strokePoints(route)
    g.lineStyle(12,0xe5c598,.96).strokePoints(route)
    this.pieces.push(g)
    if(localStorage.getItem('payitaht-qa')==='1')this.entranceReview.push({id:'lane',plot:index,flip:false,points:route})
  }
  private drawTopkapiGates(){
    for(const gate of TOPKAPI_GATES){
      const hit=this.add.rectangle(gate.x,gate.y-22,115,130,0xffffff,0).setInteractive({useHandCursor:true}).setDepth(gate.y+8)
      hit.on('pointerup',(pointer:Phaser.Input.Pointer)=>{if(isTap(pointer)&&!this.moving&&!this.buildTarget&&!this.pinchStart)this.events$.onBuilding('surlar')})
      this.pieces.push(hit)
    }
    const level=this.state.buildings.surlar,gate=TOPKAPI_GATES[0]
    const job=activeJob(this.state)
    if(this.showLabels)this.pieces.push(this.makePaintedLabel(gate.x,gate.y+13,level,BUILDINGS.surlar.name,1e6+4))
    if(job?.id==='surlar')this.pieces.push(this.makeTimer(gate.x,gate.y+67,job.start,job.end,1e6+5))
    if(localStorage.getItem('payitaht-qa')==='1')document.documentElement.dataset.wallReview=JSON.stringify({level,gates:TOPKAPI_GATES})
  }
  drawParcelWalls(){
    const level=this.state.buildings.surlar
    const {spans,gates}=CITY_WALL_PLAN,north=gates[0]
    const stage=wallGrowth(level),{height}=stage
    const visibleTowers=level>0?wallGrowthTowers(stage):[]
    if(localStorage.getItem('payitaht-qa')==='1')document.documentElement.dataset.wallReview=JSON.stringify({level,stage:level>0?stage.level:0,towers:visibleTowers.length,gate:north.center})
    if(level>0){
      for(const span of spans)this.drawParcelWallSpan(span,stage)
      for(const point of visibleTowers)this.drawParcelWallTower(point.x,point.y,height)
      for(const gate of gates){
        if(!gate.arch)continue
        const source=this.textures.get('parcel-wall-gate').getSourceImage() as HTMLImageElement
        const w=Math.abs(gate.right.x-gate.left.x)+47
        const h=w*source.height/source.width
        // The diagonal is painted into the cutout. Keep both the wall footing
        // and the open archway in their original perspective.
        this.wallTap(this.add.image(gate.center.x,gate.center.y+3,'parcel-wall-gate').setOrigin(.5,.78)
          .setDisplaySize(w,h).setDepth(gate.center.y+7))
      }
      if(this.showLabels)this.pieces.push(this.makePaintedLabel(north.center.x,north.center.y-height-48,level,BUILDINGS.surlar.name,1e6))
    }else{
      // Before construction, only the northern foundation is marked; no ghost wall.
      const site=this.add.graphics().setDepth(north.center.y)
      site.fillStyle(0x765538,.72).fillEllipse(north.center.x,north.center.y+3,95,20)
      site.fillStyle(0xc1ad84,1).fillRect(north.center.x-26,north.center.y-18,23,19)
      site.fillStyle(0xe0cfac,1).fillRect(north.center.x+8,north.center.y-23,27,24)
      this.pieces.push(site)
    }
    if(level===0){
      const gate=north
      const hit=this.add.rectangle(gate.center.x,gate.center.y-height*.55,132,height+80,0xffffff,0)
        .setInteractive({useHandCursor:true}).setDepth(gate.center.y+8)
      hit.on('pointerup',(pointer:Phaser.Input.Pointer)=>{
        if(isTap(pointer)&&!this.moving&&!this.buildTarget)this.events$.onBuilding('surlar')
      })
      this.pieces.push(hit)
    }
    const job=activeJob(this.state)
    if(job?.id==='surlar')this.pieces.push(this.makeTimer(north.center.x,north.center.y+55,job.start,job.end,1e6+north.center.y))
  }
  drawParcelSiege(){
    if(this.siege.occupation){
      const p=PARCEL_PLOTS[0];this.smoke?.addSource(p.center.x+180,p.center.y,'pieces',.8,0x504736)
      this.flagField?.add({x:p.center.x+180,y:p.center.y-95,w:55,h:40,depth:p.center.y+8,dir:1},'pieces')
    }
    if(this.siege.blockade||this.raidWanted)for(const x of [1460,1780,2100]){
      const ship=this.add.image(x,1780,'parcel-ship-b').setDepth(1780).setTint(0xcc9990);ship.setScale(160/ship.width);this.pieces.push(ship)
    }
  }
  setRaidAlert(on:boolean){if(this.raidWanted===on)return;this.raidWanted=on;if(this.built)this.redraw()}
  fxSail(){
    if(!this.built||this.topkapi||lowMotion())return
    const port=this.state.buildings.liman>0?this.plotAt(this.state.placement.liman):undefined
    const outline=port?this.pieces.find(piece=>piece.getData('parcelBuilding')==='liman')?.getData('parcelOutline'):undefined
    const source=this.textures.get('parcel-ship-a').getSourceImage() as HTMLImageElement
    const width=HARBOUR_SHIP_WIDTH
    const route=harbourSailingRoute(port??PARCEL_PLOTS[25],outline,width*source.height/source.width)
    if(!route)return
    const ship=this.add.image(route.start.x,route.start.y,'parcel-ship-a').setDepth(route.start.y)
    ship.setScale(width/ship.width).setFlipX(route.end.x<route.start.x)
    this.tweens.chain({targets:ship,tweens:[
      ...(route.via?[{x:route.via.x,y:route.via.y,duration:900}]:[]),
      {x:route.end.x,y:route.end.y,alpha:0,duration:route.via?2300:3200}],
      onUpdate:()=>ship.setDepth(ship.y),onComplete:()=>ship.destroy()})
    if(localStorage.getItem('payitaht-qa')==='1')document.documentElement.dataset.parcelDeparture=JSON.stringify(route)
  }
  fxMarch(){if(!this.built||this.topkapi||lowMotion())return;const road=CITY_ROADS[1];for(let i=0;i<5;i++){
    const figure=this.add.image(road[5].x-i*6,road[5].y,'parcel-citizen').setOrigin(.5,1).setDisplaySize(10,25).setDepth(road[5].y)
    this.tweens.chain({targets:figure,tweens:road.slice(0,5).reverse().map(p=>({x:p.x,y:p.y,duration:700+i*20})),onComplete:()=>figure.destroy()})
  }}
  update(time:number,delta:number){
    super.update(time,delta)
    this.life?.update(Math.min(delta,100)/1000)
  }
  markReady(){
    if(!this.built||this.load.isLoading()||this.loadingBuildingTextures.size)return
    this.game.events.once(Phaser.Core.Events.POST_RENDER,()=>{
      if(!this.built)return
      document.documentElement.dataset.cityReady=String(++this.readyCount)
      document.documentElement.dataset.cityLayer=this.topkapi?'topkapi-preview':'painted-town-v2'
      if(localStorage.getItem('payitaht-qa')==='1'){const cam=this.cameras.main;document.documentElement.dataset.parcelCamera=JSON.stringify({x:cam.midPoint.x,y:cam.midPoint.y,zoom:cam.zoom})}
      if(localStorage.getItem('payitaht-qa')==='1')document.documentElement.dataset.entranceReview=JSON.stringify(this.entranceReview)
      if(localStorage.getItem('payitaht-qa')==='1')document.documentElement.dataset.parcelReview=JSON.stringify(this.pieces.filter(p=>p.getData('parcelBuilding')).map(p=>({id:p.getData('parcelBuilding'),index:p.getData('parcelIndex'),outline:p.getData('parcelOutline'),ground:p.getData('parcelGround'),boundary:this.topkapi?this.plots[p.getData('parcelIndex')].polygon:cityBuildingVisualBoundary(p.getData('parcelBuilding'),PARCEL_PLOTS[p.getData('parcelIndex')])})))
    })
  }
}
