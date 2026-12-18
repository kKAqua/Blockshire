import assert from 'node:assert/strict'
import {layers,pixels,W,H,dirs,races} from '../public/human.mjs'
import {describe,normalize,parts,update,flugelPreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const sample=flugelPreset(),slot=tokenFor(1,4)
const recipe=describe(sample)
assert.deepEqual([slot.name,slot.race,slot.code],['Orion','Flugel','RACE-05'])
assert(!slot.fixed)
assert(races.find(r=>r.code===slot.code)?.inReview)
assert.deepEqual(recipe.race,{code:slot.code,name:slot.race})
assert.deepEqual(recipe.hat,{code:'HAT-04',name:'Halo'})
assert.deepEqual(describe(normalize(recipe)),recipe)
assert.deepEqual(update(sample,'race',null),sample)
assert.deepEqual(update(update(sample,'race',0),'race',slot.code),sample)
assert.deepEqual(update(update(sample,'hat',0),'hat',recipe.hat.code),sample)
const {href,filename}=buildExport(sample,'json','right',2,true,timing,{},slot)
assert.match(filename,/^blockshire-flugel-/)
const exported=JSON.parse(decodeURIComponent(href.split(',')[1]))
assert.deepEqual(describe(normalize(exported)),recipe)
assert.deepEqual(exported.sheet.cell,[W,H])

function assertInk(part){
 assert.equal(part.length,W*H)
 assert(part.some(Boolean))
 for(const i of Object.keys(part))assert(i>=0&&i<W*H&&/^#[0-9a-f]{6}$/i.test(part[i]))
}
function mirrored(right,left){
 for(let i=0;i<W*H;i++)assert.equal(right[i],left[i^(W-1)])
}

let wingCount=0,haloCount=0
for(const gender of parts.gender.keys())for(const dir of dirs)for(const walk of [false,true]){
 const patterns=new Set()
 for(let phase=0;phase<(walk?8:dir==='back'?2:9);phase++){
   const args=[dir,phase,walk],t={...sample,gender}
   const {wings,hat,...base}=layers(t,...args)
   assertInk(wings)
   assertInk(hat)
   patterns.add(Object.keys(wings).join(','))
   const {hat:humanHat,...human}=layers({...t,race:0},...args)
   assert.deepEqual(base,human)
   const cell=frameFor(t,...args,slot)
   assert.deepEqual(cell,pixels(t,...args))
   assert(wings.some((c,i)=>c===cell[i]),'Hidden wings')
   assert(hat.every((c,i)=>c===cell[i]),'Flugel Halo is obscured')
   assert(!wings.some((c,i)=>base.eyes[i]||base.mouth[i]))
   assert(!hat.some((c,i)=>base.eyes[i]||base.mouth[i]))
   if(dir==='front'||dir==='back'){
     assert(wings.some((c,i)=>i%W<W/2&&c===cell[i]))
     assert(wings.some((c,i)=>i%W>=W/2&&c===cell[i]))
   }
   if(dir==='right'){
     const left=layers(t,'left',phase,walk)
     mirrored(wings,left.wings)
     mirrored(hat,left.hat)
     mirrored(cell,pixels(t,'left',phase,walk))
   }
   // Wings are not wardrobe items. Changing the outfit, hat and hairstyle
   // together must leave the original race's animation intact.
   for(const hair of parts.hair.keys()){
     const other={...t,hair,outfit:(phase+hair)%parts.outfit.length,hat:(phase+hair)%parts.hat.length}
     assert.deepEqual(layers(other,...args).wings,wings)
   }
   wingCount++
   for(const race of parts.race.keys()){
     const outfit=(phase+race)%parts.outfit.length,hair=(phase+gender)%parts.hair.length
     const active={...t,race,hair,outfit},bare=update(active,'hat',0)
     const {hat:ring,...dressed}=layers(active,...args)
     const {hat:empty,...plain}=layers(bare,...args)
     assertInk(ring)
     assert(!empty.some(Boolean))
     assert(!describe(bare).hat)
     assert.deepEqual(dressed,plain)
     assert.equal(!!dressed.wings,['RACE-05','RACE-06','RACE-10'].includes(parts.race[race][0]))
     assert(!ring.some((c,i)=>dressed.eyes[i]||dressed.mouth[i]))
     const worn=pixels(active,...args)
     const plainCell=pixels(bare,...args)
     assert(ring.some((c,i)=>worn[i]===c&&plainCell[i]!==c),'Hidden Halo on '+parts.race[race][1])
     haloCount++
   }
 }
 assert(patterns.size>1,'Wings should move during '+dir+(walk?' walk':' idle'))
}
const portraitFor=t=>portrait(t,slot.background,slot).pixels
const art=portraitFor(sample)
assert.notDeepEqual(art,portraitFor({...sample,hat:0}))
assert.notDeepEqual(art,portraitFor({...sample,race:0}))
assert.equal(wingCount,61*parts.gender.length)
assert.equal(haloCount,wingCount*parts.race.length)
console.log('PASS',wingCount,'Flugel poses,',haloCount,'Halo fits, independent layers, mirrored movement and exports')
