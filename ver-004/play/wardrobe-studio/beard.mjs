// HAIR-09 · Full Beard. The cropped crest, sideburns, moustache and
// squared chin are one hair mask. The eye line and lip remain separate.
import {stamp} from './features.mjs?v=f3d03dad000bbb7a'
import {frost} from './model.mjs?v=f3d03dad000bbb7a'
const profile=[
 [13,'KKKKKK'],
 [12,'KDSMHMMK'],
 [12,'D...SDMM'],
 [17,'SSMM'],
 [0,''],[0,''],[0,''],[0,''],[0,''],[0,''],
 [11,'SS'],
 [10,'KSSM'],
 [10,'KSSSM.MMMMMM'],
 [11,'KSSSMMM..MMMMK'],
 [11,'KSSSMMMSSMMMMK'],
 [12,'KSSMMSMMMSMMK'],
 [12,'KSSMSMMMMMSSK'],
 [12,'KSSSSMMMMMKK'],
 [13,'KKKKDSMMMKK'],
 [17,'KKKKK']
]
const front=[
 [13,'KKKKKK'],
 [12,'KDSMMMHK'],
 [12,'SS..SMMH'],
 [16,'SMM'],
 [0,''],[0,''],[0,''],[0,''],[0,''],[0,''],[0,''],[0,''],
 [10,'S..........S'],
 [9,'KSSM......MSSK'],
 [9,'KSSMMMMMMMMSSK'],
 [9,'KSSMMM..MMMSMK'],
 [9,'KSSMMSSSSMMMSK'],
 [10,'KSSMSMMMMSMK'],
 [10,'KSSSMMMMMSSK'],
 [11,'KDDSMMMSSK'],
 [12,'KKSSMMKK'],
 [14,'KKKK']
]
const rear=[
 [13,'KKKKKK'],
 [12,'KDSMMMHK'],
 [12,'SSMMMSSM'],
 [13,'SSSSSS'],
 [0,''],[0,''],[0,''],[0,''],[0,''],[0,''],[0,''],[0,''],
 [9,'KS..........SK'],
 [8,'KDS..........SDK'],
 [8,'KDS..........SDK'],
 [9,'KDS........SDK'],
 [10,'KK........KK']
]
const tint=(hex,target,amount)=>'#'+hex.slice(1).match(/../g).map((s,i)=>{
 const v=parseInt(s,16)
 return Math.round(v+(target[i]-v)*amount).toString(16).padStart(2,'0')
}).join('')
function dye(color){
 const K='#110916'
 if(color==='#e5e4e0')return {K,D:'#565468',S:'#868490',M:'#bfc1c2',H:color}
 if(color==='#b55170')return {K,D:'#592044',S:'#963c61',M:color,H:'#d67588'}
 if(color===frost[2])return {K,D:frost[0],S:frost[1],M:color,H:frost[3]}
 const dark=[26,13,34],soft=[255,241,222]
 const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16))
 return .3*r+.59*g+.11*b<63?
   {K,D:color,S:tint(color,soft,.13),M:tint(color,soft,.25),H:tint(color,soft,.42)}:
   {K,D:tint(color,dark,.63),S:tint(color,dark,.31),M:color,H:tint(color,soft,.3)}
}
export function fullBeard(view,dx,dy,color){
 const side=view==='right'
 return stamp(side?profile:view==='back'?rear:front,side?9:8,dye(color),dx,dy)
}
