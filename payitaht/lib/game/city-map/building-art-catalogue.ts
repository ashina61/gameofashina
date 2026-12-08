import { asset, buildingArtKey, buildingImage, buildingStage, type ArtSize, type CoastFacing } from '@/lib/asset'
import { buildingVisualMilestone } from './building-visual-milestones'
import bounds from './parcel-art-bounds.json'
import growthBounds from './divan-growth-bounds.json'
import medreseGrowthArt from './medrese-growth-art.json'
import ambarGrowthArt from './ambar-growth-art.json'
import konutGrowthArt from './konut-growth-art.json'
import keresteGrowthArt from './kereste-growth-art.json'
import kislaGrowthArt from './kisla-growth-art.json'
import coastGrowthArt from './coast-growth-art.json'
import embassyGrowthArt from './elcilik-growth-art.json'
import mosqueGrowthArt from './cami-growth-art.json'
import civicGrowthArt from './civic-growth-art.json'
import coffeeGrowthArt from './kahvehane-growth-art.json'
import civicStreetGrowthArt from './civic-street-growth-art.json'
import craftGrowthArt from './craft-growth-art.json'
import produceGrowthArt from './produce-growth-art.json'
import storeGrowthArt from './store-growth-art.json'
import harborGrowthArt from './harbor-growth-art.json'
import cultureGrowthArt from './culture-growth-art.json'
import exchangeGrowthArt from './kara-pazar-growth-art.json'
import glassmakerGrowthArt from './camci-growth-art.json'
import carpenterGrowthArt from './marangoz-growth-art.json'
import stonemasonGrowthArt from './tasci-growth-art.json'
import streetArt from './street-art.json'

