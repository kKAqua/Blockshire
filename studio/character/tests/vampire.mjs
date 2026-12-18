import assert from 'node:assert/strict'
import {layers,pixels,W,H,races} from '../public/human.mjs'
import {describe,normalize,parts,update,vampirePreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const sample=vampirePreset(),slot=tokenFor(1,5)
assert.deepEqual([slot.name,slot.race,slot.code],['Nyx','Vampire','RACE-06'])
assert(!slot.fixed&&races.find(r=>r.code===slot.code)?.inReview)
const recipe=describe(sample)
assert.deepEqual(recipe.race,{code:'RACE-06',name:'Vampire'})
assert.deepEqual(recipe.mouth,{code:'MOUTH-08',name:'Twin Fangs'})
assert.deepEqual(recipe.outfit,{code:'OUTFIT-08',name:'High Collar Cloak'})
assert.deepEqual(describe(normalize(recipe)),recipe)
for(const k of ['race','mouth'])assert.deepEqual(update(sample,k,null),sample)
const {href,filename}=buildExport(sample,'json','right',3,true,timing,{},slot)
assert.match(filename,/^blockshire-vampire-/)
const exported=JSON.parse(decodeURIComponent(href.split(',')[1]))
assert.deepEqual(describe(normalize(exported)),recipe)
assert.deepEqual(exported.sheet.cell,[W,H])
const poses=new Map()
for(const {dir,phase,walk} of layout(sample,timing).cells){
 poses.set([dir,phase,walk].join('/'),[dir,phase,walk])
}
assert.equal(poses.size,61)

function ink(layer,visible=true){
 assert.equal(layer.length,W*H)
 assert.equal(layer.some(Boolean),visible)
 for(const i of Object.keys(layer))assert(i>=0&&i<W*H&&/^#[a-f0-9]{6}$/i.test(layer[i]))
}
const channels=c=>c.slice(1).match(/../g).map(x=>parseInt(x,16))
const ivory=c=>Math.min(...channels(c))>=200
const scarlet=c=>{
 const [r,g,b]=channels(c)
 return r>110&&r>g*2&&r>b*1.4
}
let count=0
for(const gender of parts.gender.keys())for(const args of poses.values()){
 const [dir,phase]=args,t={...sample,gender}
 const {wings,...base}=layers(t,...args)
 const {mouth,outfit,eyes}=base
 const cell=frameFor(t,...args,slot)
 assert.deepEqual(cell,pixels(t,...args))
 assert.deepEqual(base,layers(update(t,'race','RACE-01'),...args))
 // Wings are the only addition to Human, even with headwear.
 for(const hat of [3,4]){
   const {wings:bat,...rest}=layers({...t,hat},...args)
   assert.deepEqual(rest,layers({...t,hat,race:0},...args))
   assert.deepEqual(bat,wings)
 }
 ink(wings)
 ink(outfit)
 ink(mouth,dir!=='back')
 assert(wings.some((c,k)=>cell[k]===c),'Hidden wings in '+args)
 if(dir==='back'||dir==='front'){
   for(const half of [0,1])assert(wings.some((c,k)=>Math.floor(k%W/(W/2))===half&&cell[k]===c))
 }
 const alternate=layers({...t,hair:(phase+2)%parts.hair.length,hat:phase%parts.hat.length,
   outfit:phase%parts.outfit.length},...args)
 assert.deepEqual(alternate.wings,wings)
 assert(!('ears' in alternate))
 if(dir==='back'){
   // All body pixels below the jaw must be hidden, even on a lifted stride.
   const neck=(base.body.findIndex(Boolean)>>5)+1
   base.body.forEach((c,k)=>{
     if((k>>5)>=neck&&!base.face[k])assert(outfit[k], 'Uncovered back at '+k+' in '+args)
   })
 }
 assert(!outfit.some((c,k)=>eyes[k]||mouth[k]))
 if(dir!=='back'){
   // Both fangs must read as separated highlights in front, even
   // when the head dips toward the high collar.
   const teeth=mouth.flatMap((c,k)=>ivory(c)&&cell[k]===c?[k%W]:[])
   assert.equal(teeth.length,2,'Occluded fang in '+args)
   assert.equal(teeth[1]-teeth[0],3)
   assert(outfit.some((c,k)=>scarlet(c)&&cell[k]===c),'Red lining hidden in '+args)
 }
 assert(outfit.some((c,k)=>Math.max(...channels(c))<64&&cell[k]===c),'Missing dark shell')
 if(dir==='right'){
   const left=pixels(t,'left',phase,args[2])
   for(let k=0;k<W*H;k++)assert.equal(left[k^(W-1)],cell[k])
 }
 for(const race of parts.race.keys()){
   const fit={...t,race,hair:(phase+race)%parts.hair.length,skin:(phase+gender+race)%parts.skin.length,
     hat:(phase+race)%parts.hat.length,eyes:(phase+gender)%parts.eyes.length}
   const off=update(fit,'outfit','OUTFIT-00')
   assert(!describe(off).outfit)
   assert.deepEqual(update(off,'outfit',recipe.outfit),fit)
   const {outfit:cloak,...dressed}=layers(fit,...args)
   const {outfit:empty,...plain}=layers(off,...args)
   assert(!empty.some(Boolean))
   assert.deepEqual(dressed,plain)
   assert.deepEqual(cloak,outfit)
   const flat=layers(update(fit,'mouth','MOUTH-01'),...args).mouth
   if(dir!=='back'){
     const lip=flat.findIndex(Boolean)
     const corner=lip-W-1
     assert.equal(dressed.mouth.filter(Boolean).length,6)
     assert.deepEqual(dressed.mouth.slice(corner,corner+4),Array(4).fill(flat[lip]))
     assert([lip-1,lip+2].every(k=>ivory(dressed.mouth[k])))
     assert(!dressed.mouth.some((c,k)=>dressed.eyes[k]))
   }else assert.deepEqual(dressed.mouth,flat)
   const smile=update(fit,'mouth','MOUTH-07')
   assert.deepEqual(update(smile,'mouth',recipe.mouth),fit)
   const {mouth:other,...rest}=layers(smile,...args)
   const {mouth:original,...unchanged}=dressed
   assert.deepEqual(rest,{...unchanged,outfit:cloak})
   if(dir!=='back')assert.notDeepEqual(other,original)
   count++
 }
}
const art=t=>portrait(t,slot.background,slot).pixels
for(const [key,id] of [['race',0],['mouth',6],['outfit',0]]){
 assert.notDeepEqual(art(sample),art(update(sample,key,id)))
}
assert.equal(count,poses.size*parts.gender.length*parts.race.length)
console.log('PASS',count,'Vampire, Twin Fangs and High Collar Cloak fits, mirrored poses and portraits')
