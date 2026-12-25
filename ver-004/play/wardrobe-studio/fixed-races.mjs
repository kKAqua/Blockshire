// RACE-11 · Automata. Zero is the only fixed race asset.
// Only the shared head and body masks, wrist contacts and gait are sampled.
// No input can supply hair, equipment, face parts, colors or a gender.
import {layers,W,H,dirs} from './human.mjs?v=607057533bb6e7ad'
import {frontHands} from './body.mjs?v=607057533bb6e7ad'
import {steps} from './side.mjs?v=607057533bb6e7ad'
import {malePalette} from './male.mjs?v=607057533bb6e7ad'

const ink=malePalette.K
const brass={
 K:ink,D:'#1e1934',S:'#302b51',M:'#48406d',H:'#756a94',
 R:'#8b4538',O:'#ce793b',G:'#f0a345',Y:'#ffcf68',W:'#fff6b2',
 F:'#18182e',L:'#28849a',C:'#5bede5',I:'#defbfb'
}
// Half crowns. The temple shadows meet the same face under each one.
// Rows start at the hairline of the Studio short cut, six pixels from the top.
const shell=[
 'KKKK','KKMMMM','KSHHMMM','KSHMMMMM','KSMMMHMMM',
 'KSMMMMSSS','KDSSSSSSSS','KSSSSSSSSS','KDSSKKKKKK','KDSKOGYYYY',
 'KDKRGGGOO','KSKOGFFFF','KDKOGFFFF','KDKROFFFF','KKROFFFF'
]
const plates=[
 'KDSSSSSSSS','KDSSSSSSSS','KDSSSSSSSS','KDSSSSSSSS','KDSSSSSSSS',
 'KDSSSSSSSS','KDSSSSSSS','KDDSSSSSS','KDDSSSSS','KKDDDDD','KGGGG'
]
const rearShell=shell.slice(0,8).concat(plates)
const drum=['.KKK.','KOGYK','KRYGK','KROGK','.KRK.']

function head(out,p,mask,view,dx,dy,phase,walk){
 const back=view==='back',side=view==='right'
 const put=(x,y,c)=>{if(p[c])out[(y+dy)*W+x+dx]=p[c]}
 const line=(x,y,s)=>{for(let i=0;i<s.length;i++)put(x+i,y,s[i])}
 // The image of the eye is anchored at the same height as Human and Elf.
 // The exposed chin and cheek have the exact outline of the shared jaw.
 mask.forEach((color,k)=>{
   const y=(k>>5)-dy,x=k%W-dx
   const border=color===ink||!mask[k+W]||!mask[k-1]||!mask[k+1]
   const u=side?x-11:Math.min(x,31-x)-9
   let c=back?'S':'F'
   if(y>=14&&!back){
     if(y===14)c='K'
     else if(y===15)c='Y'
     else if(y===16)c='G'
     else if(y===23)c='G'
     else if(y===22)c='R'
     else if(u===0||u===1||side&&x===22)c='O'

   }
   out[k]=p[border?'K':c]
 })
 const half=(s,y)=>{
   for(let i=0;i<s.length;i++){
     put(16-s.length+i,y,s[i])
     put(15+s.length-i,y,s[i])
   }
 }
 const cap=back?rearShell:shell
 cap.forEach((s,i)=>{
   const y=i+6
   if(!side||y<=13)half(s,y)
 })
 if(side){
   const visor=['KDSSSKOGYYYYYYYYGOK','KDSSSKRGGOOOOOOGOK','KDSSKROFFFFFFFFOK',
     'KDSSKROFFFFFFFFOK','KDSDKROFFFFFFFFOK','KDSDKROFFFFFFFFOK',
     'KDSDKROFFFFFFFFOK','KDDKROFFFFFFFFOK','KKDKROORRRRRROKK']
   line(12,13,'KKKKKKKKKKKK')
   visor.forEach((s,i)=>line(i<2?6:i<7?7:8,i+14,s))
 }
 // A single swivel on the near side, two visible from front or rear.
 for(const [j,s] of drum.entries()){
   line(side?7:4,16+j,s)
   if(!side)line(23,16+j,[...s].reverse().join(''))
 }
 const x=back?22:side?11:9
 for(let y=4;y<=9;y++)put(x,y,y===9?'O':'K')
 const lit=walk?phase%4===1:phase===4||phase===5
 ;['.KKK.','KYWGK',lit?'KGYYK':'KGGOK','.KRK.'].forEach((s,i)=>line(x-2,i+2,s))
 if(back){
   line(14,16,'DDDD');line(14,17,'HMMM');line(14,18,'DDDD')
   line(14,19,'MMMM');line(14,20,'DDDD')
 }else if(!side){
   line(11,10,'HH');line(10,11,'H');line(20,12,'M')
 }
 if(!back){
   const x=side?15:11,y=side?17:18
   const near=['LIC','LCC','LLC']
   const far=['CCL','CCL','CLL']
   for(let j=0;j<3;j++){
     line(x,y+j,near[j])
     line(side?20:18,y+j,side?far[j].slice(0,2):far[j])
   }
 }
}

