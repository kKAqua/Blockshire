// HAT-03 · Crescent. One gold pin, aligned at the visible temple on
// each rig. The icon and the three poses share the same pixel pattern.
import {stamp} from './features.mjs?v=60ac9e0e38178c94'
const gold={K:'#32192d',S:'#aa502e',A:'#db783b',G:'#f4af49',Y:'#ffe391',H:'#fff9cb'}
const moon=[
 [1,'KKKK'],
 [2,'KYHK'],
 [3,'KYHK'],
 [4,'KYYK'],
 [4,'KGYK'],
 [0,'K..KGGGK'],
 [0,'KYYGGAK'],
 [1,'KGAAK'],
 [2,'KKKK']
]
const reverse=moon.map(([x,row])=>[8-x-row.length,[...row].reverse().join('')])
const base={front:[7,7],right:[8,8],back:[17,7]}
export const pins=[
 base,
 {front:[7,7],right:[8,6],back:[17,7]},
 base,
 {front:[11,6],right:[7,14],back:[13,6]},
 {front:[4,10],right:[6,13],back:[20,10]},
 base,
 base,
 base,
 {front:[7,6],right:[8,5],back:[17,6]},
 {front:[4,10],right:[5,11],back:[20,10]},
 base,
 {front:[7,6],right:[8,5],back:[17,6]}
]
export function crescent(view,dx,dy,race=0){
 const [x,y]=pins[race][view]
 return stamp(view==='back'?reverse:moon,y,gold,x+dx,dy)
}
