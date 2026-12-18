import assert from 'node:assert/strict'
import {dirs,layers,pixels,W,H} from '../public/human.mjs'
import {drakariPreset,normalize,describe,parts,update} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {frameFor} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'

const t=drakariPreset(),token=tokenFor(1,2)
assert.deepEqual(normalize(describe(t)),t)
assert.deepEqual(parts.race.map(([id])=>id),['RACE-01','RACE-02','RACE-13','RACE-03','RACE-04','RACE-05','RACE-06','RACE-07','RACE-08','RACE-09','RACE-10','RACE-12'])
assert.equal(describe(t).race.code,token.code)
assert.equal(describe(t).skin.code,'SKIN-06')
assert.equal(token.fixed,undefined)
let checked=0
for(const gender of parts.gender.keys())for(const d of dirs)for(const walk of [false,true]){
 const tip=new Set()
 for(let i=0;i<(walk?8:d==='back'?2:9);i++){
   const a=[d,i,walk]
   const recipe={...t,gender}
   const human=update(recipe,'race','RACE-01')
   assert.deepEqual(update(human,'race','RACE-03'),recipe)
   const {tail,horns,...other}=layers(recipe,...a)
   assert.deepEqual(other,layers(human,...a))
   const cell=frameFor(recipe,...a,token)
   assert.deepEqual(cell,pixels(recipe,...a))
   assert.equal(cell.length,W*H)
   for(const layer of [tail,horns]){
     assert(layer.some(Boolean))
     assert(Object.keys(layer).every(k=>k>=0&&k<W*H&&/^#[a-f0-9]{6}$/i.test(layer[k])))
   }
   const end=tail.indexOf('#ffce69')
   assert(end>=0&&cell[end]===tail[end])
   tip.add(end)
   assert(!horns.some((v,k)=>other.eyes[k]||other.mouth[k]))
   if(d==='right'){
     const mirror=pixels(recipe,'left',i,walk)
     cell.forEach((c,k)=>assert.equal(mirror[k^31],c))
   }
   // Race features survive a new wardrobe, hair or hat.
   for(const hair of parts.hair.keys()){
     const alternate={...recipe,hair,hat:(i+hair)%parts.hat.length,outfit:(i+hair)%parts.outfit.length}
     const pose=layers(alternate,...a)
     assert.deepEqual(pose.horns,horns)
     assert.deepEqual(pose.tail,tail)
     assert.equal(Object.keys(pose).at(-1),'horns')
     assert.equal(Object.keys(pose)[d==='back'?Object.keys(pose).length-2:0],'tail')
   }
   checked++
 }
 assert(tip.size>1,d+' tail must move')
}
const art=portrait(t,token.background,token)
assert(art.pixels.includes('#ffce69')&&art.pixels.includes('#ff9466'))
assert(art.pixels.includes('#dd5b52'))
assert(art.pixels.slice(0,art.size*2).every(c=>c===token.background))
console.log('PASS',checked,'Drakari poses, rig, swapped layers, tail, portrait and mirror')
