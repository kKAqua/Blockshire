import assert from 'node:assert/strict'
import {layers,pixels,W,H} from '../public/human.mjs'
import {frontHands} from '../public/body.mjs'
import {steps} from '../public/side.mjs'
import {lunariPreset,parts,describe,normalize,update} from '../public/model.mjs'
import {generations,tokenFor} from '../public/generations.mjs'
import {buildExport,frameFor,layout} from '../public/export.mjs'
import timing from '../public/host.json' with {type:'json'}

const luna=lunariPreset(),slot=tokenFor(1,3)
assert.equal(luna.outfit,7)
const {href}=buildExport(luna,'json','right',2,true,timing,{},slot)
const json=JSON.parse(decodeURIComponent(href.split(',')[1]))
assert.deepEqual(json.outfit,{code:'OUTFIT-07',name:'Moon Silk'})
assert.deepEqual(normalize(json),luna)
assert.equal(json.hat.code,'HAT-03')
const poses=new Map()
for(const cell of layout(luna,timing).cells){
 const {dir,walk,phase}=cell
 poses.set([dir,walk,phase].join('/'),[dir,phase,walk])
}
assert.equal(poses.size,61)

// The hem must leave the original landing rows clear. Reserve the hand
// contacts as they pass over the torso and skirt, including in profile.
function checkExposed(body,outfit,dir,phase,walk,label){
 const last=Math.floor(body.findLastIndex(Boolean)/W)
 assert(!outfit.slice(W*(last-1)).some(Boolean),'Footwear added to '+label)
 const back=dir==='back',side=dir==='left'||dir==='right'
 const neck=Math.floor(body.findIndex(Boolean)/W)+Number(back)
 const wrists=side?(walk?[steps[phase].slice(1,3),steps[phase].slice(3,5)]:[[10,5],[21,4]]):
   walk?frontHands[phase].map(([x,r])=>[back?W-1-x:x,r-1]):[[9,5],[22,5]]
 for(const [hand,[x,y]] of wrists.entries()){
   for(let dy=0;dy<=4;dy++)for(let dx=-2;dx<=2;dx++){
     if((dy===0||dy===4)&&Math.abs(dx)===2)continue
     const at=col=>(neck+y+dy)*W+(dir==='left'?W-1-col:col)
     // The far hand only becomes visible beyond the torso outline.
     if(side&&hand===1&&x+dx<=(body[at(21)]==='#110916'?21:22))continue
     const k=at(x+dx)
     if(body[k])assert(!outfit[k],'Hand covered by '+label)
   }
 }
}

const slots=parts.race.map(([code])=>generations[0].tokens.find(token=>token.code===code))
let count=0
for(const gender of parts.gender.keys())for(const args of poses.values()){
 const [,phase]=args
 const ref=layers({...luna,gender},...args)
 assert.equal(ref.outfit.length,W*H)
 assert(ref.outfit.some(Boolean))
 assert(Object.keys(ref.outfit).every(i=>i>=0&&i<W*H&&/^#[a-f0-9]{6}$/i.test(ref.outfit[i])))
 assert(!ref.outfit.some((c,i)=>ref.face[i]||ref.eyes[i]||ref.mouth[i]))
 checkExposed(ref.body,ref.outfit,...args,'Moon Silk')
 const shell=layers(update({...luna,gender},'outfit','OUTFIT-09'),...args)
 checkExposed(shell.body,shell.outfit,...args,'Shell Bikini')
 for(const [race,slot] of slots.entries()){
   assert(slot&&!slot.fixed)
   const t={...luna,gender,race,skin:(phase+race)%parts.skin.length,
     hair:(phase+gender)%parts.hair.length,hat:(phase+race)%parts.hat.length}
   const off=update(t,'outfit','OUTFIT-00')
   assert(!describe(off).outfit)
   assert.deepEqual(update(off,'outfit',json.outfit),t)
   assert.deepEqual(describe(normalize(describe(t))),describe(t))
   const {outfit,...worn}=layers(t,...args)
   const {outfit:empty,...core}=layers(off,...args)
   assert(!empty.some(Boolean))
   assert.deepEqual(worn,core)
   assert.deepEqual(outfit,ref.outfit)
   assert.deepEqual(frameFor(t,...args,slot),pixels(t,...args))
   count++
 }
}
console.log('PASS',count,'Moon Silk poses, contacts, layer isolation, equip/remove and exports')
