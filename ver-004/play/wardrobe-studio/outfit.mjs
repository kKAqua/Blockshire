// OUTFIT-01 / Maid Dress. The whole outfit occupies one detachable layer.
// Skin shading belongs to the body. Never bake it into fabric or an icon.
import {humanBody} from './body.mjs?v=17198e80dbb45e37'
import {moonSilk} from './moonsilk.mjs?v=17198e80dbb45e37'
import {fairyDress} from './fairy.mjs?v=17198e80dbb45e37'
import {leafDress} from './leaf.mjs?v=17198e80dbb45e37'
import {malePalette as A} from './male.mjs?v=17198e80dbb45e37'
const dressFinishes={4:fairyDress,10:leafDress}
export const palette={
 K:A.K, d:'#201426', b:'#342133', q:'#4e3444', t:'#705263',
 P:'#fff0d8', W:'#eae9da', w:'#c5d1cf', i:'#9ba9b0', v:'#786f81',
 a:'#46212a', r:'#783c31', R:'#aa6640', g:'#e4a457', G:'#ffdc86'
}
const at=(x,y)=>y*32+x

const stamps=['.xxx.','xxxxx','xxxxx','xxxxx','.xxx.']
function palmMask(dst,x,y){
 stamps.forEach((s,j)=>[...s].forEach((ch,i)=>{if(ch==='x')dst[at(x-2+i,y+j)]=true}))
}
function material(base,p,t){
 const core=base.slice(),outfit=Array(1344),guard=Array(1344)
 const shade=(x,y,s)=>[...s].forEach((q,i)=>{
    const k=at(x+i,y)
    if(t.gender===1&&p[q]&&base[k]&&base[k]!==A.K&&!guard[k])core[k]=p[q]
 })
 const stitch=(x,y,s)=>[...s].forEach((q,i)=>{
   const k=at(x+i,y)
   if(t.outfit&&palette[q]&&!guard[k])outfit[k]=palette[q]
 })
 const shoe=(foot)=>{
   if(!t.outfit)return
   base.forEach((c,k)=>{
     const row=(k>>5)-foot
     if(row<0||guard[k])return
     outfit[k]=c===A.K?palette.K:row<1?palette.q:palette.d
   })
 }
 return {base,core,outfit,guard,stitch,shade,shoe}
}
export function fitFront(t,p,body,head,hands,neck,pose,lift,f,w){
 const {core,guard,stitch,shade,shoe,base,outfit}=material(body,p,t)
 const edge=w?neck+5+lift:pose.edge+2
 const waist=w?neck+7:pose.belt+2
 const hem=neck+(w&&f%4===2?11:12)
 if(w)hands.forEach((v,i)=>guard[i]=true)
 else for(const x of [9,22])palmMask(guard,x,neck+5)
 // The face can dip over a shoulder in two idle poses.
 for(const k of ['hair','face','eyes','mouth'])head[k].forEach((v,i)=>guard[i]=true)
 // The inset is an interior shadow on the core, under the V of the bib.
 shade(13,edge-2,'SSSTSS')
 shade(12,edge-1,'SLSSGSLS')
 shade(15,edge,'TG')
 if(t.outfit===7){
   moonSilk(outfit,'front',{neck,edge,guard,base,phase:f,walk:w})
   return {body:core,outfit}
 }
 // Cap sleeves. The cotton binding remains inside the dark edge.
 for(let y=neck+1;y<waist+2;y++){
   for(let x=7;x<=24;x++){
     const k=at(x,y),u=Math.min(x,31-x)
     if(u>11||!base[k]||base[k]===A.K)continue
     const row=y-neck
     stitch(x,y,row===1?'b':row===2?(u===10?'t':'q'):row===3?(u<11?'q':'b'):row===4?'d':'b')
   }
 }
 stitch(10,neck+1,'KqW......WqK')
 stitch(9,neck+2,'Ktqw......wqtK')
 for(let y=neck+3;y<edge;y++){
    stitch(11,y,y===edge-1?'bW......Wb':'bw......wb')
 }
 // Scalloped neckline, waist seam, buckle and gathered apron.
 stitch(11,edge,'dWPW..WPWd')
 for(let y=edge+1;y<waist;y++)stitch(11,y,y===edge+1?'diwwivwwid':'diwwviwwid')
 stitch(11,waist, 'darrGgrrad')
 stitch(11,waist+1,'daaaRgaaad')
 for(let y=waist+2;y<hem;y++){
   const row=y-waist
   if(row===2)stitch(10,y,'KbWPWWWWPWbK')
   else if(row===3)stitch(9,y,'KdbwWwWWwWwbdK')
   else stitch(9,y,'KdbviwiiwivbdK')
 }
 shoe(hem+1)
 stitch(9,hem,'KKddbbbbbbddKK')
 dressFinishes[t.outfit]?.(outfit,'front',{neck,edge,waist,hem,guard,base})
 return {body:core,outfit}
}
export function fitSide(t,p,body,pose,step,f,w){
 const [rise,near,nrow,far,frow,lag]=step
 const neck=25+rise,foot=35+(w?rise:0)
 const edge=w?neck+4+lag:pose.edge+1
 const waist=w?neck+7:pose.belt+2
 const hem=foot+(w&&f%4===2?1:2)
 const {base,guard,stitch,shade,shoe,core,outfit}=material(body,p,t)
 palmMask(guard,near,neck+nrow)
 // The curve terminates against a single existing ink pixel, in front of the far hand.
 const stop=(y)=>{
   for(let x=20;x<=24;x++)if(base[at(x,y)]===A.K)return x
   return 21
 }
 const bridge=Math.min(18+t.gender,stop(edge)-2)
 // Compress the far lobe in three-quarter view. No skin is painted onto the satin.
 if(edge-2>=neck+2)shade(bridge-2,edge-2,'SSST')
 if(edge-1>=neck+1)shade(bridge-3,edge-1,'LSSTG')
 shade(bridge-1,edge,'TG')
 if(t.outfit===7){
   moonSilk(outfit,'right',{neck,edge,guard,base,phase:f,walk:w,near,nrow,stop})
   return {body:core,outfit}
 }
 // Far arm behind the body.
 for(let r=2;r<frow;r++){
   const y=neck+r
   const x=far<=21?19:Math.round(19+(far-19)*(r-2)/(frow-2))
   for(let j=stop(y)+1;j<x+3;j++){
     const c=base[at(j,y)]
     if(c&&c!==A.K)stitch(j,y,'b')
   }
 }
 // The opening follows the visible profile, independently of the waist.
 stitch(11,neck+1,'KqW......K')
 if(edge>neck+2)stitch(19,neck+1,'w')
 for(let y=neck+2;y<waist;y++){
   const end=stop(y)-1
   stitch(12,y,y<neck+nrow&&near<=10?'Kw':'dw')
   if(y<edge){
     if(end>bridge+1)stitch(end,y,'w')
     continue
   }
   for(let x=14;x<=end;x++){
     if(y===edge){
       if(x===bridge||x===bridge-1)continue
       stitch(x,y,x===14||x===end?'P':'W')
     }else if(y===edge+1)stitch(x,y,x===bridge?'v':x===bridge-1?'i':x<bridge-1||x===end?'w':'W')
     else stitch(x,y,x===14||x===end?'i':x===bridge-1?'i':'w')
   }
 }
 stitch(12,waist,'KbarrrGgrK')
 stitch(12,waist+1,'KdbaaaRgaK')
 for(let y=waist+2;y<hem;y++){
   const row=y-waist
   if(row===2)stitch(11,y,'KdbqWPWWPwK')
   else if(row===3)stitch(10,y,'KdbqbwWwWWwiK')
   else stitch(10,y,'KdbdbviwiiwvK')
 }
 shoe(hem+1)
 stitch(10,hem,'KKdbdbbbbbbdK')
 // Front arm is the last garment pass. Preserve the moving hand and its outline.
 for(let r=2;r<nrow;r++){
   const x=Math.round(11+(near-10)*(r-2)/Math.max(1,nrow-2))-1
   const y=neck+r
   if(w&&r===3&&x>10)stitch(10,y,'K'+'b'.repeat(x-10))
   stitch(x,y,r===2?'Ktq':r===3?'KqK':r===nrow-1?'KdK':'KbK')
 }
 for(let y=neck+3;y<waist;y++)if(base[at(12,y)]===A.K)stitch(12,y,'K')
 dressFinishes[t.outfit]?.(outfit,'right',{neck,edge,waist,hem,guard,base,bridge,near,nrow})
 return {body:core,outfit}
}

