import {sideBangs,blankEyes,cuteEyes,mustache} from './features.mjs?v=60ac9e0e38178c94'
import {fitSide} from './outfit.mjs?v=60ac9e0e38178c94'
// Human · three-quarter profile. Draw right once and mirror whole layers.
// Native coordinates use the same ankle line (40) as the approved front.
import {malePalette as A} from './male.mjs?v=60ac9e0e38178c94'
import {inks as B} from './head.mjs?v=60ac9e0e38178c94'
import {poses} from './idle-data.mjs?v=60ac9e0e38178c94'

const blank=()=>Array(32*42)
const at=(x,y)=>x+32*y
function put(dst,x,y,line,colors){
 for(let j=0;j<line.length;j++)if(line[j]!=='.')dst[at(x+j,y)]=colors[line[j]]
}
// The 8-pixel grid of the face study is registered at (+1,+3).
// The back of the skull, visible ear, cheek and chin stay with the face.
// The fringe and sideburns are on the hair sheet.
const head=[
 [12,'KKKKKK'],[10,'KKTTTTTTKK'],[9,'KTTTTTTTTTTK'],[8,'KTTTTTTTTTTTTK'],
 [8,'KTTTTTSSSSSSSK'],[8,'KTTTTSSSSSSSSK'],[8,'KTTTTSSSSSSSSK'],
 [7,'KSTTTTTSSSGGSSK'],[7,'KSSTTTTSSSTTSSK'],
 [7,'KSSTTTTSSSSSSSSK'],[8,'KTTTTSSSSSSSSSK'],
 [9,'KTTTSSSSSSSSSK'],[9,'KGTTSSSSSSSSSK'],
 [10,'KGGTSSSSSSSK'],[11,'KKGGGGGGKK']
]
// Keep the height and broken crest of the approved crew cut on a turn.
const crew=[
 [13,'KK..K.K'],[11,'KKHHKKHKHK'],[10,'KHHHHHHHHHHKK'],
 [9,'KHHHHHHHHHHHHHK'],[8,'KHHHHHHHHJJHHHHJK'],
 [8,'KHHJJHHHJJJHHJJHHK'],[7,'KJJJJHHHJJJJJJJJJK'],
 [7,'KJJJHHHJJJJJJJJJJK'],[8,'KJJJHHJ.......JJK'],
 [9,'KJJJJ'],[9,'KJJJJ'],[11,'JJ']
]
const knots=[
 [17,'KKK'],[8,'KKKK....KJUJK'],[7,'KJJHUK..KDDJJK'],
 [6,'KJJDJJKKKKKKKDDK'],[6,'KDDDKKJJJJUUJKKK'],
 [6,'KDDKKJJJJDJJJUUJK'],[8,'KKDJJJJJDDDJJJJK'],
 [7,'KDDJJJHHJJJJJJJJDK'],[7,'KDJJJHHHJJJJJJDJDK'],
 [7,'KDJJJJHHJJJJJJJDJDK'],[7,'KDJJJJJJJJJJDJJDDDK'],
 [6,'KDJJJJJJJJJJDDDDDDK'],[6,'KDDJJJJDJJJDJJJDDDK'],
 [6,'KDDDDDDDD...JD..DK'],[6,'KDDDDDJJD...DD..K'],
 [6,'KDDDDJJDD...DK'],[6,'KDDDDDJDD...K'],
 [7,'KDDDDJD'],[7,'KDDDDDD'],[8,'KDDKDD'],
 [9,'KKKDD'],[12,'KK']
]
function portrait(t,p,palettes,dx,dy){
 const face=blank()
 const eyes=t.eyes===0?blankEyes(true,p,palettes.iris[t.iris],dx,dy):
   t.eyes===2?cuteEyes(true,p,palettes.iris[t.iris],dx,dy):blank()
 const mouth=t.mouth===2?mustache(true,p,dx,dy):blank()
 const offset=dx+1, y=dy+3
 head.forEach(([x,s],i)=>put(face,x+offset,y+7+i,s,p))
 if(t.eyes===1){
   const [B0,X0]=palettes.iris[t.iris]
   const eye={...p,W:B.W,E:A.E,B:B0,X:X0}
   put(eyes,14+offset,14+y,'EWB..EB',eye)
   put(eyes,14+offset,15+y,'WWX..WX',eye)
   put(eyes,14+offset,16+y,'FFF..FF',eye)
 }
 if(t.mouth!==2)put(mouth,17+offset+t.mouth,19+y,t.mouth?'G':'GG',p)
 if(t.hair===2)return {face,eyes,mouth,hair:sideBangs(t,'right',dx,dy,palettes)}
 const hair=blank()
 const pal=t.hair?(t.dye?B:{...B,M:'#3e374d',D:'#574c68',J:A.J,U:A.U,H:A.H})
   :t.dye?{K:A.K,J:B.D,U:B.J,H:B.H}:A
 const start=dy+(t.hair?4:6)
 ;(t.hair?knots:crew).forEach(([x,line],r)=>put(hair,x+dx,start+r,line,pal))
 return {face,eyes,mouth,hair}
}

