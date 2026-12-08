import type { ParcelPoint } from './parcel-city'

type Frame = {left:number;top:number;width:number;height:number}
type Pair = readonly [number,number]
type Survey = {
 id:string
 door:readonly Pair[]
 mirrorDoor?:readonly Pair[]
 joints:readonly ParcelPoint[]
 stepOutPx?:number
}

// Surveyed independently for the five cutouts at each occupied parcel. The
// other plots are not inferred from distance: that can pave over a rock,
// neighbouring lot or stream. Slot identity and walking rules stay intact.
const surveys:Readonly<Record<number,Survey>>={
 2:{id:'konut',door:[[.626,.821],[.603,.869],[.547,.864],[.276,.932],[.565,.954]],joints:[{x:1380,y:672}]},
 3:{id:'medrese',door:[[.505,.722],[.514,.676],[.547,.607],[.533,.532],[.505,.529]],joints:[{x:1296,y:1116},{x:1246,y:1164}]},
 // The loading apron meets the road to the east, before the river bridge.
 4:{id:'kereste',door:[[.427,.842],[.532,.91],[.547,.928],[.749,.964],[.167,.964]],stepOutPx:14,joints:[{x:2016,y:1125},{x:2080,y:1122}]},
 // North of the square, connect to the end of the painted market lane.
 5:{id:'carsi',door:[[.386,.82],[.50,.84],[.878,.79],[.36,.705],[.30,.858]],
    mirrorDoor:[[.386,.82],[.50,.84],[.244,.788],[.36,.705],[.30,.858]],
    joints:[{x:1640,y:414}]},
 // Use the nearest loading bay in each orientation. The northwest approach
 // passes between the poplars and the boulder ridge, not through either.
 8:{id:'ambar',door:[[.22,.708],[.119,.822],[.11,.805],[.31,.909],[.16,.869]],
    mirrorDoor:[[.817,.733],[.85,.917],[.854,.89],[.77,.916],[.639,.953]],
    stepOutPx:13,joints:[{x:1457,y:1285},{x:1416,y:1251},{x:1389,y:1214},{x:1344,y:1198},{x:1273,y:1192},{x:1217,y:1182}]},
 // The western lane ends on the south lip of the Hamam clearing.
 9:{id:'hamam',door:[[.315,.918],[.228,.929],[.20,.926],[.176,.944],[.157,.919]],joints:[{x:892,y:1016}]},
 // East bank: approach the painted street beyond the bridge, not the stone parapet.
 11:{id:'kisla',door:[[.24,.931],[.389,.929],[.376,.898],[.419,.895],[.43,.873]],joints:[{x:2312,y:1070}]},


}

export function cityEntranceRoute(id:string,plot:number,level:number,flip:boolean,f:Frame):ParcelPoint[]|null{
 const survey=surveys[plot]
 if(!survey||survey.id!==id||level<1||f.width<=0||f.height<=0)return null
 const stage=level>=20?4:level>=15?3:level>=10?2:level>=5?1:0
 const [u,v]=(flip&&survey.mirrorDoor?survey.mirrorDoor:survey.door)[stage]
 const door={x:f.left+(flip?1-u:u)*f.width,y:f.top+v*f.height}
 const [first]=survey.joints
 if(!Number.isFinite(door.x)||!Number.isFinite(door.y))return null
 if(survey.stepOutPx==null&&door.y+12>=first.y)return null
 // Step straight out of the doorway before turning toward the street.
 const step={x:door.x,y:door.y+(survey.stepOutPx??(first.y-door.y)*.38)}
 return [door,step,...survey.joints]
}
