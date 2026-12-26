// HAT-01 · A cracked golden shell. Keys are attached to the same head
// translation as the hair, including the two highest side-walk frames.
import {stamp} from './features.mjs?v=3dbdbf28b02f0a67'
const egg={K:'#110c19',D:'#99512d',S:'#da853e',A:'#f4af43',H:'#ffda61',L:'#ffef9d',W:'#fffbe4'}
const crown=[
 [13,'KKKKKK'],
 [11,'KKSHLLHSKK'],
 [10,'KAHHLLLLLLAK'],
 [9,'KHLLHLHLLLLWHK'],
 [8,'KHHLLHHHHLLLHHHK'],
 [7,'KAHHHHHHHHHHHDSHHK'],
 [7,'KHHDHAHHHHHHHHDHHK'],
 [6,'KSHHSDHHHAHHHHHDSHHK']
]
const front=[
 [6,'KSHHHKHHHDHAHDHK.HSK'],
 [6,'DSHHHKHHKDKHKDKK.HSD'],
 [5,'KSSAHHKDK..KK.K...KASK'],
 [5,'KSSSAKK............SSK'],
 [5,'KDSSSK.............KSK'],
 [5,'KDDKK...............KK'],
 [5,'KDK']
]
const right=[
 [6,'KSHHHHHHHSDHHHAHHDHK'],
 [6,'KSSHHHDDHHKDHHSHK.HSK'],
 [5,'KSSSAHHKSHAKAHKK...KK'],
 [5,'KDSSSSKK.SKKSK'],
 [5,'KDDSSSK..K..K'],
 [6,'KDDKK'],
 [6,'KDK']
]
const back=[
 [6,'KAHHHHHHHDHHDHHHHHSK'],
 [6,'KSHHADHAHKHHKHHAHHHK'],
 [5,'KSSHHKHAAKAHKHAADHASSK'],
 [5,'KDSSA.KHK.SH.KDK.KASSK'],
 [5,'KDDKK..K..KD..K...KSDK'],
 [6,'KK........K......KK']
]
export function eggshell(dir,dx,dy){
 const rim=dir==='right'?right:dir==='back'?back:front
 return stamp([...crown,...rim],4,egg,dx,dy)
}

// Remove the part of the silhouette tucked under the shell, keeping the
// fringe and temple strands intact. The original hair sheet stays reusable.
export function fitHair(t,dir,phase,moving,hair,hat){
 if(t.hat===2)return hair
 const first=hat?.findIndex(Boolean)??-1
 if(first<0)return hair
 const copy=hair.slice()
 const top=Math.floor(first/32)
 const center=first%32+3
 copy.forEach((value,i)=>{
   const y=Math.floor(i/32)-top
   const x=i%32-center
   if(y<=7||hat[i]||(y<=9&&(x< -10||x>9))||(y<=11&&(x< -11||x>10)))delete copy[i]
 })
 return copy
}

// HAT-02 · Six forked ice crystals around a pale cyan center. The edge
// remains legible over both Frost hair and Black Plum. Nothing is trimmed.
const ice={D:'#213360',B:'#385e9d',S:'#6498d5',L:'#a3edff',W:'#faffff',C:'#45cff7'}
const flake=[
 [4,'BSB'],
 [3,'BSWSB'],
 [1,'BSBWLWBSB'],
 [0,'BSWBBLBBWSB'],
 [0,'BWWWBWBWWWB'],
 [1,'BDLWCWLDB'],
 [0,'DWWWDWDWWWD'],
 [0,'DDWDDLDDWDD'],
 [1,'DBDWLWDBD'],
 [3,'DBWBD'],
 [4,'DBD']
]
export function snowflake(dir,dx,dy){
 // In profile the pin sits at the near temple. Rear view reverses the part.
 const x=dir==='right'?13:dir==='back'?9:22
 return stamp(flake,5,ice,x-5+dx,dy)
}
