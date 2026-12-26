// OUTFIT-05 · Grand Robe. One wearable, including the pointed hood.
// All openings remain transparent to the user's face, eyes, hair and hands.
import {frontHands} from './body.mjs?v=389faabf5da32fbe'
import {steps} from './side.mjs?v=389faabf5da32fbe'
import {malePalette} from './male.mjs?v=389faabf5da32fbe'
const ink=malePalette.K
const dusk={
 K:ink,D:'#291939',S:'#3b2359',M:'#523178',H:'#7547a0',
 R:'#783e50',O:'#bb6753',G:'#e69a50',Y:'#ffda80',W:'#fff4c3',
 F:'#20132f',L:'#724aaa',C:'#cb8bff',I:'#ffe4ff'
}

const hood=[
 'KKKK','KKHHHH','KHHHMMM','KHHMMMMM','KHHMMMMMY',
 'KSHMMMMYG','KSHMMMYWI','KSHMMYOCM','KSHMYOR..','KSMYOR...',
 'KSMGOR...','KSGOR....','KMGOR....','KSGOR....','KSRG.....',
 'KDROG....','KKROG...'
]
const folds=[
 'KKKK','KKHHHH','KHHHMMM','KHHMMMMM','KSHMMMMMM',
 'KSHMMMMMM','KSHMMMMMMM','KSHMMMMMMM','KSHMMMMMMM','KSHMMMMMMM',
 'KSMMMMMMMM','KSMHMMMMMM','KSSMHMMMMM','KDSSMHHHHH','KDSMMMMMMM',
 'KDDSSSSSS','KKDDDDDD','KKDDDDD'
]
const profile=['KSHMMMMMMMMMYMMMMK','KSHMMMMMMMMYGMMMMK',
     'KSHMMMMMMMYWIYMMMSK','KSHMMMMMMYOCMOYMMSK','KSHMMMMMYOR..ROYGSK',
     'KSHMMMMYOR....ROYK','KSMMMMYOR......ROK','KSMMMYOR........OK',
     'KSMMGOR.........OK','KDSMGOR.........RK','KDSROG..........RK',
     'KDSROG........ROK','KKDROG......ROGK']

// These panels extend from the collar to the moving hem, leaving the
// original boot contacts and the articulated hands on the Human rig.
const chest = [
 'RRYYYYRR','HHOGGOHH','MHMYYMHM','MMHWIHMM','MSMCCMSM','SSMGGMSS',
 'SSMGGMSS','SSMGGMSS','HHGOOGHH'
]
const shoulder = [
 'OYYYYYYO','HHMMMSMO','MSMMMSMY','SSSMMYWC','MMMMSMGO','SSSSSMRO',
 'SSSDSMSG','SSSSSMGO','DSSSMHGO'
]
const cape = ['ROGGGGOR','HHMSSMHH','MMHHHHMM','SMMMMMMS','SSMMMMSS',
 'SSSHHSSS','SSOGGOSS','SSHGGMSS','MHSDDSHM']
const skirt=[
 'KSMHMGDDGMHMSK','KSMHMGDDGMHMSK','KDSMHMOGDDGOMHMSDK',
 'KSMHHMOGDDGOMHHMSK','KYGGGYO....OYGGGYK','KKKKKK......KKKKKK'
]
const train=[
 'KSSMMHSSSMHGSK','KDSMMHSSMMHGRK','KDSMMHSSMMMHGRK',
 'KDSMMHSSSMMMHGOK','KGGYYYGGGYYYGOOK','KKKKKKKKKKKKKKKK'
]
const mantle=[
 'KSMHMSSSSMHMSK','KSMHMSDDSMHMSK',
 'KDSMHMSMDDMSMHMSDK','KSMHHMSMSSMSMHHMSK',
 'KOGYYGGYYYYGGYYGOK','KKKKKKKKKKKKKKKKKK'
]
export function grandRobe({body,face,eyes,mouth,hair,hat,tool},view,dx,dy,phase,walk){
 const side=view==='right',back=view==='back'
 const outfit=Array(32*42),fitted=Array(32*42)
 const neck=(body.findIndex(Boolean)>>5)+(back?1:0)
 const hands=side?[walk?steps[phase].slice(1,3):[10,5]]:
   walk?frontHands[phase].map(([x,r])=>[back?31-x:x,r-1]):[[9,5],[22,5]]
 const seams=back?cape:side?shoulder:chest
 const wrist=(x,r)=>hands.some(([u,v])=>Math.abs(x-u)<=2&&r>=v&&r<=v+4&&
   (Math.abs(x-u)<2||r>v&&r<v+4))
 body.forEach((color,k)=>{
   const x=k%32,r=(k>>5)-neck
   if(wrist(x,r)||side&&x>=22&&r>=5)return
   let c=seams[r]?.[x-(side?13:12)]||(r===2?'H':r===3?'M':r===4?'G':r>=12?'R':'S')
   if(side&&r>=2&&r<hands[0][1]){
     const [near,first]=hands[0]
     const center=11+Math.round((near-10)*(r-2)/(first-2))
     if(Math.abs(x-center)<2)c=r===first-1?'G':r===2?'H':'M'
   }
   outfit[k]=color===ink?ink:dusk[c]
 })
 const panels=side?train:back?mantle:skirt
 const swing=walk?[0,-1,-1,0,0,1,1,0][phase]:0
 panels.forEach((s,j)=>{
   const y=(body.findLastIndex(Boolean)>>5)-7+j,r=y-neck
   const start=(side?21-s.length:16-s.length/2)+(j>=2?swing:0)
   for(let i=0;i<s.length;i++){
     const x=start+i,k=y*32+x
     if(s[i]!=='.'&&(!body[k]||!wrist(x,r)))outfit[k]=dusk[s[i]]
   }
 })
 const put=(x,y,c)=>{
   const k=(y+dy)*32+x+dx
   if(c!=='.'&&!eyes[k]&&!mouth[k])outfit[k]=dusk[c]
 }
 const line=(x,y,s)=>[...s].forEach((c,i)=>put(x+i,y,c))
 ;(back?folds:hood).forEach((s,j)=>{
   if(side&&j>=4)return
   line(16-s.length,6+j,s)
   line(16,6+j,[...s].reverse().join(''))
 })
 if(side){
   profile.forEach((s,i)=>line(i<2?7:i<11?6:i===11?7:8,i+10,s))
   line(11,23,'KSO.......GK')
 }else if(!back)line(10,23,'KKG......GKK')
 // Only the fringe peeks through the opening. Removing the robe restores
 // the entire underlying hairstyle, including ponytails and back layers.
 if(!back)hair.forEach((c,k)=>{
   const y=(k>>5)-dy
   if(face[k]&&y>=13&&y<=(side?16:17)&&!outfit[k]&&!eyes[k])fitted[k]=c
 })
 return {body,face,eyes,mouth,hair:fitted,outfit,hat,tool}
}
