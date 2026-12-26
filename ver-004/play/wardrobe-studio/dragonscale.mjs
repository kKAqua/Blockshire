// OUTFIT-06 · Dragonscale Armor. A single wearable with no race pixels.
// The bronze, crimson and wine tones match Kael's original Drake Guard.
import {frontHands} from './body.mjs?v=3dbdbf28b02f0a67'
import {steps} from './side.mjs?v=3dbdbf28b02f0a67'
import {palm,fringe} from './wardrobe.mjs?v=3dbdbf28b02f0a67'
import {malePalette} from './male.mjs?v=3dbdbf28b02f0a67'

const colors={
 K:malePalette.K,D:'#241325',N:'#472239',O:'#883148',V:'#682137',
 R:'#c04348',M:'#b44746',I:'#9c3132',H:'#eb723c',G:'#c8813e',
 Y:'#ffda80',B:'#332038',C:'#6e3745',L:'#ffa865'
}
// Eight central columns from the high collar to the split below the belt.
// Stagger the scale highlights against the shadow of the row above.
const front=[
 'IVNNNNVI','RHHGGHHR','DNOYYOND','NRNGGNRN','DORMMROD',
 'NMVNNVMN','DONRRNOD','NNOOOONN','DDGYYGDD','NVNGGNVN'
]
const back=[
 'NIIIIIIN','OMRGGRMO','NRGYYGRN','OVNGGNVO',
 'NRVOOVRN','VONMMNOV','NOORROON','NVNOONVN','DDNNNNDD','OVNNNNVO'
]
const side=[
 'NNIVNNIN','NOMRHHHR','NOVNNGGG','DNODNYGY','NOVMONGM',
 'DNVMNMRN','NOMVONMO','NVONOOON','DDDDGGYY','VNNNNGGN'
]
// Stepped lacquered pauldrons with a bright bevel above a darker rim.
const plate=['..KKK.','.KLHOK','KHRMRK','KMROVK','.KVNK.']
const far=['KKK.','KROK','KMVK','KONK','.KK.']
const profile=['..KKK..','.KHHMK.','KHRMROK','KMROOVK','.KOVNK.','..KKK..']

export function dragonscale({body,face},view,phase,moving){
 const outfit=Array(32*42),rear=view==='back',turned=view==='right'
 const neck=(body.findIndex(Boolean)>>5)+(rear?1:0)
 const extra=Number(rear&&!moving&&phase===1)
 const waist=turned&&!moving?35:neck+10+extra
 const rows=turned?side:rear?back:front
 const [,near,nrow,farX,frow]=moving?steps[phase]:[0,10,5,21,4]
 const hands=moving?frontHands[phase].map(([x,r])=>[rear?31-x:x,r-1]):[[9,5],[22,5]]
 function glove(x,r){
   if(!turned)return hands.some(([cx,start])=>palm(x,r,cx,start,extra))
   if(palm(x,r,near,nrow,0))return true
   if(r<frow||r>frow+4)return false
   // The far wrist can be completely behind the breastplate.
   const edge=body[(neck+r)*32+21]===colors.K?21:22
   return x>edge&&palm(x,r,farX,frow,0)
 }
 const keep=(x,r,k)=>face[k]||glove(x,r)||(!rear&&fringe(turned,moving?0:phase,x,r))
 body.forEach((v,k)=>{
   const y=k>>5,x=k%32,r=y-neck
   if(r<0||keep(x,r,k))return
   if(v===colors.K){outfit[k]=colors.K;return}
   const leg=y-waist
   let color
   if(leg>=0){
     // Waist plates, dark leggings and short boots all keep the rig's
     // exact foot contacts, even in the lifted and crossing frames.
     if(leg===0)color=x<14||x>=18?'I':'N'
     else if(leg===1)color='B'
     else if(leg===2)color=x%3===0?'G':'C'
     else color=leg===3?'C':'D'
   }else{
     const row=r-extra*(r>8)
     const col=x-(turned?13:12)
     color=rows[row]?.[col]??(row<4?'V':row===4?'H':row===8?'D':'N')
     if(turned&&r>=2&&r<nrow){
       const arm=11+Math.round((near-10)*(r-2)/(nrow-2))
       if(Math.abs(x-arm)<2)color=r===nrow-1?'G':'O'
     }
   }
   outfit[k]=colors[color]
 })
 function shoulder(x0,y0,lines,step=1){
   lines.forEach((s,j)=>{
     const r=y0+j
     for(let i=0;i<s.length;i++){
       const x=x0+i*step,k=(neck+r)*32+x
       if(s[i]!=='.'&&!keep(x,r,k))outfit[k]=colors[s[i]]
     }
   })
 }
 if(turned){
   shoulder(20,1,far)
   shoulder(8+Math.round((near-10)/4),0,profile)
 }else{
   shoulder(7,0,plate)
   shoulder(24,0,plate,-1)
 }
 return outfit
}
