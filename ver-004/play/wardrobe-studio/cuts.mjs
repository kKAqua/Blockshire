import {shortCurls} from './shortcurls.mjs?v=8e7c9b46398ede94'
import {shortBob} from './bob.mjs?v=8e7c9b46398ede94'
import {frost} from './model.mjs?v=8e7c9b46398ede94'
// HAIR-04 through HAIR-06 and HAIR-11. One editable palette for the entire hairstyle,
// with a fixed outline and fixed tooth and eye colors on the bear.
import {stamp} from './features.mjs?v=8e7c9b46398ede94'

const ponySide=[
 [6,'KKKKKKKK'],
 [6,'KSSHHSKK'],
 [7,'KSSSSHHK'],
 [6,'KKKSSHSK'],
 [5,'KSHHHSDHHKKKKK'],
 [4,'KSSSSDHDKSHHSSSKK'],
 [4,'KKKKDDKSHHHHHHHHHKK'],
 [8,'KSSHHHHHHHHLLHHK'],
 [7,'KSSHHSHHHHHLLLLHSK'],
 [7,'KSHHSHHHHHHHLLLHHK'],
 [7,'KSHSSHLHSHHHHHSHHSK'],
 [7,'KSSSHLLHHSHHLHHSSSK'],
 [6,'KSSSHHLHHHSSHHLLLHSK'],
 [6,'KSSSHHHHHS.SSSHLLHHK'],
 [6,'KSSHSHHHS...SSSHHHHK'],
 [6,'KSSHSHHHS.....SSHHHK'],
 [6,'KSSSSHHS.......SSHHK'],
 [6,'KSSSSSHS.........SHK'],
 [7,'KSS.SS'],
 [7,'KSSKS'],
 [8,'KSK.S'],
 [9,'K.K']
]
const ponyFront=[
 [11,'KKKKKK'],
 [10,'KSSHHHLK'],
 [11,'KSHHLLHKK'],
 [9,'KKSSHSSHHSK'],
 [8,'KSHHHDDSSKKKK'],
 [7,'KSSSDKSHHHHHHSKK'],
 [7,'KKKKSHHHHHHHLLHHK'],
 [8,'KSSHSHHHHHHLLLLHHK'],
 [7,'KSHSHHHHHHHHLLLHSHK'],
 [7,'KSHSHLHSHHHHHLSSHHSK'],
 [6,'KSSSHLLHSHHLLHHHLLHSK'],
 [6,'KSSHHLHHSHSHHLLHHSSK'],
 [6,'KSSHHHHS.HSHHHHHHHSK'],
 [6,'KSSHHHS...SSHHHSHHSK'],
 [6,'KSHHHS.....SSHHSSHSK'],
 [6,'KSHHS.......SHH.SHSK'],
 [6,'KSSS........SH..SSSK'],
 [7,'KSS.............SSK'],
 [7,'KSS.............SSK'],
 [8,'KSK...........KSK'],
 [8,'KK.............KK'],
 [9,'K.............K']
]
const ponyBack=[
 [14,'KKKKKK'],
 [13,'KSHHLLHSK'],
 [12,'KSHHLLHHSKK'],
 [10,'KKSHHHHHHSSK'],
 [9,'KSHSSHHSSHHSKK'],
 [8,'KHHSHDDDDSHHSHK'],
 [7,'KSHHSDDDDHSHHHSK'],
 [6,'KSHLSHHLHHSHLLHHSK'],
 [6,'KHLLSHLHHHHSLLHSHHK'],
 [6,'KHHSSHHHSLLHSHHSHHSK'],
 [6,'KHSDSHHSSHLHHSHHSSSK'],
 [6,'KSSDHHHSHHSHHSSSHHSK'],
 [6,'KSHDHHHSHHSSHHSDSSSK'],
 [6,'KSSSHHSLLHSDSHHSDSSK'],
 [6,'KSSSHSSHHHSDSHHSDSSK'],
 [6,'KSSSHSHHHSDSHHHSDSSK'],
 [7,'KSDHHSHHSSDHHSDSDSK'],
 [7,'KDSHHSSHHSDHSDSDSK'],
 [8,'KSSHDSHHSDSSSDDK'],
 [8,'KSDSDSHHSDDSDKK'],
 [9,'KKDKSSHSDSDKK'],
 [11,'KKSSHSDKK'],
 [13,'KSSDK'],
 [13,'KSDK'],
 [14,'KK']
]

