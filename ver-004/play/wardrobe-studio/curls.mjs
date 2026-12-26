// HAIR-10 · Long Curls. Keep the swept fringe and two loose ringlets
// separate from the waves behind the shoulders, all on one dye ramp.
import {stamp} from './features.mjs?v=2a29bcac484d7862'
import {colorRamp} from './cuts.mjs?v=2a29bcac484d7862'

const part=[
 [11,'KKKKK.KKKK'],
 [9,'KKHHHHHKHHHHKK'],
 [8,'KHHHHHHHSHHHHHHK'],
 [7,'KHHHHHLLHHSHHLLHHK'],
 [6,'KHHSHLLHHHSHHHLLHHHK'],
 [6,'KHSHLLHHHHSHSHHHLLHK'],
 [5,'KHSHHHHHHHSHHSHHHHHHK'],
 [5,'KHHHHHHHHSHHSSHHHSHHK'],
 [4,'KHHLLHHHSHHHS.SHHHSHHK'],
 [4,'KHLLHHHSHHSS...SHHHSHHK'],
 [4,'KHHHHHSHSS......SSHHHHK'],
 [5,'KHHHSSD..........DSHHK'],
 [5,'KHHSD.............DSHK']
]
// The foremost tips stop just above the backs of the hands.
const tendrils=[
 [5,'KSHSD............DHSK'],
 [6,'KSHD............DHSHK'],
 [6,'KSHD............HHSDK'],
 [5,'KDSHH............HLSK'],
 [5,'KDHLLS..........KHHSK'],
 [4,'KSHHHS...........DSHHSK'],
 [4,'KSHHS.............DHLHSK'],
 [5,'KSHSD............KHHHSK'],
 [5,'KDSHH...........KSHSDK'],
 [6,'KSHHS.........KSHSDK'],
 [6,'KSHLK.........KHSK'],
 [7,'KHSK.........KHK'],
 [8,'KK............K']
]
const waves=[
 [6,'KSSDDDDDDDDDDDDDDSSK'],
 [6,'KSSDDDDDDDDDDDDDDSSK'],
 [6,'KSSDDDDDDDDDDDDDDSSK'],
 [5,'KSSDDDDDDDDDDDDDDDDSSK'],
 [5,'KSSDDDDDDDDDDDDDDDDSSK'],
 [5,'KSSDDDDDDDDDDDDDDDDSSK'],
 [4,'KSSDDDDDDDDDDDDDDDDDDSSK'],
 [4,'KHSDDDDDDDDDDDDDDDDDDSSK'],
 [4,'KHHSSDDDDDDDDDDDDDDDSHSK'],
 [5,'KHHSSDDDDDDDDDDDDDSHHK'],
 [5,'KSSSSDDDDDDDDDDDDDSLHK'],
 [4,'KSHHSDDDDDDDDDDDDDDSHHHK'],
 [3,'KSHLHSDDDDDDDDDDDDDDSHHHSK'],
 [3,'KHHHSKDDDDDDDDDDDDDDKSHHSK'],
 [4,'KHSKKDDDDDDDDDDDDDDKKHSK'],
 [5,'KK................KK']
]

