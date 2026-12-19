import assert from 'node:assert/strict'
import {layers,pixels,W,H,ground,races} from '../public/human.mjs'
import {describe,normalize,parts,update,maridianPreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const marina=maridianPreset(),slot=tokenFor(1,7),recipe=describe(marina)
assert.deepEqual([slot.name,slot.race,slot.code],['Marina','Maridian','RACE-08'])
assert(!slot.fixed&&races.find(r=>r.code===slot.code)?.inReview)
assert.deepEqual([marina.race,marina.hair,marina.outfit],[8,9,9])
assert.deepEqual(recipe.race,{code:'RACE-08',name:'Maridian'})
assert.deepEqual(recipe.hair,{code:'HAIR-10',name:'Long Curls'})
assert.deepEqual(recipe.outfit,{code:'OUTFIT-09',name:'Shell Bikini'})
for(const key of ['race','hair']){
 assert.deepEqual(update(marina,key,null),marina)
 assert.deepEqual(update(update(marina,key,0),key,recipe[key].code),marina)
}
const {href,filename}=buildExport(marina,'json','right',3,true,timing,{},slot)
assert.match(filename,/^blockshire-maridian-/)
const saved=JSON.parse(decodeURIComponent(href.split(',')[1]))
assert.deepEqual(describe(normalize(saved)),recipe)
assert.deepEqual(saved.sheet.cell,[W,H])
assert.deepEqual(saved.sheet.anchor,[W/2,ground])
const poses=new Map()
for(const {dir,phase,walk} of layout(marina,timing).cells)
 poses.set([dir,phase,walk].join('/'),[dir,phase,walk])
assert.equal(poses.size,61)
function ink(layer){
 assert.equal(layer.length,W*H)
 assert(layer.some(Boolean))
 for(const k of Object.keys(layer))assert(k>=0&&k<W*H&&/^#[a-f0-9]{6}$/i.test(layer[k]))
}
function mirror(right,left){
 for(let k=0;k<W*H;k++)assert.equal(right[k],left[k^(W-1)])
}
let count=0
for(const gender of parts.gender.keys())for(const args of poses.values()){
 const [dir,phase,walk]=args,t={...marina,gender}
 const raw=layers(t,...args)
 const {fins,...withoutFins}=raw
 const frame=frameFor(t,...args,slot)
 // A race swap only removes the fin ears, including during a stride.
 assert.deepEqual(withoutFins,layers({...t,race:0},...args))
 assert.deepEqual(frame,pixels(describe(t),...args))
 ink(fins)
 assert(fins.every((c,k)=>c===frame[k]&&!raw.eyes[k]&&!raw.mouth[k]&&!raw.body[k]))
 if(dir==='front'||dir==='back'){
   assert(fins.some((c,k)=>k%W<W/2))
   assert(fins.some((c,k)=>k%W>=W/2))
 }
 if(dir==='right'){
   const left=layers(t,'left',phase,walk)
   for(const k of ['fins','hair','hairBack','outfit'])mirror(raw[k],left[k])
   mirror(frame,pixels(t,'left',phase,walk))
 }
 const {hair,hairBack,...untinted}=raw
 ink(hair)
 if(dir!=='back')ink(hairBack)
 const {hair:colored,hairBack:rear,...tinted}=layers(update(t,'color','#49a6b4'),...args)
 assert.deepEqual(tinted,untinted)
 assert.notDeepEqual(colored,hair)
 if(hairBack.some(Boolean))assert.notDeepEqual(rear,hairBack)
 const {outfit,...core}=raw
 ink(outfit)
 const {outfit:blue,...original}=layers(update(t,'outfit','OUTFIT-07'),...args)
 assert.deepEqual(core,original)
 // The bottom four rows are the original Moon Silk mini skirt. Its pleats
 // and cutouts must follow exactly the same swing and hand positions.
 const hem=Math.floor(blue.findLastIndex(Boolean)/W)
 const waist=(hem-3)*W
 for(let k=waist;k<W*H;k++)assert.equal(!!outfit[k],!!blue[k],'Hem at '+k+' in '+args)
 assert.notDeepEqual(outfit.slice(waist),blue.slice(waist))
 if(dir!=='back')assert.notDeepEqual(outfit.slice(0,waist),blue.slice(0,waist))
 assert(!outfit.some((c,k)=>raw.face[k]||raw.eyes[k]||raw.mouth[k]))
 const other={...t,hat:phase%parts.hat.length,hair:(phase+gender+1)%parts.hair.length,
   outfit:(phase+gender)%parts.outfit.length}
 assert.deepEqual(layers(other,...args).fins,fins)
 for(const race of parts.race.keys()){
   const fit={...t,race,hat:(race+phase)%parts.hat.length,skin:(race+gender)%parts.skin.length}
   const off=update(fit,'outfit','OUTFIT-00')
   assert(!describe(off).outfit)
   assert.deepEqual(update(off,'outfit',recipe.outfit),fit)
   const {outfit:worn,...dressed}=layers(fit,...args)
   const {outfit:empty,...bare}=layers(off,...args)
   assert.deepEqual(worn,outfit)
   assert(!empty.some(Boolean))
   assert.deepEqual(dressed,bare)
   assert.equal(!!dressed.fins,race===marina.race)
   if(fit.hat!==1)assert.deepEqual(dressed.hair,hair)
   assert.deepEqual(dressed.hairBack,hairBack)
   count++
 }
}
for(const [field,value] of [['hair',6],['race',0],['outfit',7]]){
 const image=t=>portrait(t,slot.background,slot).pixels
 assert.notDeepEqual(image(marina),image(update(marina,field,value)))
}
assert.equal(count,poses.size*parts.gender.length*parts.race.length)
console.log('PASS',count,'Maridian and shared fits, mirrored fins, dyed Long Curls, Shell Bikini skirt and exports')
