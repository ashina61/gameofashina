import { buildingVisualMilestone, type BuildingVisualMilestone } from './building-visual-milestones'

// Dimensions are the visible architecture in world pixels, never the source
// canvas. A small business should not be rendered as a public monument just
// because its cutout is wide. The plot and road always cap this budget.
const streetWidths: Readonly<Record<string, number>> = {
 kereste: 198,
}

const civicWidths: Readonly<Record<string, Record<BuildingVisualMilestone, number>>> = {
 muze: {1:155,5:181,10:207,15:225,20:236},
 carsi: {1:150,5:175,10:200,15:227,20:240},
 hamam: {1:145,5:169,10:194,15:216,20:229},
 ormanci: {1:142,5:161,10:179,15:193,20:210},
 mimar: {1:144,5:163,10:182,15:196,20:213},
 gozlukcu: {1:138,5:155,10:173,15:190,20:206},
 bagci: {1:144,5:175,10:185,15:188,20:190},
 mahzen: {1:142,5:170,10:185,15:196,20:211},
 simyahane: {1:142,5:170,10:184,15:197,20:212},
 tophane: {1:150,5:179,10:191,15:203,20:216},
 barutane: {1:141,5:169,10:180,15:191,20:204},
 depo: {1:157,5:185,10:196,15:209,20:222},
 ticaret_merkezi: {1:155,5:183,10:196,15:208,20:220},
 harita_arsivi: {1:147,5:170,10:181,15:193,20:206},
 siginak: {1:150,5:174,10:185,15:197,20:208},
 tekke: {1:148,5:177,10:193,15:205,20:218},
 mabet: {1:156,5:180,10:194,15:207,20:222},
 karagoz: {1:151,5:178,10:190,15:204,20:216},
 ambar: {1:211,5:217,10:225,15:229,20:232},
 divan: {1:252,5:256,10:260,15:264,20:270},
 saray: {1:196,5:200,10:208,15:216,20:228},
 valilik: {1:212,5:222,10:230,15:239,20:247},
 // These outlines get larger in detail and mass, but not by flooding the lot.
 cami: {1:152,5:186,10:210,15:222,20:234},
 medrese: {1:200,5:208,10:216,15:224,20:232},
 elcilik: {1:156,5:164,10:173,15:192,20:212},
 konut: {1:182,5:188,10:194,15:200,20:213},
 kahvehane: {1:164,5:174,10:184,15:194,20:204},
 kara_pazar: {1:135,5:147,10:156,15:163,20:173},
 tasci: {1:142,5:155,10:167,15:178,20:190},
 marangoz: {1:174,5:182,10:190,15:198,20:206},
 camci: {1:158,5:171,10:184,15:195,20:206},
 kisla: {1:174,5:188,10:204,15:195,20:230},
}

export function landArtSize(id: string, level: number, civicPlot: boolean){
 const width = civicWidths[id]?.[buildingVisualMilestone(level)] ?? streetWidths[id] ?? (civicPlot ? 270 : 245)
 return {width, height: civicPlot ? 204 : 152}
}
