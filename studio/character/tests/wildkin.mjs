import assert from 'node:assert/strict'
import {layers,pixels,W,H,ground,races,dirs} from '../public/human.mjs'
import {describe,normalize,parts,update,wildkinPreset} from '../public/model.mjs'
import {tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import {portrait} from '../public/snapshot.mjs'
import timing from '../public/host.json' with {type:'json'}

const wolf=wildkinPreset(),slot=tokenFor(1,8),recipe=describe(wolf)
assert.deepEqual([slot.name,slot.race,slot.code],['Fenrir','Wildkin','RACE-09'])
assert(!slot.fixed&&races.find(r=>r.code===slot.code)?.inReview)
assert.deepEqual(recipe.race,{code:slot.code,name:slot.race})
assert.equal(wolf.race,9)
assert.deepEqual(update(wolf,'race',null),wolf)
const human=update(wolf,'race','RACE-01')
assert.deepEqual(update(human,'race',slot.code),wolf)
for(const key of ['gender','skin','hair','dye','eyes','mouth','iris','outfit','hat']){
 for(const [index,[id]] of parts[key].entries()){
   const trial=update(wolf,key,id)
   assert.equal(trial[key],index,id)
   assert.deepEqual(describe(trial).race,recipe.race)
   assert.deepEqual(describe(normalize(describe(trial))),describe(trial))
   if(index===0&&(key==='outfit'||key==='hat'))assert(!describe(trial)[key])
   else assert.equal(describe(trial)[key].code,id)
 }
}
const {href,filename}=buildExport(wolf,'json','right',3,true,timing,{},slot)
assert.match(filename,/^blockshire-wildkin-/)
const saved=JSON.parse(decodeURIComponent(href.split(',')[1]))
assert.deepEqual(describe(normalize(saved)),recipe)
assert.deepEqual(saved.sheet.cell,[W,H])
assert.deepEqual(saved.sheet.anchor,[W/2,ground])
assert.deepEqual(layout(wolf,timing),layout(human,timing))
function ink(layer){
 assert.equal(layer.length,W*H)
 assert(layer.some(Boolean))
 for(const i of Object.keys(layer))assert(i>=0&&i<W*H&&/^#[a-f0-9]{6}$/i.test(layer[i]))
}
function mirrored(right,left){
 for(let i=0;i<W*H;i++)assert.equal(right[i],left[i^(W-1)])
}
let poses=0,comparisons=0
const variants=Math.max(parts.hair.length,parts.outfit.length,parts.dye.length)
for(const gender of parts.gender.keys())for(const dir of dirs)for(const walk of [false,true]){
 const tips=new Set(),swing=new Set()
 for(let phase=0;phase<(walk?8:dir==='back'?2:9);phase++){
   const args=[dir,phase,walk],t={...wolf,gender}
   const raw=layers(t,...args),{wolfEars,tail}=raw
   const frame=frameFor(t,...args,slot)
   assert.deepEqual(frame,pixels(describe(t),...args))
   ink(wolfEars)
   ink(tail)
   // Original Fenrir colors belong to the race, independently of the hair dye.
   assert.equal(wolfEars.filter(Boolean).length,2*48)
   assert.equal(tail.filter(Boolean).length,82)
   assert.equal(wolfEars.includes('#ce8493'),dir!=='back')
   assert(tail.includes('#e4d6dc'))
   // The tip moves in world space, with a slight lag relative to the hips.
   const tip=tail.indexOf('#e4d6dc')
   tips.add(tip)
   swing.add(tip-W*Math.floor(raw.body.findIndex(Boolean)/W))
   assert(!wolfEars.some((c,k)=>raw.eyes[k]||raw.mouth[k]||raw.body[k]))
   assert(tail.some((c,k)=>raw.body[k]),'Detached tail '+args)
   assert(tail.some((c,k)=>c!=='#110916'&&frame[k]===c),'Invisible tail '+args)
   if(dir==='front'||dir==='back'){
     for(const half of [0,1])assert(wolfEars.some((c,k)=>c!=='#110916'&&Math.floor(k%W/(W/2))===half&&frame[k]===c))
   }
   if(dir==='right'){
     const left=layers(t,'left',phase,walk)
     mirrored(wolfEars,left.wolfEars)
     mirrored(tail,left.tail)
     mirrored(frame,pixels(t,'left',phase,walk))
   }
   for(let i=0;i<variants;i++){
     const look={...t,hair:i%parts.hair.length,hat:(i+phase)%parts.hat.length,
       outfit:(i+phase)%parts.outfit.length,skin:i%parts.skin.length,eyes:(Math.floor(i/parts.hat.length)+phase+gender)%parts.eyes.length,
       mouth:i%parts.mouth.length,iris:i%parts.iris.length,dye:i%parts.dye.length,color:phase%2?'#79b6ab':null}
     const result=layers(look,...args)
     const {wolfEars:ears,tail:plume,hat,...body}=result
     const {hat:humanHat,...base}=layers({...look,race:0},...args)
     // Headwear may move to accommodate the ears. All other Human layers are identical.
     assert.deepEqual(body,base)
     assert.equal(hat.some(Boolean),humanHat.some(Boolean))
     // The shared shell rim keeps its original fit. The three pins have separate anchors.
     if(look.hat===1)assert.deepEqual(hat,humanHat)
     if(look.hat>=2)assert(!hat.some((c,k)=>body.eyes[k]||body.mouth[k]),'Pin covers expression '+args)
     if(look.hat===3||look.hat===4)assert(!hat.some((c,k)=>ears[k]),'Pin overlaps ear '+args)
     assert.deepEqual(ears,wolfEars)
     assert.deepEqual(plume,tail)
     const order=Object.keys(result)
     if(result.hairBack)assert(order.indexOf('tail')>order.indexOf('hairBack'))
     for(const key of ['body','outfit'])assert.equal(order.indexOf('tail')>order.indexOf(key),dir==='back')
     comparisons++
   }
   poses++
 }
 assert(tips.size>1,'Static tail '+dir)
 if(walk)assert(swing.size>1,'No follow-through on '+dir+' walk')
}
const image=portrait(wolf,slot.background,slot)
assert.notDeepEqual(image.pixels,portrait(human,slot.background,slot).pixels)
assert(image.pixels.slice(0,2*image.size).every(color=>color===slot.background))
assert.equal(poses,61*parts.gender.length)
assert.equal(comparisons,poses*variants)
console.log('PASS',poses,'Wildkin poses,',comparisons,'Human comparisons, wolf ears, tail, swappable parts and exports')
