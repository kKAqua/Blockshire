// Source atlas (12,38) and player rig (16,40) have the same foot contact.
// Hands, feet and head are shared between sets. The apron is a single overlay.
import {poses} from './idle-data.mjs?v=6239e1a3301116bd'
const size=32*42
const at=(x,y)=>(y+2)*32+x+4
const unpack=rows=>rows.flatMap(([x,y,s])=>s.match(/.{6}/g).map((v,i)=>[x+i,y,'#'+v,parseInt(v.slice(0,2),16)]))
const frames=poses.map(o=>({...o,...Object.fromEntries(['face','hair','expression','hat','body'].map(k=>[k,unpack(o[k])]))}))
const pinBack=[[9,2,0],[7,5,1],[8,5,2],[15,5,2],[6,6,2],[16,6,2],[17,7,2],[18,8,2]]
export const resting=(t,dir,moving)=>(dir==='front'||dir==='left'||dir==='right')&&!moving
export const walkFrameMs=dir=>dir==='left'||dir==='right'?75:62000/(8*78.38)
const paint=(layer,x,y,s,p)=>{
 for(let i=0;i<s.length;i++)if(s[i]!=='.')layer[at(x+i,y)]=p[s[i]]
}
const move=(a,x,y)=>{
 const b=Array(size)
 a.forEach((v,i)=>{const j=i+x+y*32;if(j>=0&&j<size)b[j]=v})
 return b
}
const plum={
 K:'#140812',S:'#d9929f',T:'#c47889',G:'#9f5667',L:'#e3a2b0',F:'#bf6b80',A:'#ae5d6c',H:'#c896a5',P:'#b97c8e'
}
function lowerBody(o,p,base,hands){
 const {dx,dy,edge}=o
 const first=24+dy
 const put=(x,y,s)=>paint(base,x,y,s,p)
 // A short stance that ends on the original two shoe rows.
 put(7,32,'KTSSSSSSTK')
 put(7,33,'KTTSSSSTTK')
 put(7,34,'KSTTKKTTTK')
 put(7,35,'KTTK..KTTK')
 put(7,36,'KTTK..KTTK')
 put(7,37,'KTTK..KTTK')
 for(let y=first;y<=31;y++){
   const d=y<29?dx:0
   const line=y===first?'KTSSTTSSTK':y<edge?'KSSSSSTSSK':y===edge?'KSFSTATSFK':y===edge+1?'KTSSTTSSTK':y===edge+2?'KTGGTTGGTK':'KTSSSSSSTK'
   put(7+d,y,line)
 }
 // The shoulder follows the tilt of the collar. Both hands hang freely
 // below the waist, their fingers sharing the same palette and silhouette.
 const r=29+(dy>0?1:0)
 for(let y=first+1;y<=30;y++){
   const k=Math.min(2,y-first-1)
   const x=6+(k<2?dx:0)-k,y2=17+(k<2?dx:0)+k
   put(x,y,k===0?'KT':k===1?'KTS':'KTSG')
   put(y2-(k===0?1:k===1?2:3),y,k===0?'TK':k===1?'STK':'GSTK')
   // Match the player's two-row wrist inset without moving the palms.
   // A tilted shoulder can already sit farther in on the upper row.
   if(y>=r-2 && y<r){
     for(const edgeX of [x,y2]){
       if(edgeX!==4 && edgeX!==19)continue
       const edge=at(edgeX,y),inner=at(edgeX===4?5:18,y)
       base[inner]=base[edge]
       delete base[edge]
     }
   }
 }
 for(let y=first+2;y<=28;y++){
   if(!base[at(7,y)])put(7,y,'G')
   if(!base[at(16,y)])put(16,y,'G')
 }
 for(let side=0;side<2;side++){
   const x=side?16:3
   const rows=side?['.KKK.','KSSHK','KTSHK','KPPPK','.KKK.']:['.KKK.','KHSSK','KHSTK','KPPPK','.KKK.']
   rows.forEach((run,i)=>paint(hands,x,r+i,run,p))
 }
}
export function relax(t,index,stack,p,palettes){
 const o=frames[index]||frames[0]
 const {dx,dy}=o,skin=t.skin===1?plum:{...p,A:p.G,H:p.S,P:p.T}
 const tint=(color,r)=>t.skin===1||r<65?color:r<174?p.G:r<202?p.T:p.S
 const base=Array(size),hands=Array(size)
 lowerBody(o,skin,base,hands)
 for(const [x,y,c,r] of o.body){
   const i=at(x,y)
   base[i]=tint(c,r)
 }
 hands.forEach((v,i)=>{base[i]=v})
 stack.body=base
 for(const k of ['face','expression','hair','hat'])stack[k]=move(stack[k],dx,dy)
 if(!t.hair)return stack
 // Covered pixels from the fitted face remain available for expression swaps.
 const hair=Array(size),hat=Array(size)
 const shades=t.dye?['#110916','#251a2e','#372944','#564862']:['#110916','#574c68',...palettes.dye[0]]
 for(const [x,y,n] of pinBack)hair[at(x+dx,y+dy)]=shades[n]
 for(const [x,y,c,r] of o.hair)hair[at(x,y)]=t.dye?c:shades[r<32?0:r<50?2:r<76?3:4]
 if(t.hat)for(const [x,y,c] of o.hat)hat[at(x,y)]=c
 stack.hair=hair;stack.hat=hat
 for(const [x,y,c,r] of o.face)stack.face[at(x,y)]=tint(c,r)
 if(t.face){
   const e=Array(size)
   for(const [x,y,c,r] of o.expression){
     const eye=(x-dx===9||x-dx===15)&&(y-dy===18||y-dy===19)
     e[at(x,y)]=eye&&!t.iris?palettes.iris[0][+(y-dy===18)]:y-dy===20&&t.skin!==1?p.F:y-dy===22?tint(c,r):c
   }
   stack.expression=e
 }
 return stack
}
