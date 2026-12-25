import {hairstyle} from './cuts.mjs?v=d857e2212c9eb512'
import {eggshell,snowflake,fitHair} from './headwear.mjs?v=d857e2212c9eb512'
import {wardrobe} from './wardrobe.mjs?v=d857e2212c9eb512'
import {angryEyes,expression} from './features.mjs?v=d857e2212c9eb512'
import {sideBangs,blankEyes,cuteEyes,mustache} from './features.mjs?v=d857e2212c9eb512'
import {sideParts} from './side.mjs?v=d857e2212c9eb512'
import {frontParts} from './front.mjs?v=d857e2212c9eb512'
import {fitBack} from './outfit.mjs?v=d857e2212c9eb512'
import {dragonscale} from './dragonscale.mjs?v=d857e2212c9eb512'
import {grandRobe} from './robe.mjs?v=d857e2212c9eb512'
import {glowingEyes} from './glowing.mjs?v=d857e2212c9eb512'
import {fullBeard} from './beard.mjs?v=d857e2212c9eb512'
import {batWings} from './vampire.mjs?v=d857e2212c9eb512'
import {twinFangs} from './fangs.mjs?v=d857e2212c9eb512'
import {highCollarCloak} from './cloak.mjs?v=d857e2212c9eb512'
import {flightWings} from './flugel.mjs?v=d857e2212c9eb512'
import {halo} from './halo.mjs?v=d857e2212c9eb512'
import {moonRabbit} from './lunari.mjs?v=d857e2212c9eb512'
import {crescent} from './crescent.mjs?v=d857e2212c9eb512'
import {dragonParts} from './drakari.mjs?v=d857e2212c9eb512'
import {flowerCrown} from './crown.mjs?v=d857e2212c9eb512'
import {fairyWings} from './floralis.mjs?v=d857e2212c9eb512'
import {wolfParts} from './wildkin.mjs?v=d857e2212c9eb512'
import {finEars} from './maridian.mjs?v=d857e2212c9eb512'
import {snowRobe} from './snowrobe.mjs?v=d857e2212c9eb512'
import {nivaraEars} from './nivara.mjs?v=d857e2212c9eb512'
import {elfEars} from './elf.mjs?v=d857e2212c9eb512'
import {smile} from './smile.mjs?v=d857e2212c9eb512'
import {shellBikini} from './shell.mjs?v=d857e2212c9eb512'
import {longCurls} from './curls.mjs?v=d857e2212c9eb512'
import {longHair} from './longhair.mjs?v=d857e2212c9eb512'
import {maleFrame,malePalette as A} from './male.mjs?v=d857e2212c9eb512'
import {buns,inks as B} from './head.mjs?v=d857e2212c9eb512'
export const W=32,H=42,ground=40
export const dirs=['front','left','back','right']
export const races=Array.from({length:13},(_,i)=>({code:'RACE-'+String(i+1).padStart(2,'0'),forms:i===10?[]:['GENDER-01','GENDER-02','GENDER-03'],inReview:i!==10}))
import {normalize,dyeHex,frost} from './model.mjs?v=d857e2212c9eb512'
export {parts,slots,look,describe as recipe} from './model.mjs?v=d857e2212c9eb512'
const skinTokens=['S','T','G','L','F','accent']
const colors=[
 {...A,L:'#e1a4ac',F:'#bb6d83',accent:'#954760'},
 {...B,accent:'#a44158'},
 {K:A.K,S:'#facccc',T:'#edaaaa',G:'#d68189',L:'#ffe2d9',F:'#f6929f',accent:'#c26571'},
 {K:A.K,S:'#7f4d3b',T:'#663c37',G:'#492a30',L:'#9f6349',F:'#b0574c',accent:'#4c2428'},
 {K:A.K,S:'#000000',T:'#08060e',G:'#21182e',L:'#181522',F:'#190f25',accent:'#382947'},
 {K:A.K,S:'#dd5b52',T:'#a63a46',G:'#6a1e36',L:'#ff8a6b',F:'#eb7762',accent:'#732236'}
]
export const palettes={
 skin:colors.map(p=>skinTokens.map(k=>p[k])),
 dye:[[A.J,A.U,A.H], [B.M,B.D,B.J,B.U,B.H], ...dyeHex.slice(2).map(dyeRamp)],
 iris:[[A.B,A.X],[B.B,B.X],['#29438b','#436fc9'],['#155629','#2f9a58'],
       ['#935019','#ebad34'],['#91263d','#e34a5a'],['#50297e','#a66edc'],['#2789ae','#80ddf0']]
}
const mapped=(src,table)=>src.map(v=>table[v]||v)
function recolor(from,to){
 return Object.fromEntries(from.map((key,i)=>[key,to[i]]))
}
// Keep ink lines intact. The requested hex occupies a real swatch even at
// pure white and black, where shadows or highlights need extra separation.
function dyeRamp(color){
 if(color===frost[2])return frost
 if(color==='#f2c05b')return ['#a56036','#dd9645',color,'#f7dd82']
 if(color==='#e5e4e0')return ['#918276','#b2a799','#d1cec8',color]
 const rgb=color.slice(1).match(/../g).map(s=>parseInt(s,16))
 const mix=(target,k)=>'#'+rgb.map((c,i)=>Math.round(c+(target[i]-c)*k).toString(16).padStart(2,'0')).join('')
 const light=k=>mix([255,247,255],k),dark=k=>mix([20,9,33],k)
 const value=rgb[0]*.3+rgb[1]*.59+rgb[2]*.11
 return value<53?[color,light(.16),light(.26),light(.4)]:
            value>183?[dark(.42),dark(.23),dark(.11),color]:
            [dark(.32),color,light(.14),light(.3)]
}
function tintHair(hair,buns,color){
 const ramp=dyeRamp(color)
 return hair.map(c=>{
   if(!buns){
     if(c===A.J)return ramp[0]===color?color:ramp[1]
     return c===A.H?ramp[3]:c===A.U?ramp[2]:c
   }
   const r=parseInt(c.slice(1,3),16)
   return r<32?c:ramp[r<50?0:r<68?1:r<76?2:3]
 })
}
function flip(src){
 const copy=Array(W*H);src.forEach((v,i)=>copy[i^31]=v)
 return copy
}
// The last seam can overlap the fringe by one pixel as the head dips.
function stack({body,face,eyes,mouth,hair,outfit,hat,tool}){
 return {body,face,eyes,mouth,hair,outfit,hat,tool}
}
// Resolve the base pose before applying the independent extensions.
function baseLayers(t,dir,phase,moving){
 // Start with the original drawing when tinting. Custom dye never depends
 // on the previously selected swatch and is applied after the idle atlas.
 if(!t.color&&t.dye>=2)t.color=dyeHex[t.dye]
 if(t.color)t.dye=t.hair===1?1:0
 const side=dir==='right'||dir==='left',front=dir==='front'
 phase=moving?phase&7:front||side?(phase%9+9)%9:phase&1
 if(side){
   const result=sideParts(t,colors[t.skin],palettes,phase,moving)
   if(t.color&&t.hair!==2)result.hair=tintHair(result.hair,t.hair,t.color)
   return stack(result)
 }
 const facing=dir
 const step=front&&!moving?0:phase
 const m=maleFrame(facing,step,moving)
 const top=Math.floor(m.hair.findIndex(Boolean)/32)
 const h=buns(facing,top)
 // Hairstyles never choose a jawline. Use the same face below every fringe.
 const face=mapped(m.face,recolor(palettes.skin[0],palettes.skin[t.skin]))
 const hair=t.hair===2?sideBangs(t,dir,0,top-6,palettes):
   mapped((t.hair?h:m).hair,t.hair===t.dye?{}:t.hair?{[B.M]:'#3e374d',[B.D]:'#574c68',[B.J]:A.J,[B.U]:A.U,[B.H]:A.H}:{[A.J]:B.D,[A.U]:B.J,[A.H]:B.H})
 // All front expressions align to the shared eye and mouth anchors.
 function feature(which,lip){
   const data=Array(W*H)
   if(facing==='back')return data
   if(!lip&&which===0)return blankEyes(false,colors[t.skin],palettes.iris[t.iris],0,top-6)
   if(which===2)return lip?mustache(false,colors[t.skin],0,top-6):
     cuteEyes(false,colors[t.skin],palettes.iris[t.iris],0,top-6)
   const replacements={...recolor(palettes.skin[which],palettes.skin[t.skin]),...recolor(palettes.iris[which],palettes.iris[t.iris])}
   ;(which?h:m).expression.forEach((v,k)=>{
     const y=Math.floor(k/W)-top
     if((y>15+(which?1:0))!==lip)return
     const dy=which?(lip?-1:-2):0
     const pos=k+dy*W
     if(face[pos])data[pos]=replacements[v]||v
   })
   return data
 }
 const eyes=feature(t.eyes,false),mouth=feature(t.mouth,true)
 let result
 if(front)result=frontParts(t,m,top,phase,moving,colors[t.skin],palettes,face,hair,eyes,mouth)
 else{
   const {body,outfit,tool}=fitBack(t,colors[t.skin],top,phase,moving,m)
   result={body,outfit,face,eyes,mouth,hair,hat:Array(W*H),tool}
 }
 if(t.color&&t.hair!==2)result.hair=tintHair(result.hair,t.hair,t.color)
 return stack(result)
}
export function layers(input,dir='front',phase=0,moving=false){
 const t=normalize(input)
 // Neutral is a distinct trait and shares the male fit and contacts.
 if(t.gender===2)t.gender=0
 const side=dir==='left'||dir==='right',view=side?'right':dir
 phase=moving?phase&7:view==='back'?phase&1:(phase%9+9)%9
 const workClothes=t.outfit===2||t.outfit===3
 // Fit the two shell cups and pleated skirt to Moon Silk's contact mask.
 const fittedOutfit=t.outfit===9?7:t.outfit
 const standalone=workClothes||[5,6,8,11].includes(t.outfit)
 let result=baseLayers({...t,hat:0,outfit:standalone?0:fittedOutfit,
   hair:t.hair>2?0:t.hair,eyes:t.eyes>2?0:t.eyes,mouth:t.mouth>2?0:t.mouth},view,phase,moving)
 // The leading cell of the shared head is the same landmark in every
 // pose. Read it once instead of duplicating the walk's displacement table.
 const origin=result.face.findIndex(Boolean)
 const dx=origin%32-13,dy=Math.floor(origin/32)-(side?10:8)
 if(t.hair===8)result.hair=fullBeard(view,dx,dy,t.color||dyeHex[t.dye])
 else if(t.hair===7)result.hair=Array(W*H)
 else if(t.hair>=3){
   const color=t.color||(t.dye>=2?dyeHex[t.dye]:null)
   if(t.hair===6||t.hair===9){
     const cut=t.hair===9?longCurls:longHair
     const {front,back}=cut({...t,color},view,dx,dy,phase,moving)
     // Split the curtain behind the body from the fringe and back view,
     // so a long cut covers clothing without modifying the outfit itself.
     const {body,face,eyes,mouth,outfit,hat,tool}=result
     result={hairBack:back,body,face,eyes,mouth,outfit,hair:front,hat,tool}
   }else result.hair=hairstyle({...t,color},view,dx,dy,phase,moving)
 }
 if(view!=='back'){
   if(t.eyes===4)result.eyes=glowingEyes(side,palettes.iris[t.iris],dx,dy)
   else if(t.eyes===3)result.eyes=angryEyes(side,colors[t.skin],palettes.iris[t.iris],dx,dy)
   if(t.mouth===7)result.mouth=twinFangs(result.mouth)
   else if(t.mouth===6)result.mouth=smile(side,colors[t.skin],dx,dy)
   else if(t.mouth>=3)result.mouth=expression(t.mouth,side,colors[t.skin],dx,dy)
 }
 if(workClothes)result.outfit=wardrobe(t,view,phase,moving,result)
 if(t.outfit===11)result.outfit=snowRobe(result,view,phase,moving)
 if(t.outfit===9)result.outfit=shellBikini(result.outfit,view)
 if(t.outfit===8)result.outfit=highCollarCloak(result,view,phase,moving)
 if(t.outfit===6)result.outfit=dragonscale(result,view,phase,moving)
 if(t.outfit===5){
   const {hair}=result
   result=grandRobe(result,view,dx,dy,phase,moving)
   if(t.hair===8&&view!=='back')hair.forEach((color,k)=>{
     if((k>>5)-dy>=(side?19:20))result.hair[k]=color
   })
 }
 if(t.hair===8){
   // The beard hangs over the neckline. Keep the hood at the temples.
   // Use the lip as the cutout at composition time. This leaves both
   // interchangeable masks intact for the individual component sheets.
   const {hair,outfit,mouth,hat,tool,...under}=result
   result={...under,outfit,hair,mouth,hat,tool}
 }
 if(t.hat===5)result.hat=flowerCrown(view,dx,dy,t.race)
 else if(t.hat===4)result.hat=halo(view,dx,dy,phase,moving,t.race)
 else if(t.hat===3)result.hat=crescent(view,dx,dy,t.race)
 else if(t.hat===2){
   // Pin the snowflake clear of the eyes and below the tips of the ears.
   const wolf=t.race===9
   const drop=wolf?(side?6:view==='back'?5:3):t.race===4?4:t.race===3?2:0
   const pin=drop?(side?(wolf?-6:-3):view==='back'?-2:2):0
   result.hat=snowflake(view,dx+pin,dy+drop)
 }
 else if(t.hat===1){
   result.hat=eggshell(view,dx,dy)
   result.hair=fitHair(t,view,phase,moving,result.hair,result.hat)
 }
 // The ear tips sit outside even the shell rim. Mirror them with the head.
 if(t.race===9){
   const {wolfEars,tail}=wolfParts(view,dx,dy,result.body,phase,moving)
   // The locks trailing behind the body should not hide the tail tip.
   if(view==='back')result={...result,tail,wolfEars}
   else if(result.hairBack){
     const {hairBack,...front}=result
     result={hairBack,tail,...front,wolfEars}
   }else result={tail,...result,wolfEars}
 }
 if(t.race===8)result.fins=finEars(view,dx,dy)
 if(t.race===11)result.ears=nivaraEars(view,dx,dy,colors[t.skin])
 if(t.race===1)result.ears=elfEars(view,dx,dy,colors[t.skin])
 if(t.race===3){
   const {tail,horns}=dragonParts(view,dx,dy,colors[t.skin],result.body,phase,moving)
   // Seen from behind, the tail emerges through the back of the outfit.
   result=view==='back'?{...result,tail,horns}:{tail,...result,horns}
 }
 if(t.race===4){
   const {rabbitEars,puff}=moonRabbit(dir,dx,dy,result.body,phase,moving)
   result=view==='back'?{...result,puff,rabbitEars}:{puff,...result,rabbitEars}
 }
 if(t.race===5||t.race===10){
   const wings=(t.race===10?fairyWings:flightWings)(view,result.body,phase,moving)
   // Hair tips pass behind the wings. Arms pass in front on the
   // way forward and the roots are visible over the back on the return.
   if(view==='back')result={...result,wings}
   else if(side&&result.hairBack){
     const {hairBack,...front}=result
     result={hairBack,wings,...front}
   }else result={wings,...result}
 }
 if(t.race===6){
   const wings=batWings(view,result.body,phase,moving)
   result=view==='back'?{...result,wings}:{wings,...result}
 }
 if(dir==='left')for(const key in result)result[key]=flip(result[key])
 return result
}
export function pixels(t,dir='front',phase=0,moving=false){
 const a=Array(W*H)
 for(const lay of Object.values(layers(t,dir,phase,moving)))lay.forEach((c,i)=>{if(c)a[i]=c})
 return a
}
export function paint(c,data,x=0,y=0,s=1){
 data.forEach((v,i)=>{if(v){c.fillStyle=v;c.fillRect(x+(i%32)*s,y+Math.floor(i/32)*s,s,s)}})
}
