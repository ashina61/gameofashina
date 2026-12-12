import type { ParcelPoint } from './parcel-city'

type Frame = {left:number;top:number;width:number;height:number}
type Pair = readonly [number,number]
type Doors = { front:readonly Pair[]; mirroredBay?:readonly Pair[] }
type Approach = {
 joints:readonly [ParcelPoint, ...ParcelPoint[]]
 stepOutPx?:number
 reviewedBuildings:readonly string[]
}

// Door geometry belongs to the art family, not to the player's chosen plot.
// A mirrored building may use another real loading bay facing the approach.
const doors:Readonly<Record<string,Doors>>={
 tekke:{front:[[.37,.885],[.361,.800],[.367,.879],[.339,.868],[.403,.901]]},
 mabet:{front:[[.49,.920],[.50,.835],[.139,.864],[.511,.948],[.498,.945]]},
 karagoz:{front:[[.64,.884],[.301,.817],[.652,.802],[.613,.871],[.507,.945]]},
 bagci:{front:[[.247,.794],[.430,.863],[.275,.765],[.126,.830],[.395,.869]]},
 barutane:{front:[[.623,.864],[.563,.887],[.527,.886],[.633,.899],[.569,.933]]},
 tophane:{front:[[.619,.928],[.412,.826],[.504,.906],[.583,.923],[.490,.905]]},
 siginak:{front:[[.312,.778],[.351,.786],[.290,.786],[.318,.787],[.352,.831]]},
 saray:{front:[[.302,.793],[.337,.855],[.316,.835],[.307,.833],[.503,.954]]},
 valilik:{front:[[.373,.867],[.371,.853],[.399,.889],[.356,.881],[.369,.896]]},
 // Connect the trading hall, loading front, and the archive's open arcade.
 ticaret_merkezi:{front:[[.354,.897],[.422,.736],[.29,.804],[.486,.852],[.463,.797]]},
 depo:{front:[[.426,.873],[.371,.649],[.508,.856],[.428,.823],[.493,.935]]},
 harita_arsivi:{front:[[.544,.885],[.463,.878],[.459,.904],[.529,.918],[.511,.898]]},
 // Stairs, storefront opening, and the actual door of the drawing office.
 ormanci:{front:[[.53,.889],[.435,.895],[.405,.898],[.333,.878],[.316,.865]]},
 gozlukcu:{front:[[.412,.872],[.344,.892],[.315,.889],[.294,.890],[.327,.908]]},
 mimar:{front:[[.235,.862],[.254,.861],[.229,.891],[.265,.891],[.144,.862]]},
 // The cold-store door stays separate from the exposed coffee shelves.
 mahzen:{front:[[.283,.814],[.302,.675],[.235,.849],[.361,.830],[.163,.858]]},
 // Meet the uncovered edge of the workshop bay before the work benches.
 simyahane:{front:[[.806,.844],[.354,.778],[.575,.867],[.468,.853],[.542,.907]]},
 // Exchange counter frontage at the early stages and the left door at stage 15.
 kara_pazar:{front:[[.432,.912],[.315,.898],[.428,.919],[.146,.844],[.426,.908]]},
 // The kiln and the stocked display are not entrances; use the open workshop bay.
 camci:{front:[[.183,.861],[.195,.866],[.187,.868],[.167,.854],[.163,.879]]},
 tasci:{front:[[0.234,0.926],[0.284,0.856],[0.436,0.921],[0.261,0.861],[0.463,0.94]]},
 marangoz:{front:[[0.312,0.896],[0.271,0.901],[0.266,0.881],[0.257,0.896],[0.344,0.916]]},
 kahvehane:{front:[[0.454,0.931],[0.477,0.94],[0.688,0.965],[0.697,0.94],[0.505,0.916]]},
 konut:{front:[[.626,.821],[.603,.869],[.547,.864],[.276,.932],[.565,.954]]},
 medrese:{front:[[.505,.722],[.514,.676],[.547,.607],[.533,.532],[.505,.529]]},
 kereste:{front:[[.427,.842],[.532,.91],[.547,.928],[.749,.964],[.167,.964]]},
 carsi:{front:[[.386,.82],[.50,.84],[.878,.79],[.36,.705],[.30,.858]],mirroredBay:[[.386,.82],[.50,.84],[.244,.788],[.36,.705],[.30,.858]]},
 ambar:{front:[[.22,.708],[.119,.822],[.11,.805],[.31,.909],[.16,.869]],mirroredBay:[[.817,.733],[.85,.917],[.854,.89],[.77,.916],[.639,.953]]},
 hamam:{front:[[.315,.918],[.228,.929],[.20,.926],[.176,.944],[.157,.919]]},
 kisla:{front:[[.24,.931],[.389,.929],[.376,.898],[.419,.895],[.43,.873]]},
 // Courtyard variants connect at the outer threshold, not past the fountain.
 cami:{front:[[.312,.911],[.353,.955],[.271,.955],[.284,.916],[.414,.93]]},
 muze:{front:[[.275,.95],[.197,.921],[.17,.901],[.546,.935],[.514,.926]]},
 elcilik:{front:[[.339,.876],[.248,.871],[.312,.95],[.436,.99],[.399,.906]]},
}

