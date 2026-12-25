// OUTFIT-11 · Snow Robe. Yuki's blue coat, ivory wool and gold clasp.
// The collar and cuffs belong entirely to the garment.
import {frontHands} from './body.mjs?v=607057533bb6e7ad'
import {steps} from './side.mjs?v=607057533bb6e7ad'
import {palm,fringe} from './wardrobe.mjs?v=607057533bb6e7ad'
import {malePalette} from './male.mjs?v=607057533bb6e7ad'
const cloth={
 K:malePalette.K,D:'#303451',N:'#365989',B:'#6488c1',L:'#96cbeb',
 W:'#fff2dc',I:'#e2ecff',V:'#acbddd',S:'#829cce',
 G:'#ffda80',g:'#c8813e',H:'#fff4c3',T:'#49405e',U:'#211d3c'
}
// Front and rear start at x=9. A double sash closes the diagonal lapel.
const front=[
 '....VVVVVV....',
 '..IWWVIIIWWI..',
 '.LIVWWWVWWVIL.',
 '.BLBVVIWWVLBB.',
 '.NLBLLIWVBBNN.',
 '..NBBIWLBBBN..',
 '..NNIVBBBBNN..',
 '..DDDDgGGDDD..',
 '..DTTDgGgDDD..'
]
const rear=[
 '....VVVVVV....',
 '..IWWWWWWWWI..',
 '.LIVIIIIIIIVL.',
 '.BLBBSLLSBBLB.',
 '.NLBLLIILLBLN.',
 '..NBLWIIWLBN..',
 '..NNBLIILBNN..',
 '..DDDDLLDDDD..',
 '..DTTTDDTTTD..'
]
// In profile the buckle follows the front seam. The near arm passes
// over the seam, with the same wrist contacts as the underlying figure.
const side=[
 '...VVVVVV....',
 '..IWWWWWWVI..',
 '.BLIVVIWWWVI.',
 '.BLBBBBVIWWV.',
 '.NBBLLBBVIWL.',
 '.NBBBBBBIVLB.',
 '..NBBBBIVBBN.',
 '..DDDDDDgGGD.',
 '..DTTTTDgGgD.'
]
const hem=[
 '.KNBLBIVBBBNK.',
 'KNBBLIVBBLBBNK',
 'KVIWWIWWIWWIVK',
 '.KKKKKKKKKKKK.'
]
const turnedHem=[
 '.KNBBLBBIVBNK.',
 'KNNBBLBBIVBBNK',
 'KVIIWWIWWIWIVK',
 '.KKKKKKKKKKKK.'
]
export function snowRobe({body,face},view,phase,moving){
 const profile=view==='right',back=view==='back',outfit=Array(32*42)
 const neck=(body.findIndex(Boolean)>>5)+(back?1:0)
 const extra=Number(back&&!moving&&phase===1)
 const hip=profile&&!moving?35:neck+10+extra
 const rows=profile?side:back?rear:front
 const [,near,start,far,distant]=moving?steps[phase]:[0,10,5,21,4]
 const hands=moving?frontHands[phase].map(([x,r])=>[back?31-x:x,r-1]):[[9,5],[22,5]]
 function protectedPixel(x,r,k){
   if(face[k]||(!back&&fringe(profile,moving?0:phase,x,r)))return true
   if(!profile)return hands.some(([cx,s])=>palm(x,r,cx,s,extra))
   if(palm(x,r,near,start,0))return true
   const edge=body[32*(neck+r)+21]===cloth.K?21:22
   return x>edge&&palm(x,r,far,distant,0)
 }
 body.forEach((ink,k)=>{
   const x=k%32,r=(k>>5)-neck
   if(r<0||protectedPixel(x,r,k))return
   const leg=(k>>5)-hip
   let color=rows[r]?.[x-(profile?10:9)]
   if(leg>=0)color=leg<2?'D':leg===2?'T':'U'
   else if(!color||color==='.')color=r<5?'B':'N'
   outfit[k]=ink===cloth.K?cloth.K:cloth[color]
 })
 function run(x,r,line,step=1){
   for(let i=0;i<line.length;i++){
     const u=x+i*step,k=32*(neck+r)+u
     if(line[i]!=='.'&&!protectedPixel(u,r,k))outfit[k]=cloth[line[i]]
   }
 }
 const skirt=profile?turnedHem:hem
 for(const [i,line] of skirt.entries())run(profile?10:9,hip-neck-1+i,line)
 if(profile){
   for(let r=2;r<start;r++){
     const x=Math.round(11+(near-10)*(r-2)/(start-2))-1
     run(x-1,r,r===start-1?'KVWIK':r===2?'.KLBK':'.KBNK')
   }
 }else for(const [x,start] of hands){
   run(x<16?8:23,start-1,'KWIW',x<16?1:-1)
 }
 return outfit
}
