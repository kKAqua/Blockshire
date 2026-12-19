import assert from 'node:assert/strict'
import {layers,pixels,W,H,ground,races,dirs} from '../public/human.mjs'
import {describe,normalize,parts,update,floralisPreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const flora=floralisPreset(),slot=tokenFor(1,9),recipe=describe(flora)
assert.deepEqual([slot.name,slot.race,slot.code],['Flora','Floralis','RACE-10'])
assert(!slot.fixed&&races.find(r=>r.code===slot.code)?.inReview)
assert.deepEqual([flora.race,flora.outfit,flora.hat],[10,10,5])
assert.deepEqual(recipe.race,{code:slot.code,name:slot.race})
assert.deepEqual(recipe.outfit,{code:'OUTFIT-10',name:'Leaf Dress'})
assert.deepEqual(recipe.hat,{code:'HAT-05',name:'Flower Crown'})
assert.deepEqual(update(flora,'race',null),flora)
const human=update(flora,'race','RACE-01')
assert.deepEqual(update(human,'race',slot.code),flora)
assert.deepEqual(layout(flora,timing),layout(human,timing))
for(const key of ['gender','skin','hair','dye','eyes','mouth','iris','outfit','hat']){
 for(const [index,[code]] of parts[key].entries()){
   const trial=update(flora,key,code)
   assert.equal(trial[key],index,code)
   assert.deepEqual(describe(trial).race,recipe.race)
   assert.deepEqual(describe(normalize(describe(trial))),describe(trial))
   if(index===0&&(key==='outfit'||key==='hat'))assert(!describe(trial)[key])
   else assert.equal(describe(trial)[key].code,code)
 }
}
const {href,filename}=buildExport(flora,'json','right',3,true,timing,{},slot)
assert.match(filename,/^blockshire-floralis-/)
const saved=JSON.parse(decodeURIComponent(href.split(',')[1]))
assert.deepEqual(describe(normalize(saved)),recipe)
assert.deepEqual(saved.sheet.cell,[W,H])
assert.deepEqual(saved.sheet.anchor,[W/2,ground])
function ink(layer){
 assert.equal(layer.length,W*H)
 assert(layer.some(Boolean))
 for(const i of Object.keys(layer))assert(i>=0&&i<W*H&&/^#[0-9a-f]{6}$/i.test(layer[i]))
}
function mirror(right,left){
 for(let i=0;i<W*H;i++)assert.equal(right[i],left[i^(W-1)])
}

let poses=0,fits=0
for(const gender of parts.gender.keys())for(const dir of dirs)for(const walk of [false,true]){
 const patterns=new Set()
 for(let phase=0;phase<(walk?8:dir==='back'?2:9);phase++){
   const args=[dir,phase,walk],t={...flora,gender}
   const {wings,...base}=layers(t,...args)
   const cell=frameFor(t,...args,slot)
   assert.deepEqual(base,layers({...t,race:0},...args))
   assert.deepEqual(cell,pixels(describe(t),...args))
   for(const part of [wings,base.hat,base.outfit])ink(part)
   const plain=pixels({...t,race:0},...args)
   const visible=(color,k)=>cell[k]===color&&plain[k]!==color
   assert(wings.some(visible),'Invisible fairy wings in '+args)
   if(dir==='front'||dir==='back'){
     for(const half of [0,1])assert(wings.some((c,k)=>visible(c,k)&&Math.floor(k%W/(W/2))===half))
   }
   patterns.add(Object.keys(wings).join(','))
   if(dir==='right'){
     const left=layers(t,'left',phase,walk)
     mirror(wings,left.wings)
     for(const key of ['outfit','hat'])mirror(base[key],left[key])
     mirror(cell,pixels(t,'left',phase,walk))
   }
   // Changing from the fitted Maid Dress may only change the outfit layer.
   const {outfit:leaves,...rest}=base
   const {outfit:maid,...fromMaid}=layers({...t,outfit:1},...args)
   assert.deepEqual(fromMaid,{wings,...rest})
   assert.deepEqual(Object.keys(leaves),Object.keys(maid),'Maid Dress mask changed at '+args)
   assert.notDeepEqual(leaves,maid)
   assert(!leaves.some((c,k)=>base.eyes[k]||base.mouth[k]))
   for(const race of parts.race.keys()){
     const alt={...t,hair:race%parts.hair.length,skin:(phase+race)%parts.skin.length,
       eyes:race%parts.eyes.length,mouth:race%parts.mouth.length,iris:race%parts.iris.length,
       dye:race%parts.dye.length,color:phase%2?'#49a6b4':null}
     const swapped={...alt,hat:(phase+race)%parts.hat.length,outfit:(phase+race)%parts.outfit.length}
     assert.deepEqual(layers(swapped,...args).wings,wings)
     // Test both removable items across races and poses without touching the core.
     const look={...alt,race}
     const {outfit,hat,...core}=layers(look,...args)
     const {outfit:none,hat:empty,...bare}=layers({...look,outfit:0,hat:0},...args)
     assert(!none.some(Boolean)&&!empty.some(Boolean))
     assert.deepEqual(core,bare)
     assert.deepEqual(outfit,leaves)
     ink(hat)
     assert(!hat.some((c,k)=>core.eyes[k]||core.mouth[k]),'Crown over face on '+parts.race[race][1]+' '+args)
     const worn=pixels(look,...args)
     assert(hat.some((c,k)=>c===worn[k]),'Hidden crown on '+parts.race[race][1]+' '+args)
     fits++
   }
   poses++
 }
 assert(patterns.size>1,'Static fairy wings on '+dir+(walk?' walk':' idle'))
}
const art=t=>portrait(t,slot.background,slot).pixels
for(const key of ['race','outfit','hat'])assert.notDeepEqual(art(flora),art(update(flora,key,0)))
assert.equal(poses,61*parts.gender.length)
assert.equal(fits,poses*parts.race.length)
console.log('PASS',poses,'Floralis poses,',fits,'shared fits, wings, Leaf Dress, Flower Crown and exports')
