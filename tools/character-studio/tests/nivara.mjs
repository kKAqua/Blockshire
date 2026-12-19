import assert from 'node:assert/strict'
import {layers,pixels,W,H,ground,races,dirs,palettes} from '../public/human.mjs'
import {describe,normalize,parts,update,nivaraPreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const yuki=nivaraPreset(),slot=tokenFor(1,11),recipe=describe(yuki)
assert.deepEqual([slot.name,slot.race,slot.code],['Yuki','Nivara','RACE-12'])
assert(!slot.fixed&&races.find(r=>r.code===slot.code)?.inReview)
assert.deepEqual([yuki.race,yuki.gender,yuki.hair,yuki.outfit,yuki.hat],[11,1,10,11,2])
assert.deepEqual(recipe.race,{code:slot.code,name:slot.race})
assert.deepEqual(recipe.hair,{code:'HAIR-11',name:'Short Curls'})
assert.deepEqual(recipe.outfit,{code:'OUTFIT-11',name:'Snow Robe'})
assert.deepEqual(recipe.hat,{code:'HAT-02',name:'Snowflake'})
assert.deepEqual([recipe.dye.name,recipe.iris.name],['Frost','Sapphire'])
const human=update(yuki,'race','RACE-01')
assert.deepEqual(update(human,'race',slot.code),yuki)
assert.deepEqual(layout(yuki,timing),layout(human,timing))
for(const key of ['race','gender','skin','hair','dye','eyes','mouth','iris','outfit','hat']){
 assert.deepEqual(update(yuki,key,null),yuki)
 for(const [index,[code]] of parts[key].entries()){
   const trial=update(yuki,key,code)
   assert.equal(trial[key],index,code)
   if(key!=='race')assert.deepEqual(describe(trial).race,recipe.race)
   assert.deepEqual(describe(normalize(describe(trial))),describe(trial))
   if(index===0&&(key==='outfit'||key==='hat'))assert(!describe(trial)[key])
   else assert.equal(describe(trial)[key].code,code)
 }
}
const {href,filename}=buildExport(yuki,'json','right',3,true,timing,{},slot)
assert.match(filename,/^blockshire-nivara-/)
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
 const offsets=new Set(),positions=new Set()
 for(let phase=0;phase<(walk?8:dir==='back'?2:9);phase++){
   const args=[dir,phase,walk],t={...yuki,gender},raw=layers(t,...args)
   const {ears,hat,...base}=raw
   const {hat:humanHat,...reference}=layers({...t,race:0},...args)
   assert.deepEqual(base,reference)
   assert(humanHat.some(Boolean))
   const frame=frameFor(t,...args,slot)
   assert.deepEqual(frame,pixels(describe(t),...args))
   for(const part of [ears,hat,base.hair,base.outfit])ink(part)
   // Original Yuki's outlined ear has 34 pixels. Only the near ear shows in profile.
   const pair=dir==='front'||dir==='back'
   assert.equal(ears.filter(Boolean).length,pair?68:34)
   const visible=(c,k)=>frame[k]===c&&palettes.skin[t.skin].includes(c)
   assert(ears.some(visible),'Hidden ears in '+args)
   if(pair)for(const half of [0,1])assert(ears.some((c,k)=>visible(c,k)&&Math.floor(k%W/(W/2))===half))
   assert(!ears.some((c,k)=>base.eyes[k]||base.mouth[k]))
   assert(!base.outfit.some((c,k)=>base.eyes[k]||base.mouth[k]))
   const origin=ears.findIndex(Boolean)
   positions.add(origin)
   offsets.add(origin-base.face.findIndex(Boolean))
   if(dir==='right'){
     const left=layers(t,'left',phase,walk)
     for(const k of ['ears','hair','outfit','hat'])mirror(raw[k],left[k])
     mirror(frame,pixels(t,'left',phase,walk))
   }
   const {hair,...original}=raw
   const {hair:dyed,...after}=layers(update(t,'color','#49a6b4'),...args)
   assert.deepEqual(after,original)
   assert.deepEqual(Object.keys(hair),Object.keys(dyed))
   assert.notDeepEqual(hair,dyed)
   for(const race of parts.race.keys()){
     const skin=(phase+race)%parts.skin.length
     const swapped={...t,hair:race%parts.hair.length,skin,eyes:race%parts.eyes.length,
       mouth:race%parts.mouth.length,iris:race%parts.iris.length,dye:race%parts.dye.length,
       color:phase%2?'#49a6b4':null,hat:(phase+race)%parts.hat.length,outfit:(phase+race)%parts.outfit.length}
     const {ears:changed,hat:pin,...other}=layers(swapped,...args)
     const {hat:plainPin,...plain}=layers({...swapped,race:0},...args)
     assert.deepEqual(other,plain)
     assert.equal(pin.some(Boolean),plainPin.some(Boolean))
     assert.deepEqual(Object.keys(changed),Object.keys(ears))
     for(const shade of palettes.skin[skin].slice(0,3))assert(changed.includes(shade))
     if(skin===t.skin)assert.deepEqual(changed,ears)
     else assert.notDeepEqual(changed,ears)
     // Short Curls and Snow Robe are independently usable on any editable race.
     const look={...t,race,skin,hat:swapped.hat}
     const {outfit,...equipped}=layers(look,...args)
     const {outfit:empty,...bare}=layers({...look,outfit:0},...args)
     assert.deepEqual(equipped,bare)
     assert(!empty.some(Boolean))
     assert.deepEqual(outfit,base.outfit)
     if(look.hat!==1)assert.deepEqual(equipped.hair,hair)
     else ink(equipped.hair)
     fits++
   }
   poses++
 }
 assert.equal(offsets.size,1,'Ear drift relative to the face on '+dir)
 assert(positions.size>1,'Static ears on '+dir+(walk?' walk':' idle'))
}
const art=t=>portrait(t,slot.background,slot).pixels
for(const key of ['race','hair','outfit','hat'])assert.notDeepEqual(art(yuki),art(update(yuki,key,0)))
assert.equal(poses,61*parts.gender.length)
assert.equal(fits,poses*parts.race.length)
console.log('PASS',poses,'Nivara poses,',fits,'shared fits, Human anchors, ear tint, Short Curls, Snow Robe and exports')