// Paint only pixels owned by the rig. The boots, fingers and swinging
// shoulders therefore occupy the same cells at each contact as a Human.
function suit(out,p,body,view,phase,walk){
 const side=view==='right',back=view==='back'
 const neck=(body.findIndex(Boolean)>>5)+(back?1:0)
 const hands=side?[walk?steps[phase].slice(1,3):[10,5]]:
   walk?frontHands[phase].map(([x,r])=>[back?31-x:x,r-1]):[[9,5],[22,5]]
 const seams=
   back?['RSSSSSSR','MMMGGMMM','MMGYYGMM','MOGMMGOM','MMGOGGMM','SMMMMMMS','SSOGGOSS','SSGDDGSS','SSOGGOSS','DDSSSSDD']:
   side?['RRRGGGGR','SMMMSRRR','SMMHHMMM','SSMMHHMM','SSMMMHYC','DDSSMMYC','DDSSSSRM','DDSSSSSS','SSOGGGGG','DDDSDDDD']:
   ['RRGGGGRR','SMRRRRMS','SMHHHHMS','SMGCCGMS','SMCIICMS','SMGCCGMS','SSRRRRSS','DSSMMSSD','OGGOOGGO','DDSSSSDD']
 body.forEach((color,k)=>{
   const x=k%W,r=(k>>5)-neck,offset=x-(side?13:12)
   if(color===ink){out[k]=p.K;return}
   let c=seams[r]?.[offset]
   if(!c)c=r<1?'D':r<=4?(r===2?'Y':r===3?'G':'O'):r<10?'S':'D'
   if(side&&x>=22&&r>=5)c='O'
   if(r>=10){
     c=r===12?'G':r===13?'O':r>13?'R':'D'
   }
   if(side&&r>=2&&r<hands[0][1]){
     const [near,nrow]=hands[0]
     const center=11+Math.round((near-10)*(r-2)/(nrow-2))
     if(Math.abs(x-center)<2)c=r===2?'Y':r===3?'G':'O'
   }
   for(const [cx,first] of hands){
     const a=x-cx,b=r-first
     if(Math.abs(a)>1||b<1||b>3)continue
     c=['YGG','GGO','ORO'][b-1][cx<16?a+1:1-a]
   }
   out[k]=p[c]
 })
}

export function fixedPixels(id,dir='front',phase=0,moving=false){
 if(id!==10)throw new RangeError('Unknown fixed character')
 if(!dirs.includes(dir))throw new RangeError('Unknown direction')
 const view=dir==='left'?'right':dir,p=brass
 const count=moving?8:view==='back'?2:9
 phase=((phase%count)+count)%count
 const {body,face}=layers({gender:0,skin:0,outfit:0,hair:0},view,phase,moving)
 const origin=face.findIndex(Boolean),dx=origin%W-13,dy=(origin>>5)-(view==='right'?10:8)
 const out=Array(W*H)
 suit(out,p,body,view,phase,moving)
 head(out,p,face,view,dx,dy,phase,moving)
 if(dir!=='left')return out
 const mirror=Array(W*H)
 out.forEach((c,i)=>mirror[i+W-1-2*(i%W)]=c)
 return mirror
}
