import assert from 'node:assert/strict'
import {dirs,layers,pixels,W,H} from '../public/human.mjs'
import {drakariPreset,normalize,describe,parts,update} from '../public/model.mjs'
import {generations,tokenFor} from '../public/generations.mjs'
import {frameFor} from '../public/export.mjs'

const kael=drakariPreset()
const previous=update(kael,'outfit','OUTFIT-02')
assert.equal(describe(normalize(describe(previous))).outfit.name,'Overalls')
assert.deepEqual(update(previous,'outfit','OUTFIT-06'),kael)
assert.deepEqual(describe(kael).outfit,{code:'OUTFIT-06',name:'Dragonscale Armor'})
const slots=parts.race.map(([code])=>generations[0].tokens.find(t=>t.code===code))
assert(slots.every(t=>t&&!t.fixed))
const zero=tokenFor(1,10)
assert(zero.fixed)
let count=0
for(const gender of parts.gender.keys())for(const dir of dirs)for(const walk of [false,true]){
 for(let i=0;i<(walk?8:dir==='back'?2:9);i++){
   const args=[dir,i,walk]
   const ref=layers({...kael,gender},...args).outfit
   assert.equal(ref.length,W*H)
   assert(ref.includes('#ffda80'))
   for(const k of Object.keys(ref)){
     assert(k>=0&&k<W*H&&/^#[a-f0-9]{6}$/i.test(ref[k]))
   }
   for(const race of parts.race.keys()){
     const t={...kael,gender,race,hair:i%parts.hair.length,skin:i%parts.skin.length,hat:i%parts.hat.length}
     const off=update(t,'outfit','OUTFIT-00')
     assert(!describe(off).outfit)
     assert.deepEqual(update(off,'outfit','OUTFIT-06'),t)
     const {outfit,...rest}=layers(t,...args)
     const {outfit:empty,...base}=layers(off,...args)
     assert.deepEqual(rest,base)
     assert(!empty.some(Boolean))
     assert.deepEqual(outfit,ref)
     assert(!outfit.some((v,k)=>base.face[k]))
     assert.deepEqual(frameFor(t,...args,slots[race]),pixels(t,...args))
     count++
   }
   assert.deepEqual(frameFor(kael,...args,zero),frameFor(previous,...args,zero))
 }
}
console.log('PASS',count,'Dragonscale Armor poses, equip/remove, race isolation, exports and fixed Zero')
