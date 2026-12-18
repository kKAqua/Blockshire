import assert from 'node:assert/strict'
import {layers,pixels,dirs,W,H} from '../public/human.mjs'
import {parts,lunariPreset,update,describe,normalize} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {portrait} from '../public/snapshot.mjs'
import {frameFor} from '../public/export.mjs'

const luna=lunariPreset(),slot=tokenFor(1,3)
assert.deepEqual(normalize(describe(luna)),luna)
assert.equal(describe(luna).race.code,slot.code)
assert(!slot.fixed)
assert.deepEqual(update(luna,'race',null),luna)
assert.deepEqual(update(update(luna,'hat',0),'hat','HAT-03'),luna)
// The upright ear stays on the same anatomical side when Luna turns.
// The folded tip should be visibly lower than the upright tip.
function topDifference(dir){
 const ears=layers(luna,dir).rabbitEars
 const row=half=>Math.floor(ears.findIndex((c,k)=>c&&Math.floor(k%W/(W/2))===half)/W)
 assert(row(0)>0&&row(1)>0)
 return row(1)-row(0)
}
const frontDiff=topDifference('front'),backDiff=topDifference('back')
assert(Math.abs(frontDiff)>=2&&Math.abs(backDiff)>=2&&frontDiff*backDiff<0)
// A turn reuses both front sprites. Relative to the moving head only
// the right folded ear moves up one row, including its base and outline.
function profileFromFront(t,dir,phase,moving){
 const front=layers(t,'front',phase,moving)
 const dx=front.face.findIndex(Boolean)%W-13
 const ears=Array(W*H)
 front.rabbitEars.forEach((color,i)=>{
   const folded=i%W>=16+dx
   const lifted=i-(folded?W:0)
   const j=dir==='left'?lifted^(W-1):lifted
   assert(j>=0&&j<W*H,'Clipped profile ear')
   ears[j]=color
 })
 return ears
}
let count=0
for(const dir of dirs)for(const moving of [false,true]){
 const shapes=new Set()
 for(let phase=0;phase<(moving?8:dir==='back'?2:9);phase++){
   const args=[dir,phase,moving]
   for(const gender of parts.gender.keys()){
     const t={...luna,gender}
     const result=layers(t,...args)
     const {rabbitEars,puff,hat,...base}=result
     const {hat:humanPin,...human}=layers({...t,race:0},...args)
     assert.deepEqual(base,human)
     assert.equal(humanPin.filter(Boolean).length,hat.filter(Boolean).length)
     for(const part of [rabbitEars,puff,hat]){
       assert.equal(part.length,W*H)
       assert(Object.keys(part).every(k=>k>=W&&k<W*H&&/^#[a-f0-9]{6}$/i.test(part[k])))
     }
     assert(!rabbitEars.some((v,i)=>hat[i]||base.eyes[i]||base.mouth[i]))
     assert(!rabbitEars.some((v,i)=>i%W===0||i%W===W-1),'Ear outside horizontal margin')
     const cell=frameFor(t,...args,slot)
     assert.deepEqual(cell,pixels(t,...args))
     assert(hat.every((c,k)=>cell[k]===c))
     assert(rabbitEars.every((c,k)=>cell[k]===c))
     assert.equal(puff.some(Boolean),dir!=='front')
     if(dir==='back')assert(puff.every((c,k)=>cell[k]===c))
     if(dir==='left'||dir==='right'){
       assert.deepEqual(rabbitEars,profileFromFront(t,dir,phase,moving))
       assert(rabbitEars.some((c,k)=>base.face[k]&&k%W<16),'Detached left root')
       assert(rabbitEars.some((c,k)=>base.face[k]&&k%W>=16),'Detached right root')
       assert(puff.some((c,k)=>base.body[k]),'Detached tail')
       assert(puff.some((c,k)=>c!=='#110916'&&cell[k]===c),'Invisible tail')
     }
     if(dir==='right'){
       // No special left pose. Require exact mirror symmetry for each
       // component, including both ears, and for the composed game frame.
       const left=layers(t,'left',phase,moving)
       const leftFrame=pixels(t,'left',phase,moving)
       const right=result
       for(let i=0;i<W*H;i++)assert.equal(leftFrame[i^31],cell[i])
       assert.deepEqual(Object.keys(left),Object.keys(right))
       for(const [key,layer] of Object.entries(right)){
         for(let i=0;i<W*H;i++)assert.equal(left[key][i^31],layer[i],key)
       }
     }
     for(const hair of parts.hair.keys()){
       const swapped=layers({...t,hair,skin:hair%parts.skin.length,eyes:hair%parts.eyes.length,
         hat:hair%parts.hat.length,outfit:hair%parts.outfit.length},...args)
       assert.deepEqual(swapped.rabbitEars,rabbitEars)
       assert.deepEqual(swapped.puff,puff)
       if(hair%parts.hat.length===3)assert(!swapped.hat.some((v,k)=>swapped.eyes[k]))
     }
     count++
     const first=rabbitEars.findIndex(Boolean)
     shapes.add(Object.keys(rabbitEars).map(k=>k-first).join(','))
   }
 }
 assert(shapes.size>1,'Ears should flex during '+dir)
}
const art=portrait(luna,slot.background,slot)
assert(art.pixels.slice(0,2*art.size).every(c=>c===slot.background))
for(const c of ['#fe9494','#fff6eb','#f4af49'])assert(art.pixels.includes(c))
assert.equal(count,61*parts.gender.length)
console.log('PASS',count,'Lunari poses, alternate parts, tail contacts, asymmetric ears and portrait')
