import assert from 'node:assert/strict'
import {layers,pixels,W,H,ground,races} from '../public/human.mjs'
import {describe,normalize,parts,update,dwarfPreset,redBeardPreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const flint=dwarfPreset(),red=redBeardPreset(),slot=tokenFor(1,6)
const humanSlot=tokenFor(1,0)
const recipe=describe(flint)
assert.deepEqual([slot.name,slot.race,slot.code],['Flint','Dwarf','RACE-07'])
assert(!slot.fixed&&races.find(r=>r.code===slot.code)?.inReview)
assert.deepEqual(recipe.race,{code:'RACE-07',name:'Dwarf'})
assert.deepEqual(recipe.hair,{code:'HAIR-09',name:'Full Beard'})
assert.deepEqual(describe(red).hair,recipe.hair)
assert.equal(describe(red).dye.code,'DYE-09')
for(const field of ['hair','race']){
 assert.deepEqual(update(flint,field,null),flint)
 assert.deepEqual(update(update(flint,field,0),field,recipe[field]),flint)
}
for(const t of [flint,red]){
 const {href,filename}=buildExport(t,'json','right',3,true,timing,{},slot)
 assert.match(filename,/^blockshire-dwarf-/)
 const saved=JSON.parse(decodeURIComponent(href.split(',')[1]))
 assert.deepEqual(describe(normalize(saved)),describe(t))
 assert.deepEqual(saved.sheet.cell,[W,H])
 assert.deepEqual(saved.sheet.anchor,[W/2,ground])
}

const poses=new Map()
for(const {dir,phase,walk} of layout(flint,timing).cells)
 poses.set([dir,phase,walk].join('/'),[dir,phase,walk])
assert.equal(poses.size,61)
const top=a=>Math.floor(a.findIndex(Boolean)/W)
const bottom=a=>Math.floor(a.findLastIndex(Boolean)/W)
// Swap the race on the same selection across every pose. Rotate pairings
// to cover all hairstyles and outfits per pose, including the bare core.
const variants=Math.max(parts.hair.length,parts.outfit.length,parts.hat.length)
let fits=0,comparisons=0
for(const gender of parts.gender.keys())for(const args of poses.values()){
 const [dir,phase,walk]=args
 const t={...flint,gender},human={...t,race:0}
 const raw=layers(t,...args)
 assert.deepEqual(raw,layers(human,...args))
 const regular=pixels(human,...args)
 const actual=frameFor(t,...args,slot)
 // Compare the final pixels against the original layers as well as Human.
 // This catches a rescale even if applied to both races by mistake.
 const composed=Array(W*H)
 for(const layer of Object.values(raw))layer.forEach((c,k)=>{if(c)composed[k]=c})
 assert.deepEqual(actual,composed)
 assert.deepEqual(actual,regular)
 assert.deepEqual(actual,pixels(describe(t),...args))
 assert.equal(actual.length,W*H)
 assert.equal(top(actual),top(regular),'Crown in '+args)
 assert.equal(bottom(actual),bottom(regular),'Foot contact in '+args)
 for(let i=0;i<variants;i++){
   // The first pair always exposes the face, hands and body with no gear.
   const look={...t,hair:(i+7)%parts.hair.length,outfit:i?1+(i-1+phase)%(parts.outfit.length-1):0,
     hat:i?(i+phase+gender)%parts.hat.length:0,skin:(i+gender)%parts.skin.length,
     eyes:i%parts.eyes.length,mouth:i%parts.mouth.length}
   const equivalent=update(look,'race','RACE-01')
   const label=[args,gender,look.hair,look.outfit,look.hat].join('/')
   assert.deepEqual(equivalent,{...look,race:0})
   assert.deepEqual(layers(look,...args),layers(equivalent,...args),'Layers '+label)
   assert.deepEqual(frameFor(look,...args,slot),frameFor(equivalent,...args,humanSlot),'Frame '+label)
   if(dir==='right'&&!walk&&phase===0){
     assert.deepEqual(layout(look,timing),layout(equivalent,timing),'Motion '+label)
     assert.deepEqual(portrait(look,slot.background,slot),portrait(equivalent,slot.background,humanSlot),'Portrait '+label)
   }
   comparisons++
 }
 const {hair,...base}=raw
 assert.equal(hair.length,W*H)
 assert(hair.some(Boolean))
 for(const k of Object.keys(hair))assert(k>=0&&k<W*H&&/^#[a-f0-9]{6}$/i.test(hair[k]))
 const {hair:tinted,...rest}=layers({...t,color:red.color},...args)
 assert.deepEqual(rest,base)
 // The crown and lower beard are tinted together. No separate beard slot.
 assert.notDeepEqual(hair,tinted)
 if(dir!=='back'){
   assert(hair.some((c,k)=>(k>>5)<top(base.eyes)&&c!==tinted[k]))
   assert(hair.some((c,k)=>(k>>5)>=bottom(base.face)&&c!==tinted[k]))
 }
 if(dir==='right'){
   const left=pixels(t,'left',phase,walk)
   for(let k=0;k<W*H;k++)assert.equal(left[k^(W-1)],actual[k])
 }
 for(const race of parts.race.keys()){
   const look={...t,race,skin:(phase+race)%parts.skin.length,hat:(phase+race)%parts.hat.length,
     outfit:(phase+gender+race)%parts.outfit.length}
   const bald=update(look,'hair','HAIR-08')
   assert.deepEqual(update(bald,'hair',recipe.hair),look)
   const {hair:active,...other}=layers(look,...args)
   const {hair:empty,...plain}=layers(bald,...args)
   assert.deepEqual(other,plain)
   assert(!empty.some(Boolean))
   if(look.hat!==1&&look.outfit!==5)assert.deepEqual(active,hair)
   if(race===flint.race){
     const fit=pixels({...look,race:0},...args)
     assert.deepEqual(pixels(look,...args),fit)
   }
   fits++
 }
}
// All mouths, including both small fangs, must show over the moustache
// in the final frame without modifying the underlying hair mask.
for(const args of poses.values()){
 if(args[0]==='back')continue
 const beard=layers(flint,...args).hair
 for(const [mouth,[code]] of parts.mouth.entries()){
   const t={...flint,mouth},cell=pixels(t,...args)
   const raw=layers(t,...args)
   assert.deepEqual(raw.hair,beard)
   const lip=raw.mouth
   assert(lip.some(Boolean)&&lip.every((c,k)=>cell[k]===c),'Beard hides '+code+' in '+args)
 }
 for(const [eyes,[code]] of parts.eyes.entries()){
   const {hair,eyes:eyeLayer}=layers({...flint,eyes},...args)
   assert(!eyeLayer.some((c,k)=>hair[k]),'Beard covers '+code+' in '+args)
 }
}
const art=t=>portrait(t,slot.background,slot).pixels
const image=art(flint)
assert.deepEqual(portrait(flint,slot.background,slot),portrait({...flint,race:0},slot.background,humanSlot))
for(const changes of [{hair:7},{color:red.color}]){
 assert.notDeepEqual(image,art({...flint,...changes}))
}
assert.equal(fits,poses.size*parts.gender.length*parts.race.length)
assert.equal(comparisons,poses.size*parts.gender.length*variants)
console.log('PASS',fits,'Full Beard fits,',comparisons,'Human/Dwarf comparisons, dyed hair, mirrored poses and exports')