const face=[...part,...tendrils]
const profile=[
 [12,'KKKKK.KKKK'],
 [10,'KKHHHHHKHHHHKK'],
 [8,'KKSHHHHHSHHHHHHK'],
 [7,'KSHHHHSHHHHLLHHHK'],
 [6,'KSHHHSHHHHLLHHSHHK'],
 [6,'KHHSHHHHLLHHHHSLLHK'],
 [5,'KHSHHHHLLHHHHHSHLLHK'],
 [5,'KHHHLLHHHHHHHSHHHHHK'],
 [4,'KHHLLHHHHHHHSSHHHSHHK'],
 [4,'KHHHHHHSHHHSSHHHHSHHHK'],
 [5,'KSHHHHSHHSSHHHSSHHHHK'],
 [5,'KSHHHSHHHSHSS...SSHHHK'],
 [6,'KHSSHHHS.........DSSK'],
 [6,'KSSHHLS...........DK'],
 [5,'KSSHHLHS'],
 [5,'KSHHHHHHS'],
 [4,'KSHHHSHHHS'],
 [4,'KHHHSSHLLSK'],
 [4,'KHLHSSHHSK'],
 [4,'KHHSHHHSDK'],
 [5,'KSHSHHDK'],
 [5,'KSSHHSK'],
 [6,'KSHHHSK'],
 [7,'KSHLHSK'],
 [8,'KSHHHK'],
 [9,'KKHSK'],
 [10,'KKK']
]
const cascade=[
 [5,'KSHHSSDDDDK'],
 [5,'KHHHSSDDDDK'],
 [4,'KHLHHSSDDDDK'],
 [4,'KSHHHSSDDDDK'],
 [4,'KSHHSDDSDDDK'],
 [3,'KSHSSDDSSDDDK'],
 [3,'KHSSDDSSHSSDK'],
 [3,'KHHSSDSSHHSK'],
 [4,'KSHHSSDSHHSK'],
 [5,'KSHHSSDSSHSDDK'],
 [4,'KSHHHSDDSSHSDK'],
 [3,'KSHLHSDKDSSHHK'],
 [3,'KHHHHSKKDSSSK'],
 [4,'KSHHHSDKKDSK'],
 [5,'KSHLSK.KKK'],
 [4,'KKHHK'],
 [5,'KKK']
]
const rear=[
 [11,'KKKK.KKKKK'],
 [9,'KKHHHHKHHHHHKK'],
 [8,'KHHHHHHSHHHHHHHK'],
 [7,'KHHLLHHHHHHHHHHHHK'],
 [6,'KHHLLHHHHHHLLHHHHHK'],
 [6,'KHLHHHHHHSHHLLHHHHK'],
 [5,'KHHHHHSHHHHHHHHLLHHHK'],
 [5,'KHHHHSHHHHHSHHHHHHHHK'],
 [4,'KSHHHSHHHLLHSHHHHHSHHHK'],
 [4,'KSHHHHSHHLLHHSHHHHSHHHK'],
 [4,'KSHHHHHSLLHHHSHHLLHSHHK'],
 [5,'KSHLLHSHHHHHHSHLLHHSK'],
 [5,'KSHHHHSSHHHHSHHHHHSSK'],
 [5,'KSHHHSHHHHHSHHHHHSSHK'],
 [6,'KSHSSHHHHSHHHHSSHHSK'],
 [5,'KSHSSHLLHSHHHHSHHHSSK'],
 [5,'KHHSHHLLHHSHHHSHLLHSK'],
 [4,'KSHHHHSLLHHSHHHSHHLLHSK'],
 [4,'KHLLHHSHHHHHSHHHSHHHHSK'],
 [3,'KSHLLHSSHHHHSHHLLSSHHSSK'],
 [3,'KSHHHSSSHHHSKHLLHSHSSHK'],
 [3,'KSHHSSDHHHSHHHHHSKSHHHK'],
 [4,'KSHSSKDHHSKHHHSSDSHHHSK'],
 [5,'KSHSHHHSSHLLHHDDSHLHSK'],
 [5,'KSHSHLHSHHHLLHSDKSHHHSK'],
 [4,'KHHSSHSKDSHHHHSDK.KSHHSK'],
 [3,'KSHHSKK.KDSHHHSSK...KSHHK'],
 [3,'KHHSK...KK.KSHHHK....KHHSK'],
 [4,'KHSK.......KSHHSK....KHHK'],
 [5,'KK.......KSHHSK.....KKK'],
 [13,'KKKKK']
]
export function longCurls(t,view,dx,dy,phase,moving){
 const [D,S,H,L]=colorRamp(t)
 const palette={K:'#110a17',D,S,H,L}
 const side=view==='right',rearView=view==='back'
 // Keep the upper locks pinned. The lower waves trail one cell behind
 // a profile step and drift across the back on alternate footfalls.
 const drift=moving?(side?[0,-1,-1,0][phase&3]:[0,0,1,1,0,0,-1,-1][phase&7]):0
 function draw(rows,y,lag=0){
   const posed=lag?rows.map(([x,line],i)=>[x+(y+i>=27?lag:0),line]):rows
   return stamp(posed,y,palette,dx,dy)
 }
 return {
   front:draw(side?profile:rearView?rear:face,4,rearView?drift:0),
   back:rearView?Array(32*42):draw(side?cascade:waves,17,drift)
 }
}
