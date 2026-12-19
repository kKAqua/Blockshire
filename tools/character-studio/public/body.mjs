// BlockShire · adult Human base. Each row is a run of native pixels.
// Local row 0 sits just under the jaw. The side view is a three-quarter turn.
// The same hand, shoulder and hip contacts drive both forms.
const front = [
 [12,'KGGGGGGK'],
 [10,'KTSSTTTTSSTK'],
 [ 9,'KSSSSSSSSSSSSK'],
 [ 9,'KTSSSSSSSSSSTK'],
 [ 9,'KTSSSSSSSSSSTK'],
 [ 8,'KKKSSSSSSSSSSKKK'],
 [ 7,'KSSSKSSSSSSSSKSSSK'],
 [ 7,'KSSTKSSSSSSSSKTSSK'],
 [ 7,'KSSTKSSSSSSSSKTSSK'],
 [ 8,'KKKTTSSSSSSTTKKK'],
 [10,'KTTTTTTTTTTK'],
 [10,'KTTTTKKTTTTK'],
 [10,'KTTTK..KTTTK'],
 [10,'KTTTK..KTTTK'],
 [10,'KTTK....KTTK']
]
const profile=[
 [12,'KGGGGGGK'],
 [11,'KSSSTTSSSK'],
 [10,'KSSSSSSSSTTK'],
 [10,'KSSSSSSSSTTK'],
 [ 9,'KKSSSSSSSSTTK'],
 [ 8,'KTKSSSSSSSTKKKK'],
 [ 8,'KTKSSSSSSSTKSSSK'],
 [ 8,'KTKSSSSSSSTKSSTK'],
 [ 9,'KKSSSSSSTTKSSTK'],
 [10,'KTTSSSSSSTKKK'],
 [10,'KGTTTTTTTTK'],
 [10,'KGTTGKTTTTK'],
 [10,'KGTGK.KTTTK'],
 [10,'KTTK..KTTTK'],
 [11,'KK....KTTK']
]
// Shallow light transitions over the upper curves, a narrow central shadow,
// then reflected light under each curve. The far arc narrows as the torso turns.
const facing=[
 [ 9,'KSSLLSSSSLLSSK'],
 [ 8,'KSSLSSSCTSSSLSSK'],
 [ 8,'KSSNSSSCGSSSNSSK'],
 [ 8,'KTSSSSCGDTSSSSTK'],
 [10,'DTSSCDDCSSTD'],
 [11,'TGDCSSCDGT']
]
const turned=[
 [ 8,'KSLSCSLLSS'],
 [ 7,'KSLCTSLLSSC'],
 [ 6,'KSNSGDSSSSST'],
 [ 6,'KTSDGSSNSSST'],
 [ 7,'KTCGSSSSSCT'],
 [ 8,'KTGTDGGDTC']
]
// A swinging arm passes in front of the ribs at the end of the side stride.
export const frontHands=[
 [[9,6],[22,7]],[[9,4],[22,6]],[[9,4],[22,5]],[[9,7],[22,6]],
 [[9,7],[22,6]],[[9,6],[22,4]],[[9,5],[22,4]],[[9,6],[22,7]]
]
const sideHands=[
 [[9,6],[20,6]],[[9,5],[19,7]],[[8,6],[21,6]],[[7,4],[23,6]],
 [[7,4],[23,6]],[[9,6],[20,6]],[[10,6],[16,6]],[[10,6],[16,6]]
]
const rebound=[0,0,1,0,-1,0,1,0]
export function humanBody(t,dir,top,phase,walk,m,p,original){
 const y=top+19,side=dir==='left',back=dir==='back',f=t.gender===1
 const rise=(!walk&&phase)?1:0
 const lift=walk?rebound[phase]:0
 const core=Array(1344),hands=Array(1344)
 const tint=(a,b)=>'#'+[1,3,5].map(i=>Math.round((parseInt(a.slice(i,i+2),16)+parseInt(b.slice(i,i+2),16))*.5).toString(16).padStart(2,'0')).join('')
 const color={...p,N:p.accent,C:tint(p.S,p.T),D:tint(p.T,p.G)}
 const stamp=(dest,x,row,run,palette=color)=>{
   const offset=(y+row)*32+x
   for(let i=0;i<run.length;i++)if(run[i]!=='.')dest[offset+i]=palette[run[i]]
 }
 const rows=side?profile:front
 if(!walk){
   for(let j=0;j<15+rise;j++){
     const [x,line]=rows[j-(rise&&j>8?1:0)]
     stamp(core,x,j,line)
   }
 }else{
   // Preserve the original landings, passing frames and two lifted poses.
   m.body.forEach((c,i)=>{
     const r=Math.floor(i/32)-y
     if(r>=10)core[i]=c===original.K?p.K:c===original.T?p.G:p.T
   })
   for(let r=0;r<=9;r++){
     const [x,run]=r<5?rows[r]:side?[10,r===9?'KTTSSSSSSTK':'KSSSSSSSTTK']:[10,r===9?'KTTSSSSSSTTK':'KSSSSSSSSSSK']
     stamp(core,x,r,run)
   }
   const contacts=(side?sideHands:frontHands)[phase]
   const hand=(x,r,far)=>{
     const left=x<16
     const ax=side&&!far&&x===16?19:left?10:21
     for(let j=3;j<r;j++){
       const dx=Math.round(ax+(x-ax)*(j-2)/(r-2))
       if(left)stamp(core,dx-1,j,far?'KTTT':'KTSS')
       else stamp(core,dx-2,j,far?'TTTK':'SSSK')
     }
     const dest=far?core:hands
     const block=far?['.KKK.','KTTTK','KGTTK','KGGGK','.KKK.']:['.KKK.','KSSSK',left?'KSSTK':'KTSSK',left?'KSSTK':'KTSSK','.KKK.']
     block.forEach((s,k)=>stamp(dest,x-2,r-1+k,s))
   }
   for(let k=0;k<2;k++){
     const [x,r]=contacts[k]
     hand(!side&&back?31-x:x,r,side?k===0:back&&r<6)
   }
 }
 if(f&&!back){
   const curve=side?turned:facing
   curve.forEach(([x,run],r)=>stamp(core,x,r+2+lift,run))
 }
 if(f&&side&&!walk){
   stamp(core,17,4,'CTSTK')
   stamp(core,17,5,'TTKKKK')
 }
 if(back){
   stamp(core,11,-1,'KTTTTTTTTK')
   stamp(core,12,1,'SSTTTTSS')
   stamp(core,15,2,'TT')
 }
 hands.forEach((v,i)=>core[i]=v)
 return {body:core,hands,lift,rise}
}