/** Reviewed groundless architecture; no terrain patch is drawn beneath it. */
export const PARCEL_REPAINTED_BUILDINGS = ['saray','elcilik','konut','hamam','carsi','ambar','kereste','medrese','liman','tersane','kahvehane','cami','muze','marangoz','mimar','ormanci','tasci','tophane','bagci','simyahane','camci','mahzen','gozlukcu','barutane','depo','ticaret_merkezi','harita_arsivi','valilik','korsan_kalesi','kara_pazar','siginak','tekke','mabet','karagoz'] as const
const repainted=new Set<string>(PARCEL_REPAINTED_BUILDINGS)
export const streetTextures: Readonly<Record<string,{bounds:Record<ArtSize,number[][]>;ground:number[][]}>> = streetArt
export function hasStreetArt(id:string){return Object.hasOwn(streetTextures,id)}
const cityGroundedArt = new Set(['ormanci','mimar','gozlukcu','hamam','konut'])
const waterfrontArt = new Set(['liman','liman-duz','tersane','tersane-duz','korsan_kalesi-iskele','kereste','barutane','harita_arsivi'])
export const divanStage = buildingVisualMilestone
export const medreseStage = buildingVisualMilestone
type GrowthArt={bounds:Record<ArtSize,number[][]>;ground:number[][];contact?:number[][];files?:Record<ArtSize,string>}
const growthArtByBuilding: ReadonlyMap<string,Record<string,GrowthArt>> = new Map<string,Record<string,GrowthArt>>([
 ['medrese',medreseGrowthArt],
 ['ambar',ambarGrowthArt],
 ['konut',konutGrowthArt],
 ['kereste',keresteGrowthArt],
 ['kisla',kislaGrowthArt],
 ['elcilik',embassyGrowthArt],
 ['cami',mosqueGrowthArt],
 ['saray',civicGrowthArt.saray],
 ['valilik',civicGrowthArt.valilik],
 ['kahvehane',coffeeGrowthArt],
 ['muze',civicStreetGrowthArt.muze],
 ['carsi',civicStreetGrowthArt.carsi],
 ['hamam',civicStreetGrowthArt.hamam],
 ['ormanci',craftGrowthArt.ormanci],
 ['mimar',craftGrowthArt.mimar],
 ['gozlukcu',craftGrowthArt.gozlukcu],
 ['bagci',produceGrowthArt.bagci],
 ['mahzen',produceGrowthArt.mahzen],
 ['simyahane',produceGrowthArt.simyahane],
 ['tophane',storeGrowthArt.tophane],
 ['barutane',storeGrowthArt.barutane],
 ['depo',storeGrowthArt.depo],
 ['ticaret_merkezi',harborGrowthArt.ticaret_merkezi],
 ['harita_arsivi',harborGrowthArt.harita_arsivi],
 ['korsan_kalesi',harborGrowthArt.korsan_kalesi],
 ['siginak',cultureGrowthArt.siginak],
 ['tekke',cultureGrowthArt.tekke],
 ['mabet',cultureGrowthArt.mabet],
 ['karagoz',cultureGrowthArt.karagoz],
 ['kara_pazar',exchangeGrowthArt],
 ['tasci',stonemasonGrowthArt],
 ['marangoz',carpenterGrowthArt],
 ['camci',glassmakerGrowthArt],
])
export function growthArt(id:string,level:number):GrowthArt|undefined {
 return growthArtByBuilding.get(id)?.[buildingVisualMilestone(level)]
}
const coastArtByVariant: Readonly<Record<string,Record<string,{ files:Record<ArtSize,string>; pin:{x:number;y:number}; bounds:Record<ArtSize,number[][]> }>>> = coastGrowthArt
function coastVariant(id:string,facing?:CoastFacing){
 return (id==='liman'||id==='tersane')&&facing==='straight'?`${id}-duz`:id
}
export function coastGrowth(id:string,level:number){
 return coastArtByVariant[id]?.[buildingVisualMilestone(level)]
}
export function cityBuildingTextureKey(id:string,level=1,facing?:CoastFacing){
 const variant=coastVariant(id,facing)
 if(coastArtByVariant[variant])return `${variant}-growth-${buildingVisualMilestone(level)}`
 if(id==='divan')return `divan-growth-${divanStage(level)}`
 if(growthArtByBuilding.has(id))return `${id}-growth-${buildingVisualMilestone(level)}`
 if(hasStreetArt(id))return `${id}-street-art`
 return buildingArtKey(id,level,facing)
}
export function cityBuildingImage(id:string,level=1,facing?:CoastFacing,size:ArtSize='sm'){
 if(id==='divan'&&divanStage(level)<20)return asset(`/images/game/buildings/parcel-growth/divan-${divanStage(level)}${size==='sm'?'-sm':''}.webp`)
 const growth=growthArt(id,level)
 if(growth?.files)return asset(`/images/game/buildings/${growth.files[size]}`)
 if(growth)return asset(`/images/game/buildings/parcel-growth/${id}-${buildingVisualMilestone(level)}${size==='sm'?'-sm':''}.webp`)
 if(hasStreetArt(id))return asset(`/images/game/buildings/parcel-v10/${id}${size==='sm'?'-sm':''}.webp`)
 const name=coastVariant(id,facing)
 const coastal=coastGrowth(name,level)
 if(coastal)return asset(`/images/game/buildings/${coastal.files[size]}`)
 if(id==='liman'||id==='tersane')return asset(`/images/game/buildings/parcel-v9/${name}${size==='sm'?'-sm':''}.webp`)
 if(name==='ambar'||name==='kereste')return asset(`/images/game/buildings/parcel-v8/${name}${size==='sm'?'-sm':''}.webp`)
 if(cityGroundedArt.has(name))return asset(`/images/game/buildings/parcel-v7/${name}${size==='sm'?'-sm':''}.webp`)
 if(waterfrontArt.has(name))return asset(`/images/game/buildings/parcel-v6/${name}${size==='sm'?'-sm':''}.webp`)
 if(['divan','medrese','carsi','depo','bagci','elcilik'].includes(id))return asset(`/images/game/buildings/parcel-v5/${id}${size==='sm'?'-sm':''}.webp`)
 if(id==='kisla')return asset(`/images/game/buildings/parcel-v4/kisla${size==='sm'?'-sm':''}.webp`)
 if(repainted.has(id))return asset(`/images/game/buildings/parcel-v2/${name}${size==='sm'?'-sm':''}.webp`)
 return buildingImage(id,level,facing,size)
}
export function cityArtOutline(id:string,level:number,size:ArtSize){
 const coastal=coastGrowth(id,level)
 if(coastal)return coastal.bounds[size].map(([x,y])=>({x,y}))
 if(id==='divan'&&divanStage(level)<20){
  const record=growthBounds as Record<string,Record<ArtSize,number[][]>>
  return record[divanStage(level)][size].map(([x,y])=>({x,y}))
 }
 const growth=growthArt(id,level)
 if(growth)return growth.bounds[size].map(([x,y])=>({x,y}))
 if(hasStreetArt(id))return streetTextures[id].bounds[size].map(([x,y])=>({x,y}))
 const key=id==='kisla'?'kisla':id.startsWith('__')?id:`${id}-${buildingStage(level)}`
 return (bounds as Record<string,Record<string,number[][]>>)[key]?.[size]?.map(([x,y])=>({x,y}))
}

/** The shared city catalogue owns both the browser URL and the Phaser key.
 * Legacy atlas/foundation debug scenes keep their independent camera assets. */
export function cityBuildingArt(id:string, level=1, facing?:CoastFacing, size:ArtSize='sm'){
 return {key:cityBuildingTextureKey(id,level,facing),src:cityBuildingImage(id,level,facing,size)}
}

/** The walls grow procedurally; these three bitmaps are their fixed material parts. */
export const CITY_WALL_ART = {
 'parcel-wall-masonry': '/images/game/walls/hillside-stone.webp',
 'parcel-wall-gate': '/images/game/walls/hillside-gate.webp',
 'parcel-wall-tower': '/images/game/walls/hillside-bastion.webp',
} as const
