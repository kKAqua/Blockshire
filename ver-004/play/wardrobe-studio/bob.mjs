// HAIR-06 · Short Bob. Chin-length panels curl under the jaw. A broken
// fringe and the cool reflected band wrap around the same crown on turns.
import {stamp} from './features.mjs?v=389faabf5da32fbe'

const front=[
 [13,'KKKKKK'],
 [10,'KKKHHSHHHKKK'],
 [9,'KHHHHHHHHHHHSK'],
 [8,'KSHHHHHSHHHHHHSK'],
 [7,'KSHHHHSHHHHHHHHHSK'],
 [7,'KHHLLHHHHHHLLLHHHK'],
 [6,'KHHLLLHHLLHLHLLLLHHK'],
 [6,'KHLLHHLHLHHHHHLHLLHK'],
 [6,'KHHHHHSHHHHHSHHHHHHK'],
 [5,'KSHHHSHHHHSHHHHHSHHHSK'],
 [5,'KSHHHSHHHSHHHSHHHSHHSK'],
 [5,'KSHHSHHSS.SHHSSHSSHHSK'],
 [5,'KSHHS......S.....SHHSK'],
 [5,'KSHHS............SHHSK'],
 [5,'KSHHS............SHHSK'],
 [5,'KSSHSD..........DSHSSK'],
 [5,'KDHHSD..........DSHHSK'],
 [6,'KSHSD..........DSHSK'],
 [6,'KDSSSD........DSSSDK'],
 [7,'KDSSDK......KDSSDK'],
 [8,'KKKKK......KKKKK']
]
const profile=[
 [13,'KKKKKK'],
 [10,'KKKHHHHSHKKK'],
 [9,'KSHHHHHHHSHHHK'],
 [8,'KSHHHHHHHHSHHHSK'],
 [7,'KSSHHHHSHHHHHHHHSK'],
 [6,'KSSHHHLHHHHHLLLHHHK'],
 [6,'KSHHLLLLLHHLLHLLLHHK'],
 [5,'KSSHHLLHLHLLHHHHLLHHK'],
 [5,'KSHHHHHHSHHHHHSHHHHHSK'],
 [5,'KSHHHHSHHHHHHSHHHSHHSK'],
 [5,'KSHHHSHHHSHHHSHHHHSHSK'],
 [5,'KSHHSSHHHSHS...SHHSSSK'],
 [5,'KSHHSSHHHS.......SDK'],
 [5,'KSHHSSHHHS........KK'],
 [5,'KSHHSSHHHS'],
 [5,'KSSHHSHHSS'],
 [5,'KDSSHSHHSS'],
 [6,'KDSSSSHSD'],
 [6,'KDDSSSHSK'],
 [7,'KKDDSSSK'],
 [9,'KKKKK']
]
const back=[
 [13,'KKKKKK'],
 [10,'KKKHHSHHHKKK'],
 [9,'KSHHHHHHHHHHHK'],
 [8,'KSHHHHHHSHHHHHSK'],
 [7,'KSHHHHHHHHHHHHHHSK'],
 [7,'KHHLLHHHHHHHLLHHHK'],
 [6,'KHHLLLHHLLHLLHLLLHHK'],
 [6,'KHLHHLHLLLLHLHHLHLHK'],
 [6,'KHHHHHHHHSHHHHHHHHHK'],
 [5,'KSHHSHHHHHHHHHSHHHHHSK'],
 [5,'KSHHSHHHHSHHHHHHSHHHSK'],
 [5,'KSHHHHHHHSHHHHHHSHHHSK'],
 [5,'KSHHHHSHHHHHHSHHSHHHSK'],
 [5,'KSHHSHSHHHHHHSHHHSHHSK'],
 [5,'KSHHSHHHHHSHHHHSHSHHSK'],
 [5,'KSSHSHHSHHSHHSHSHSHSSK'],
 [5,'KDSHSSHSHHSHHSHSSSHSDK'],
 [6,'KSSHSSHSHSSSHSSHSSDK'],
 [6,'KDSSSSSSSSSSSSSSSSDK'],
 [7,'KKDSSSDSSSSSSDSSDK'],
 [9,'KKDDDDDDDDDDKK'],
 [11,'KKKKKKKKKK']
]
export function shortBob(dir,pal,dx,dy,phase,moving){
 const cut=dir==='right'?profile:dir==='back'?back:front
 // A one-cell follow-through at the tips, tied to the eight footfalls.
 const sway=moving?[0,0,1,0,0,0,-1,0][phase]:0
 const rows=sway?cut.map(([x,line],i)=>[x+(i>=18?sway:0),line]):cut
 return stamp(rows,5,pal,dx,dy)
}
