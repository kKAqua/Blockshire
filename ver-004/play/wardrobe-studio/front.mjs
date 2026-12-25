import {fitFront} from './outfit.mjs?v=2e441c00af890784'
// Both forms and all haircuts use the same 32 x 42 grid.
// The body ink is the reference silhouette. No overlay displaces the wrists,
// jaw, hands or feet. The stationary pose ends on row 39.
import {humanBody} from './body.mjs?v=2e441c00af890784'
import {malePalette as A} from './male.mjs?v=2e441c00af890784'
import {poses} from './idle-data.mjs?v=2e441c00af890784'
import {relax} from './idle.mjs?v=2e441c00af890784'
const blank=()=>Array(32*42)
const at=(x,y)=>y*32+x
const ink=c=>c&&parseInt(c.slice(1,3),16)<29
function move(a,x,y){
 if(!x&&!y)return a
 const out=blank()
 a.forEach((c,k)=>out[k+x+32*y]=c)
 return out
}
const samples=new Map()
function sample(t,index,p,palettes){
 const key=[index,t.skin,t.dye].join('/')
 if(samples.has(key))return samples.get(key)
 const raw={face:blank(),expression:blank(),hair:blank(),hat:blank()}
 relax({...t,outfit:0,hair:1,face:0},index,raw,p,palettes)
 samples.set(key,raw)
 return raw
}
export function frontParts(t,m,top,phase,walk,p,palettes,face,hair,eyes,mouth){
 const index=walk?0:phase
 const {dx,dy}=poses[index]||poses[0]
 const raw=sample(t,index,p,palettes)
 const shift=walk?top-6:0
 const driftX=walk?0:dx,driftY=walk?0:dy
 const base=humanBody({gender:0},'front',top,walk?phase:0,walk,m,p,A)
 const {body,hands,lift}=base
 const y=top+19
 // The only gender-dependent pixels in front view are the interior torso.
 if(t.gender===1){
   for(let r=1;r<=8;r++){
     for(let x=11;x<=20;x++){
       const k=at(x,y+r)
       if(hands[k]||!body[k]||(t.skin===4?body[k]===A.K:ink(body[k]))||(r>=5&&(x===11||x===20)))continue
       const source=raw.body[at(x,25+r-(walk?lift:0))]
       if(source&&(t.skin===4?source!==A.K:!ink(source)))body[k]=source
     }
   }
 }
 // Keep the original twin buns and the longer left temple. Lift the ends
 // of the fringe over the two fixed eye anchors for all eyes.
 const fringe=move(raw.hair.slice(),0,shift)
 const x0=driftX,y0=driftY+shift
 // Close the isolated highlight left between the two strands.
 const middle=at(17+x0,17+y0)
 if(!fringe[middle])fringe[middle]=fringe[middle-1]||fringe[middle+1]
 for(let x=10;x<=21;x++){
   const stop=x===10||x===21?20:x===14?20:x===15?18:x===16?19:18
   for(let r=stop;r<=24;r++)delete fringe[at(x+x0,r+y0)]
 }
 hair=t.hair===1?fringe:move(hair,driftX,driftY)
 const portrait={face:move(face,driftX,driftY),eyes:move(eyes,driftX,driftY),
   mouth:move(mouth,driftX,driftY),hair,hat:blank(),tool:blank()}
 // Use a fixed shoulder cut, independent of the chosen hair or expression.
 const guard={...portrait,hair:fringe}
 const torso=fitFront(t,p,body,guard,hands,y,poses[index],lift,phase,walk)
 return {...torso,...portrait}
}