// Street contacts and obstacle-free approach corridors belong to the plot.
// Do not draw an unreviewed entrance across rocks, water or other plots.
const approaches:Readonly<Record<number,Approach>>={
 1:{reviewedBuildings:['tekke','mabet','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','kahvehane', 'marangoz', 'tasci'],stepOutPx:14,joints:[{x:1932,y:647},{x:1935,y:698}]},
 2:{reviewedBuildings:['tekke','mabet','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','carsi','cami','muze','elcilik','kahvehane','marangoz','tasci'],joints:[{x:1380,y:672}]},
 3:{reviewedBuildings:['medrese','cami'],joints:[{x:1296,y:1136},{x:1246,y:1164}]},
 4:{reviewedBuildings:['kereste'],stepOutPx:14,joints:[{x:2016,y:1125},{x:2080,y:1122}]},
 5:{reviewedBuildings:['tekke','karagoz','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','carsi','konut'],joints:[{x:1640,y:414}]},
 6:{reviewedBuildings:['tekke','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','medrese','kereste','carsi','kisla','muze','elcilik','marangoz','tasci'],stepOutPx:10,joints:[{x:1076,y:767},{x:1113,y:813}]},
 7:{reviewedBuildings:['tekke','karagoz','barutane','tophane','siginak','depo','harita_arsivi','ormanci','gozlukcu','simyahane','konut','medrese','kisla'],stepOutPx:6,joints:[{x:2304,y:800},{x:2295,y:830}]},
 8:{reviewedBuildings:['ambar'],stepOutPx:13,joints:[{x:1457,y:1285},{x:1416,y:1251},{x:1389,y:1214},{x:1344,y:1198},{x:1273,y:1192},{x:1217,y:1182}]},
 9:{reviewedBuildings:['tekke','mabet','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','hamam','cami','muze','elcilik','kahvehane','marangoz','tasci'],joints:[{x:892,y:1016}]},
 10:{reviewedBuildings:['tekke','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','medrese','kereste','carsi','kisla','muze','elcilik','marangoz','tasci'],stepOutPx:8,joints:[{x:2157,y:393},{x:2206,y:425}]},
 11:{reviewedBuildings:['tekke','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','kisla','cami','muze','elcilik'],joints:[{x:2312,y:1070}]},
 12:{reviewedBuildings:['tekke','mabet','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','medrese','kereste','carsi','ambar','kisla','cami','muze','elcilik','kahvehane','marangoz','tasci'],stepOutPx:8,joints:[{x:1123,y:432},{x:1116,y:485}]},
 14:{reviewedBuildings:['tekke','mabet','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','medrese','kereste','carsi','hamam','kisla','cami','muze','elcilik','kahvehane','marangoz','tasci'],stepOutPx:10,joints:[{x:1017,y:1257},{x:1038,y:1287}]},
 17:{reviewedBuildings:['tekke','karagoz','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','medrese','kereste','carsi','ambar','hamam','kisla','muze','elcilik','marangoz','tasci'],stepOutPx:10,joints:[{x:1030,y:1420},{x:981,y:1358},{x:967,y:1312}]},
 18:{reviewedBuildings:['tekke','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','simyahane','konut','medrese','kisla'],joints:[{x:457,y:842}]},
 20:{reviewedBuildings:['tekke','karagoz','barutane','tophane','siginak','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','simyahane','konut','medrese','kisla'],joints:[{x:2702,y:853}]},
 21:{reviewedBuildings:['tekke','mabet','karagoz','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','simyahane','kara_pazar','konut','medrese','kereste','kisla','elcilik','marangoz','tasci'],stepOutPx:8,joints:[{x:2484,y:1361}]},
 22:{reviewedBuildings:['tekke','karagoz','bagci','barutane','tophane','siginak','saray','valilik','ticaret_merkezi','depo','harita_arsivi','ormanci','gozlukcu','mimar','mahzen','simyahane','kara_pazar','camci','konut','medrese','kisla'],stepOutPx:12,joints:[{x:2725,y:1157},{x:2690,y:1202}]},
}

export function cityEntranceRoute(id:string,plot:number,level:number,flip:boolean,f:Frame):ParcelPoint[]|null{
 const approach=approaches[plot], building=Object.hasOwn(doors,id)?doors[id]:undefined
 if(!approach||!building||!approach.reviewedBuildings.includes(id)||level<1||f.width<=0||f.height<=0)return null
 const stage=level>=20?4:level>=15?3:level>=10?2:level>=5?1:0
 const [u,v]=(flip&&building.mirroredBay?building.mirroredBay:building.front)[stage]
 const door={x:f.left+(flip?1-u:u)*f.width,y:f.top+v*f.height}
 const [first]=approach.joints
 if(!Number.isFinite(door.x)||!Number.isFinite(door.y))return null
 if(approach.stepOutPx==null&&door.y+12>=first.y)return null
 // Step straight out of the doorway before turning toward the street.
 const step={x:door.x,y:door.y+(approach.stepOutPx??(first.y-door.y)*.38)}
 return [door,step,...approach.joints]
}