// The reference sheet keeps the crossed ivory straps on the back.
const backCloth={K:A.K,m:'#211727',n:'#3b2734',u:'#63515e',p:'#9d8883',h:'#e5e0d9',w:'#cccbd0',v:'#bab3b4',b:'#643531'}
function stamp(arr,x,y,line,pal){
 for(let i=0;i<line.length;i++)if(pal[line[i]])arr[y*32+x+i]=pal[line[i]]
}
// Rear straps and hem use the same foot contacts as the front.
export function fitBack(t,p,top,phase,walk,m){
 const {body,hands,rise}=humanBody(t,'back',top,phase,walk,m,p,A)
 const outfit=Array(1344),tool=Array(1344),y=top+19
 if(t.outfit===7){
   const guard=hands.slice()
   if(!walk)for(const x of [9,22]){
     palmMask(guard,x,y+5)
     if(rise)palmMask(guard,x,y+6)
   }
   moonSilk(outfit,'back',{neck:y,base:body,guard,phase,walk,rise})
 }else if(t.outfit){
   const put=(x,row,line)=>stamp(outfit,x,y+row,line,backCloth)
   body.forEach((c,i)=>{
     const r=Math.floor(i/32)-y-rise
     if(r>=10)outfit[i]=c===p.K?backCloth.K:r<12?backCloth.u:backCloth.m
   })
   put(10,0,'Knm......mnK')
   put(9,1,'Kmh........hmK')
   put(9,2,'Kmh........hmK')
   put(10,1,'mmhwmmmmwhmm')
   put(10,2,'mmnwhmmhwnmm')
   put(10,3,'mmmvwwvvwmmm')
   put(10,4,'mmmpvwwvpmmm')
   put(11,5,'mnwhmmhwnm')
   put(11,6,'mhvmmmmvhm')
   if(rise)put(11,7,'mhvmmmmvhm')
   put(11,7+rise,'mbbwhhwbbm')
   put(10,8+rise,'KmmwhvhwmmmK')
   put(9,9+rise,'KmmwnmmnwnmnmK')
   put(9,10+rise,'KmmnmmmnmmmnmK')
   put(9,11+rise,'KKmmnnmmnnmmKK')
   dressFinishes[t.outfit]?.(outfit,'back',{neck:y,waist:y+7+rise,hem:y+11+rise,guard:hands,base:body})
   // Restore the near palm over the cloth without coloring a glove.
   hands.forEach((v,i)=>delete outfit[i])
   if(!walk){
     const palms=[[7,11],[20,24]]
     for(const [a,b] of palms)for(let j=5;j<=9;j++)for(let x=a;x<=b;x++){
       let i=(y+j)*32+x
       if(j===9&&(x===a||x===b))continue
       if(j===5&&(x===a||x===b))continue
       delete outfit[i]
     }
   }
 }
 return {body,outfit,tool}
}