// A pelt is one hair silhouette. The muzzle and teeth overhang the
// forehead, leaving both human expressions and the chin independent.
const bearSide=[
 [17,'KKKK'],
 [7,'KKK......KDSSSK'],
 [6,'KSSSK..KKKDDDDSK'],
 [5,'KSDSSSKKSSSSSSSKK'],
 [5,'KDDKSSSSSSSSSSSSSK'],
 [5,'KDKAASSSSSSHHHHKWK'],
 [6,'KDADSSKWDSSHHHHKK'],
 [7,'KKKDSKKDDSSAAAASK'],
 [8,'KDDSSDDDDHAAAAHSK'],
 [8,'KDSSSSDHHHHAAHHSK'],
 [7,'KDDDSSDHHHKWWKKWHK'],
 [6,'KDDDDSDHKWK.....DDK'],
 [5,'KDDDDDSHK........DK'],
 [7,'KDDDSHK'],
 [6,'KDDDDDK'],
 [5,'KDDDSDDSK'],
 [6,'KDSSDDSK'],
 [5,'KDDSKDSK'],
 [4,'KDDKDKSSK'],
 [5,'KK.K.KKK']
]
const bearFront=[
 [8,'KKKK........KKKK'],
 [7,'KSSSSK......KSSSSK'],
 [6,'KSADDKSKKKKKKSKDDASK'],
 [6,'KDDAKSSSSSSSSSSKADDK'],
 [6,'KDDSSSSSHHHHSSSSSDDK'],
 [7,'KSSSSSHHHHHHSSSSSK'],
 [7,'KSSKWKSHHHHSKWKSSK'],
 [7,'KDSKKKSHHHHSKKKSDK'],
 [7,'KDSSSHHAAAAHHSSSDK'],
 [6,'KDDSSHHHAAHHHHSSDDK'],
 [6,'KDSHHHKKWWKKHHHSSDK'],
 [6,'KDSHKKW....WKKHSSDK'],
 [6,'KDSKW........WKSSDK'],
 [6,'KDSSK..........KSSDK'],
 [5,'KDDSK............KSDDK'],
 [5,'KDSSK............KSSDK'],
 [6,'KDSK............KSDK'],
 [5,'KDSDK............KDSDK'],
 [4,'KDSKSK............KSKSDK'],
 [5,'KK.KDK..........KDK.KK'],
 [8,'KK..........KK']
]
const bearBack=[
 [8,'KKKK........KKKK'],
 [7,'KSSSSK......KSSSSK'],
 [6,'KSHHHSKKKKKKKKSHHHSK'],
 [6,'KSSSHSSHHHHHHSSHSSSK'],
 [6,'KDSSSHHHHHHHHHHSSSDK'],
 [7,'KDSSHHHHHHHHHHSSDK'],
 [7,'KSHHHHHSHHHHHHHHSK'],
 [7,'KSSHHHHSSHHHHSHHSK'],
 [7,'KSHSHHHHSHHHSHHHSK'],
 [6,'KSSSSHSHHSHHSHHSHSSK'],
 [6,'KDSSHSSHHSHHSSHHSSDK'],
 [6,'KDSSSHSHSSSSSHSSSSDK'],
 [6,'KSDSSSSSSSDSHSSSDDSK'],
 [6,'KDSDSSSHSSDSSSSSDSDK'],
 [5,'KDDSSSSDSDSSSDDSSDSSDK'],
 [5,'KDDSSSDSSSDSSSDSSSDDDK'],
 [6,'KDDSDSDDSSDDSSDDDSDK'],
 [5,'KDSSDDSSDDDSDDDSDDDSDK'],
 [4,'KDDKSDDSDDSDDDSDSDDDSDDK'],
 [5,'KK.KDDDSDDDDDDDDDDDK.KK'],
 [8,'KKDSDDDDDSDDDKKK'],
 [10,'KKKDDKDDDKKK'],
 [13,'KK.KK']
]

const mix=(color,other,k)=>'#'+color.slice(1).match(/../g).map((pair,i)=>{
 const n=parseInt(pair,16)
 return Math.round(n+(other[i]-n)*k).toString(16).padStart(2,'0')
}).join('')
export function colorRamp(t){
 if(!t.color)return t.dye===1?['#201429','#352642','#4f3b61','#6f5984']:
                              ['#4b435f','#706b88','#9a99b1','#c4bed6']
 const C=t.color
 switch(C){
 case frost[2]:return frost
 case '#f2c05b':return ['#a56036','#dd9645',C,'#f7dd82']
 case '#e5e4e0':return ['#8b7c72','#b2a799',C,'#fcfaf3']
 case '#724546':return ['#3f262f','#623b3d',C,'#9c6259']
 }
 const [r,g,b]=C.slice(1).match(/../g).map(s=>parseInt(s,16))
 return .3*r+.59*g+.11*b<51?
   [C,mix(C,[130,110,144],.31),mix(C,[157,146,193],.48),mix(C,[222,216,239],.6)]:
   [mix(C,[30,15,36],.64),mix(C,[62,31,39],.32),C,mix(C,[255,246,226],.46)]
}
export function hairstyle(t,dir,dx,dy,phase,moving){
 const side=dir==='right',back=dir==='back',bear=t.hair===4
 const [D,S,H,L]=colorRamp(t)
 const pal={K:'#110a17',A:'#251b2b',W:'#f3f4df',D,S,H,L}
 if(t.hair===10)return shortCurls(dir,pal,dx,dy,phase,moving)
 if(t.hair===5)return shortBob(dir,pal,dx,dy,phase,moving)
 if(bear)return stamp(side?bearSide:back?bearBack:bearFront,4,pal,dx,dy)
 // Motion of the tied tip trails the head by one walking contact.
 const lag=moving?[0,0,1,1,0,0,-1,-1][phase]:0
 const cut=side?ponySide:back?ponyBack:ponyFront
 const rows=lag?cut.map(([x,line],i)=>[x+(i<4||back&&i>18?lag:0),line]):cut
 return stamp(rows,2,pal,dx,dy)
}
