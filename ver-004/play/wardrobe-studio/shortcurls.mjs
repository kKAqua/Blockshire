// HAIR-11 · Short Curls. A loose part across the forehead, a short
// roll at each cheek and a scalloped nape. All locks use one dye ramp.
import {stamp} from './features.mjs?v=17198e80dbb45e37'

const crown=[
 [12,'KKKKK..KKK'],
 [10,'KKHLLLHKKHHHKK'],
 [7,'KKKHHHLLHHSLLHHHK'],
 [6,'KHHLLHSHHHSHHHLLHK'],
 [5,'KHHLLHSSHHSLLSHHHHHKK'],
 [5,'KHHSLLHHHSSHHHSHHSHHLK'],
 [6,'KHHHHHSSHHLHHSSDHHHHK'],
 [5,'KHSSSHHLLLHHSHHSHHLLHK']
]
const front=[...crown,
 [4,'KHLLHHHHHHHSSHHHSHSHHHHK'],
 [4,'KLHHSHHSHHLHHSSHHHHLLHHK'],
 [4,'KHHSHHHSSLLHHHSSSHHHLSHK'],
 [5,'KSHHHSD.SHHHSD..SSHHHK'],
 [5,'KHSHS.....SS.....SHSHK'],
 [4,'KHHHSD............DSHHHK'],
 [4,'KLHSSD............DSSHLK'],
 [4,'KHLHHD............DHHLHK'],
 [5,'KHHSDS..........SDSHHK'],
 [5,'KSSHHH..........HHHSSK'],
 [5,'KHLHHD..........DHLHHK'],
 [6,'KSHSK..........KSHSK'],
 [7,'KHSDK........KDSHK'],
 [8,'KKK..........KKK']
]
const right=[
 [13,'KKKKK'],
 [9,'KKKKHHLLHKKKK'],
 [8,'KHHLLHHHHSSHLLHK'],
 [7,'KHHHLLHHSLLHHLLHK'],
 [6,'KHLHHHSSSHHHHHSHHKK'],
 [6,'KHHSSHLHHHSSHHHSHLHK'],
 [5,'KSSSHHLLHHSDSLLHSHHHK'],
 [4,'KHLLHHHSSHHLLHHHHSSHHHK'],
 [4,'KLHHHSHSHLLLHSHHSLLHSLK'],
 [4,'KHHSSHHHHHSHHSHHHHSHHHK'],
 [5,'KSSHHLLHHSHHHHSSSHHHK'],
 [4,'KHHSHHLHHSHS....SSHHSHK'],
 [4,'KLHHHSHHSSS.......DSHHK'],
 [4,'KHHSHSSHSHS.......KSSK'],
 [5,'KSSHHHHHHS........K'],
 [5,'KSHLSHLHSD'],
 [4,'KSHHHSSDHHK'],
 [4,'KHHSSHHHSHK'],
 [5,'KSHHSLHHSD'],
 [6,'KSSHSHSDK'],
 [7,'KKSDKKK'],
 [9,'KK']
]
const back=[...crown,
 [4,'KHHLLHHHHSHHSHLLSHHLLHHK'],
 [4,'KHLHHSHHSLLHHHHSHHSHHLHK'],
 [4,'KHHHSHHHHLLHSHHLLHSHHHHK'],
 [5,'KSSHHLLHHHHSSHHHHHSSHK'],
 [5,'KHHSHHHHSSSHHLLLLSHSSK'],
 [4,'KHHHHSSSHHLHHHHHSHHLLHHK'],
 [4,'KLHSSHHHHHLSSSSHHHHHSHHK'],
 [4,'KHHSHHLHHSSHHLHHSSHSHHSK'],
 [5,'KSSHHHSHSHHHSHHSSSSHHK'],
 [5,'KSHHSSSSHHSSSHHSHHSSDK'],
 [5,'KHHSSDSHSSHHHSDSHSHHSK'],
 [6,'KSHHSDKHSHSHSSDSHHSK'],
 [7,'KDDKKKDHHHHSHKKDSK'],
 [8,'KK...KDSHHDK..KK'],
 [14,'KKKKK']
]
export function shortCurls(dir,pal,dx,dy,phase,moving){
 const cut=dir==='right'?right:dir==='back'?back:front
 const lag=moving?[0,0,1,1,0,0,-1,-1][phase]:0
 const rows=lag?cut.map(([x,line],j)=>[x+(j>=18?lag:0),line]):cut
 return stamp(rows,4,pal,dx,dy)
}
