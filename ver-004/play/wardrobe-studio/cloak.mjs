// OUTFIT-08 · High Collar Cloak. Single garment with a red facing.
// A raised collar and black folds frame the head and moving shoulders.
import {frontHands} from './body.mjs?v=17198e80dbb45e37'
import {steps} from './side.mjs?v=17198e80dbb45e37'
import {palm} from './wardrobe.mjs?v=17198e80dbb45e37'
import {malePalette} from './male.mjs?v=17198e80dbb45e37'
const fabric={
 K:malePalette.K,D:'#19141f',B:'#26202e',M:'#3d3445',H:'#63556b',
 A:'#580f29',S:'#aa1636',R:'#da2034',L:'#ff534a',
 G:'#d79050',Y:'#ffe8a2',W:'#efe3dc',V:'#bda2b7'
}
const front=[
 'SARRRRAS','MBRLLRBM','DBMYGMBD',
 'DBAWWABD','BBRVVRBB','BADRRDAB','SBDGGDBS',
 'SBDDDDBS','ABDGGDBA','SMBDDBMS'
]
const turn=[
 'BMSARRRS','DBMRSLLR','BDDBMYGB','MBDDAWVB','BMDDBRVB','DBMDDBRB',
 'BDDBMDGB','DBDDDBDB','BDMDDDGG','DDMBDDBM'
]
const upright=[
 'KKK',
 'KHLKK',
 '.KMRRKK',
 '.KBLRRRKK',
 '..KDSRRRSK',
 '...KBSRRRSK',
 '....KBSRRAAK',
 '.....KMBSRAKK'
]
const edge=[
 '.....KKK',
 '....KMBK',
 '....KBDKK',
 '...KMBDSK',
 '...KBDKSRK',
 '..KMBDSRRK',
 '..KBDKSRLK',
 '.KMBDKSRRLK',
 '.KBDKSRRRSK',
 'KMBDSRRRSBK',
 'KBDKSRRSDDK',
 'KDKRRSADKK',
 'KRKKSSKK',
 'KK..KK'
]
const sideCollar=[
 'KKK',
 'KHMKK',
 '.KMLRKK',
 '.KBMRRRKK',
 '..KBDSSRRKK',
 '...KMDSRRRSKK',
 '...KMBDSRRRASBK',
 '....KMBDDSSRSBK'
]
const trail=[
 '.......KMMBD',
 '.......KMBBD',
 '......KMBBBD',
 '......KMBDMD',
 '.....KMBDBMD',
 '....KMBDBBDS',
 '....KBDDBMDS',
 '...KMBDBBDKS',
 '..KMBDMBDKSR',
 '.KMBDBBDKSRR',
 'KMBDBDKSRRRA',
 'KDBDKSRRSAKK',
 'KKSRSAKKK',
 '..KKKK'
]
// The rear is one uninterrupted mantle. Its shoulder line stays fixed
// above both hands, with the hem free to sway as the character walks.
const backPanel=[
 'KMBHHMMM',
 'KMBBBDDD',
 'KBMBMBDDD',
 'KMBBDMBDD',
 'KMBBMDBMDD',
 'KMBBDMDBDD',
 'KBDMBDMBDD',
 'KMBDMBDMBDD',
 'KMBDMBDMBDD',
 'KMBDDMBDMBDD',
 'KBDMDBBDMBDD',
 'KDBDMBDDBMBBD',
 'KRKABBDDDDBBB',
 'KK..KKKKKKKKK'
].map(left=>left+[...left].reverse().join(''))
const swish=[0,1,2,2,1,0,-1,-1]
export function highCollarCloak({body,face},view,phase,walk){
 const outfit=Array(32*42),back=view==='back',side=view==='right'
 const neck=(body.findIndex(Boolean)>>5)+Number(back)
 const extra=Number(back&&!walk&&phase===1)
 const waist=side&&!walk?35:neck+10+extra
 const [,near,nrow,far,frow]=walk?steps[phase]:[0,10,5,21,4]
 const hands=walk?frontHands[phase].map(([x,r])=>[x,r-1]):[[9,5],[22,5]]
 const wrist=(x,r)=>{
   if(back)return false
   if(!side)return hands.some(([cx,top])=>palm(x,r,cx,top,extra))
   if(palm(x,r,near,nrow,0))return true
   return x>(body[(neck+r)*32+21]===fabric.K?21:22)&&palm(x,r,far,frow,0)
 }
 // Keep palms visible from the front and side and preserve foot contacts.
 body.forEach((color,k)=>{
   const x=k%32,y=k>>5,r=y-neck
   if(r<0||face[k]||wrist(x,r))return
   let c=(side?turn:front)[r]?.[x-(side?13:12)]??(r<4?'M':'B')
   if(y>=waist)c=y===waist?'B':y-waist===2?'M':'D'
   if(color===fabric.K)c='K'
   outfit[k]=fabric[c]
 })
 const shift=walk?swish[phase]:back?phase:phase===5||phase===6?1:0
 function row(s,x,y,direction=1,behind=false){
   for(let i=0;i<s.length;i++){
     const column=x+direction*i,k=y*32+column
     if(s[i]==='.'||face[k]||column<0||column>=32)continue
     if(body[k]&&(behind||wrist(column,y-neck)))continue
     outfit[k]=fabric[s[i]]
   }
 }
 const hem=neck+Math.min(13,38-neck)
 if(side){
   trail.forEach((s,j)=>row(s,3-Math.round((walk?2:0)*j/13)+Math.round(shift*j/14),hem-13+j,1,true))
   sideCollar.forEach((s,j)=>row(s,4,neck-6+j))
 }else{
   for(const d of [1,-1]){
     const x=d===1?3:28
     if(!back)edge.forEach((s,j)=>row(s,x+Math.round(shift*j/16),hem-13+j,d,true))
     upright.forEach((s,j)=>row(s,x,neck-6+j,d))
   }
   if(back)backPanel.forEach((s,j)=>row(s,16-s.length/2+Math.round(shift*j/16),hem-13+j))
 }
 return outfit
}
