// HAIR-07 · Long straight hair with blunt bangs. The fringe stays locked
// to the brow. Only the ends of the hair follow through on a footfall.
import {stamp} from './features.mjs?v=8e7c9b46398ede94'
import {colorRamp} from './cuts.mjs?v=8e7c9b46398ede94'

const crown=[
 [13,'KKKKKK'],
 [10,'KKKHHHHHHKKK'],
 [9,'KSHHHHSHHHHHHK'],
 [8,'KSHHHHHHHHHHHHSK'],
 [7,'KSHHHHHHHHHHHHHHSK'],
 [7,'KHHHHLHHHHHLLHHHHK'],
 [6,'KSHLLLHHLLHLHLLLHHHK'],
 [6,'KHLLHHLLHLHHHHHLLLHK'],
 [6,'KHHHHHHHHHSHHHHHHHHK']
]
const fringe=[
 [6,'KSHHHSHHHHSHHHSHHHSK'],
 [6,'KSHHHSHHHHSHHHSHHHSK'],
 [6,'KSHHSSSSSSSSSSSSHHSK'],
 [6,'KSHD............DHSK'],
 [6,'KSHD............DHSK'],
 [6,'KSHS............SHSK'],
 [6,'KSHS............SHSK'],
 [6,'KSHSD..........DSHSK'],
 [6,'KSHSD..........DSHSK'],
 [6,'KSHSD..........DSHSK'],
 [6,'KSHSD..........DSHSK'],
]
// The near lock ends at the jaw, above the arm swing.
const profile=[
 [13,'KKKKKK'],
 [10,'KKKHHHHHHKKK'],
 [9,'KSSHHHHHHHHHHK'],
 [8,'KSSHHHHHHSHHHHHK'],
 [7,'KSSHHHHHHHHHHHHHSK'],
 [6,'KSSHHHHHHLHHHHLLHHK'],
 [6,'KSSHLLLHLLLHLLHLLLHK'],
 [5,'KSSHLLLLHHHLLHHHHLLHK'],
 [5,'KSSHHHHHHHHHHSHHHHHHSK'],
 [5,'KSSHHHSHHHHSHSHHHSHHSK'],
 [5,'KSSHHSSHHHHSHSSSSSSSDK'],
 [5,'KSSHHSSHHH.......SDK'],
 [5,'KSSHHSSHHH.......SK'],
 [5,'KSSHHSSHHH.......SK'],
 [5,'KSSHHSSHHH'],
 [5,'KSSHHSSHHH'],
 [5,'KSSHHSSHHH'],
 [5,'KSSHHSSHHH'],
 [5,'KSSHHSSHHH'],
 [5,'KSSHHSSHHS'],
 [5,'KSSHHSSSSD']
]
const rear=[
 [6,'KSHHHHHHHHSHHHHHHHSK'],
 [6,'KSHHHSHHHHHHHHSHHHSK'],
 [6,'KSHHHSHHHHHHHHSHHHSK'],
 [6,'KSHHHSHHHHHHHHSHHHSK'],
 [6,'KSHHHSHHHHHHHHSHHHSK'],
 [6,'KSHHHSHHHHHHHHSHHHSK'],
 [6,'KSHHHSHHHHSHHHSHHHSK'],
 [6,'KSHHHSHHHHSHHHSHHHSK'],
 [6,'KSHHSSHHHHSHHHSSHHSK'],
 [6,'KSHHSSHHHHSHHHSSHHSK'],
 [6,'KSSHSSHHHHSHHHSSHSSK'],
 [6,'KSSHSSHHHSSHHHSSHSSK'],
 [6,'KSSHSSHHHSSHHHSSHSSK'],
 [7,'KSSHSSHHSSHHSSHSSK'],
 [9,'KDSSHHSSHHSSDK'],
 [10,'KDSSHSSHHSDK'],
 [11,'KDSSSSHSDK'],
 [12,'KDSSSSDK'],
 [13,'KKDDKK'],
 [15,'KK']
]
const curtain=[
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [6,'KSHSDDDDDDDDDDDDSHSK'],
 [7,'KSSDDDDDDDDDDDDSSK'],
 [7,'KSDDDDDDDDDDDDDDSK'],
 [8,'KKDDDDDDDDDDDDKK'],
 [10,'KKKKKKKKKKKK']
]
const train=[
 [5,'KSSHHSSHHK'],
 [5,'KSSSHSSHHK'],
 [5,'KSSSHSSHSK'],
 [5,'KDSSHSSSK'],
 [5,'KDSSHSSSK'],
 [5,'KSSHHSSDK'],
 [5,'KSSHHSSK'],
 [5,'KDSSHSDK'],
 [6,'KDSSDK'],
 [6,'KDSDK'],
 [7,'KKK']
]

export function longHair(t,view,dx,dy,phase,moving){
 const [D,S,H,L]=colorRamp(t)
 const palette={K:'#110a17',D,S,H,L}
 const side=view==='right',rearView=view==='back'
 const sway=moving?[0,0,1,1,0,0,-1,-1][phase&7]:0
 function draw(rows,y,lag=0){
   const cut=lag?rows.map(([x,line],i)=>[x+(y+i>=(side?27:rearView?32:28)?lag:0),line]):rows
   return stamp(cut,y,palette,dx,dy)
 }
 return {
   front:draw(side?profile:[...crown,...(rearView?rear:fringe)],5,rearView?sway:0),
   back:rearView?Array(32*42):side?draw(train,21,moving&&sway?-1:0):draw(curtain,18,sway)
 }
}