// Absolute foot placements for ankle contact, passing and the lifted foot.
// The darker leg is behind the near leg. Rows start at the bottom of the hip.
const stance=[
 [12,'KTTTTTTTTK'],[12,'KTTTKGTTK'],[11,'KTTTK.KGTK'],
 [11,'KTTTK.KTTK'],[11,'KTTK']
]
// Six observed positions. The second and sixth frames bridge the changes
// in arm occlusion, preserving the original eight-column walk contract.
const legs=[
 [[12,'KTTTTTTTTK'],[12,'KGGKTTTTK'],[12,'KGGKKTTTK'],[12,'KKK..KTTK'],[17,'KTTK']],
 [[12,'KTTTTTTTTK'],[12,'KGGKTTTTK'],[13,'KGKTTTTK'],[13,'KKKTTTK'],[15,'KTTK']],
 [[12,'KTTTTTTTTK'],[13,'KTTTTGGK'],[13,'KTTTKKGK'],[14,'KTTTKKK'],[15,'KTTK']],
 [[12,'KTTTTTTTTK'],[13,'KTTTKGGK'],[13,'KTTTKKK'],[14,'KTTTK'],[14,'KTTK']],
 [[12,'KTTTTTTTTK'],[12,'KTTTKGGGK'],[12,'KTTTKKGK'],[12,'KTTK.KGK'],[12,'KTTK']],
 [[12,'KTTTTTTTTK'],[12,'KTTTKGGTK'],[11,'KTTTKKGGTK'],[11,'KTTK..KGGK'],[11,'KTTK...KKK']],
 [[12,'KTTTTTTTTK'],[11,'KTTTTKGGGGK'],[10,'KTTTTKKKGGGK'],[10,'KTTK....KGGK'],[10,'KTTK....KKKK']],
 [[12,'KTTTTTTTTK'],[11,'KTTTKKGGGGK'],[10,'KTTTK..KGGGK'],[9,'KTTTK....KGGGK'],[9,'KTTK......KKKK']]
]
// Each wrist is tracked relative to the neck, from contact to flight.
export const steps=[
 // torso bob, near wrist (x, row), far wrist (x, row), follow-through
 [0,10,7,19,5,0],[0,10,6,21,5,1],[-1,9,5,22,5,0],[-2,8,4,23,4,1],
 [0,10,6,21,5,-1],[0,12,6,19,5,1],[-1,14,5,17,5,0],[-2,15,4,16,5,1]
]
const blend=(a,b)=>'#'+[1,3,5].map(i=>Math.round((parseInt(a.slice(i,i+2),16)+parseInt(b.slice(i,i+2),16))/2).toString(16).padStart(2,'0')).join('')

// Approved B contour. Each row starts at x=13 and ends in a single ink pixel.
const ribs=['SSSSSSSSK','SSSLLSSSK','SSLLSSSCSK','SSSSNSCTSK','CSSSSSTDTK','SCCSSTDCK','SCTDDCSSK']
function profile(base,top,pose,walk,lag,P){
 const start=walk?top+1+lag:pose.edge-2
 for(let r=0;r<ribs.length;r++){
   const y=start+r
   if(y<top+2)continue
   put(base,13,y,y===top+2&&r>1?'SSLLSSSCK':ribs[r],P)
 }
}
function figure(t,p,phase,walk){
 const pose=poses[walk?0:phase]
 const step=walk?steps[phase]:[Math.min(1,pose.dy),10,5,21,4,pose.edge-28]
 const [rise,near,nrow,far,frow,lag]=step
 const top=25+rise
 const base=blank(),palm=blank()
 const P={...p,N:p.accent,C:blend(p.S,p.T),D:blend(p.T,p.G)}
 const skin=(x,y,line)=>put(base,x,y,line,P)
 const foot=walk?legs[phase]:stance
 const footY=35+(walk?rise:0)
 // A complete distant hand is painted first and occluded by the ribcage.
 const handY=top+frow
 for(let i=2;i<frow;i++){
   const x=far<=21?19:Math.round(19+(far-19)*(i-2)/(frow-2))
   skin(x-1,top+i,'KTTK')
 }
 ;['.KKK.','KTTTK','KTTTK','KTTTK','.KKK.'].forEach((s,i)=>skin(far-2,handY+i,s))

 skin(12,top,'KTTTTTTK')
 skin(11,top+1,'KTSSSSSSSK')
 skin(10,top+2,'KTSSSSSSSSSK')
 for(let r=top+3;r<footY;r++){
   skin(12,r,r<top+8?'KSSSSSSSSK':r===top+8?'KTSSSSSSTK':'KTTSSSSTTK')
 }
 foot.forEach(([x,s],r)=>skin(x,footY+r,s))
 if(t.gender===1)profile(base,top,pose,walk,lag,P)
 // Near arm and wrist last. In the resting pose this matches the 32-column
 // reference exactly, including its three-pixel palm and one-pixel far hand.
 if(!walk&&top===25)skin(12,top+9,'KK')
 for(let r=2;r<nrow;r++){
   const cx=Math.round(11+(near-10)*(r-2)/Math.max(1,nrow-2))
   const start=cx-1
   // Keep the elbow attached as the arm swings in front of the ribs.
   if(walk&&r===3&&start>10){
     skin(10,top+r,'K'+'T'.repeat(start-10))
   }
   skin(start,top+r,r===2?'KTS':'KSK')
 }
 ;['.KKK.','KSSSK','KTSSK','KTSSK','.KKK.'].forEach((s,i)=>put(palm,near-2,top+nrow+i,s,p))
 palm.forEach((v,i)=>{base[i]=v})
 return {...fitSide(t,p,base,pose,step,phase,walk),dx:walk?0:pose.dx,dy:walk?rise:pose.dy}
}
export function sideParts(t,p,palettes,phase,walk){
 const {body,outfit,dx,dy}=figure(t,p,phase,walk)
 return {body,outfit,...portrait(t,p,palettes,dx,dy),hat:blank(),tool:blank()}
}
