import assert from 'node:assert/strict'
import {dirs,layers,pixels,W,H} from '../public/human.mjs'
import {voidPreset,describe,normalize,update,parts} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {frameFor} from '../public/export.mjs'

const v=voidPreset(),core=update(v,'outfit',0),slot=tokenFor(1,12)
const recipe=describe(v)
assert.deepEqual(normalize(recipe),v)
assert.deepEqual([recipe.race.code,recipe.gender.code,recipe.skin.code,recipe.hair.code,recipe.eyes.code,recipe.outfit.code],
 ['RACE-13','GENDER-03','SKIN-05','HAIR-08','EYES-05','OUTFIT-05'])
assert(!slot.fixed&&tokenFor(1,10).fixed)
assert(!describe(core).outfit)
assert.deepEqual(update(core,'outfit',recipe.outfit),v)
for(const k of ['gender','skin','hair','eyes','mouth','iris','dye']){
 assert.deepEqual(update(v,k,null),v)
 assert.notDeepEqual(update(v,k,v[k]?0:1),v)
}
let count=0
for(const d of dirs)for(const walk of [false,true]){
 for(let i=0;i<(walk?8:d==='back'?2:9);i++){
   const render=t=>pixels(t,d,i,walk)
   const bare=layers(core,d,i,walk),clothed=layers(v,d,i,walk)
   assert(!bare.hair.some(Boolean)&&!bare.outfit.some(Boolean))
   assert(bare.face.includes('#000000')&&bare.body.includes('#000000'))
   assert.deepEqual(bare.body,clothed.body)
   assert.deepEqual(bare.face,clothed.face)
   assert.equal(bare.eyes.some(Boolean),d!=='back')
   const actor=render(v)
   assert.equal(actor.length,W*H)
   assert.deepEqual(frameFor(v,d,i,walk,slot),actor)
   assert.notDeepEqual(render(core),actor)
   assert.deepEqual(render({...v,color:'#29aac3'}),actor)
   assert.deepEqual(render({...core,dye:5}),render(core))
   bare.eyes.forEach((c,k)=>assert.equal(actor[k],c))
   if(d!=='back')assert.notDeepEqual(render({...v,iris:3}),actor)
   for(const outfit of parts.outfit.keys()){
     const t={...v,outfit}
     assert.deepEqual(render(t),render({...t,race:0,gender:0}))
   }
   for(const race of parts.race.keys())for(const gender of parts.gender.keys()){
     const t={...v,race,gender}
     assert.deepEqual(render(update(t,'outfit',0)),render({...core,race,gender}))
   }
   count++
 }
}
console.log('PASS',count,'Void poses, interchangeable traits, neutral fit and eye visibility')
