// The same atlas used in Blue Lantern. The actor's foot contact is (12,38).
// The regular player cells use (16,40), leaving two clear rows above the pins.
import * as samples from './attendant-data.mjs'
const split=rows=>rows.flatMap(([x,y,s])=>s.match(/.{6}/g).map((hex,i)=>[x+i,y,'#'+hex,parseInt(hex.slice(0,2),16)]))
const native=Object.fromEntries(Object.entries(samples).map(([k,rows])=>[k,split(rows)]))
const pinsUnderHair=[[9,2,0],[7,5,1],[8,5,2],[15,5,2],[6,6,2],[16,6,2],[17,7,2],[18,8,2]]
const key=(top,x,y)=>32*(top-4+y)+x+4
function skinColor(t,p,c,r){
 if(t.skin===1||r<64)return c
 return r<174?p.G:r<202?p.T:p.S
}
export function frontHead(t,top,stack,p,palettes){
 if(!t.hair)return
 const {face}=stack, hair=Array(1344),hat=Array(1344)
 const shades=t.dye?['#110916','#251a2e','#372944','#564862']:['#110916','#574c68',...palettes.dye[0]]
 for(const [x,y,n] of pinsUnderHair)hair[key(top,x,y)]=shades[n]
 for(const [x,y,c,r] of native.hair)hair[key(top,x,y)]=t.dye?c:shades[r<32?0:r<50?2:r<76?3:4]
 if(t.hat)for(const [x,y,c] of native.hat)hat[key(top,x,y)]=c
 stack.hair=hair;stack.hat=hat
 // Keep the hidden part of the face under the fringe for interchangeable eyes.
 for(const [x,y,c,r] of native.face)face[key(top,x,y)]=skinColor(t,p,c,r)
 for(const [x,y] of [[18,21],[17,22],[18,22]])delete face[key(top,x,y)]
 if(!t.face)return
 const expression=Array(1344)
 for(const [x,y,c,r] of native.eyes){
   const iris=(x===9||x===15)&&(y===18||y===19)
   expression[key(top,x,y)]=iris&&!t.iris?palettes.iris[0][+(y===18)]:y===20&&t.skin!==1?p.F:y===22?skinColor(t,p,c,r):c
 }
 stack.expression=expression
}
// Sample the visible neckline in the original pose. Empty hands and the
// material underneath the costume still come from the player's moving rig.
export function frontTorso(t,top,body,outfit,hands,lift,rise,p){
 const at=(x,y)=>key(top,x,y)
 for(const [x,y,c,r] of native.skin){
   const j=at(x,y+(y>24?lift:0))
   if(!hands[j])body[j]=skinColor(t,p,c,r)
 }
 if(lift===1)for(const [x,y,c,r] of native.skin)if(y===25)body[at(x,y)]=skinColor(t,p,c,r)
 if(t.outfit!==2)return
 for(let x=8;x<=15;x++)delete outfit[at(x,23)]
 for(let y=24;y<=35+rise;y++)for(let x=5;x<=18;x++){
   const i=at(x,y)
   if(hands[i])continue
   if(y<28+lift&&x>=9&&x<=14)delete outfit[i]
 }
 for(const [x,y,c] of native.apron){
   const j=at(x,y+(y>=31?rise:y>24&&y<=29?lift:0))
   if(!hands[j])outfit[j]=c
 }
}
export function fullAttendant(t,dir,moving){
 return !moving&&dir==='front'&&t?.gender===1&&t.skin===1&&t.hair===1&&t.dye===1&&t.face===1&&t.iris===1&&t.outfit===2&&t.hat===1&&t.tool===1
}
export function poseAt(timing,clock){
 return timing.frames[Math.floor(clock*timing.fps)%timing.frames.length]
}
export function drawAttendant(c,{host,timing},clock,x,foot,scale){
 const {w,h,anchor,cols}=timing
 const frame=poseAt(timing,clock)
 c.imageSmoothingEnabled=false
 c.drawImage(host,(frame%cols)*w,Math.floor(frame/cols)*h,w,h,
   Math.round(x-anchor[0]*scale),Math.round(foot-anchor[1]*scale),w*scale,h*scale)
}
