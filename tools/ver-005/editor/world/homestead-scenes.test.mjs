import test from 'node:test'
import assert from 'node:assert/strict'
import {fieldParts} from './river-models.mjs'
import {homesteadMaps} from './homesteads.mjs'
import {crops,herds,fauna} from './homestead-models.mjs'
import {createRealm,travel} from './realm.mjs'
import {appearance,validate,hero,reach,nearby,idx,tiles} from './world.mjs'

const kind=(m,k)=>m.objs.filter(o=>o.kind===k)
const plants=m=>m.objs.filter(o=>crops.includes(o.kind))
const gate=(m,id)=>m.objs.find(o=>o.target===id)

test('each farm links its own home, climate, market and expedition and has a working return route',()=>{
 const project=createRealm(),byId=new Map(project.maps.map(m=>[m.id,m]))
 for(let r=0;r<3;r++)for(let h=0;h<3;h++){
  const m=byId.get('farm-'+r+'-'+h),room='room-'+h+'-0'
  assert.equal(gate(m,room).kind,[['cottage','cabana','lodge'][r],'villa','treehouse'][h])
  assert.ok(gate(m,'market'))
  assert.equal(gate(m,'wild-'+r).kind,r===1?'skiff':'waystone')
  assert.equal(gate(m,'wild-'+r).unlock,['plains-bridge','coast-skiff','highlands-bridge'][r])
  assert.equal(kind(m,'riv-parapet').length,r===1?0:6)
  for(const next of [room,'ranch-'+r,'wild-'+r]){
   const state={}
   assert.equal(travel(state,m.id,gate(m,next).target),next)
   const home=next===room?'farm-0-'+h:'farm-'+r+'-0'
   assert.equal(travel(state,next,gate(byId.get(next),home).target),m.id)
  }
 }
})

test('one plant, its soil and another stem persist independently of the neighbouring field or another farm',()=>{
 const p=createRealm(),farms=p.maps.filter(m=>m.id.startsWith('farm-'))
 assert.equal(farms.length,9)
 for(const m of farms){
  const stems=plants(m)
  assert.equal(stems.length,36)
  assert.equal(new Set(stems.map(o=>idx(m,o.x,o.y))).size,36)
  assert.equal(m.tiles.filter(t=>t==='c').length,36)
  assert.equal(stems.filter(o=>o.panel==='journal').length,9)
  assert.ok(stems.every(o=>!o.solid&&m.tiles[idx(m,o.x,o.y)]==='c'))
 }
 const m=farms[0],before=structuredClone(farms[1])
 const [first,second,third]=plants(m)
 m.objs.splice(m.objs.indexOf(second),1)
 tiles(m,third.x,third.y,'p')
 first.v=2
 const saved=validate(JSON.parse(JSON.stringify(p)),true).maps.find(a=>a.id===m.id)
 assert.equal(plants(saved).length,35)
 assert.equal(saved.tiles[idx(saved,second.x,second.y)],'c')
 assert.equal(saved.tiles[idx(saved,third.x,third.y)],'p')
 assert.deepEqual(saved.objs.find(o=>o.id===third.id),third)
 assert.equal(saved.objs.find(o=>o.id===first.id).v,2)
 assert.deepEqual(farms[1],before)
})

test('ranch enclosures, livestock, wild animals, and approaches to all interactions remain editable',()=>{
 const maps=homesteadMaps(),pets=[]
 assert.equal(maps.length,15)
 for(const m of maps){
  assert.equal(m.style,'meadow')
  assert.equal(kind(m,'hero').length,1)
  const walk=reach(m,hero(m))
  for(const o of m.objs){
   assert.equal(o.locked,false)
   if(o.target||o.panel||o.text)assert.ok(nearby(m,walk,o),m.id+' '+o.name)
  }
  if(m.id.startsWith('ranch-')){
   assert.equal(kind(m,'waterer').length,3)
   assert.equal(kind(m,'feeder').length,3)
   assert.equal(kind(m,'fence').length,90)
   const animals=m.objs.filter(o=>herds.includes(o.kind))
   assert.equal(animals.length,9)
   for(let i=1;i<=3;i++){
    const pen=animals.filter(o=>o.name.startsWith('牧栏 '+i))
    assert.equal(pen.length,3)
    assert.equal(new Set(pen.map(o=>o.kind)).size,1)
   }
  }
  if(m.id.startsWith('wild-')){
   const wildlife=m.objs.filter(o=>fauna.includes(o.kind))
   assert.equal(wildlife.length,5)
   pets.push(...wildlife.map(o=>o.kind))
  }
 }
 assert.deepEqual(new Set(pets),new Set(fauna))
})

test('field details survive project and preset saves without moving the footprint or the gate',()=>{
 const project=createRealm()
 const all=project.maps.flatMap(m=>m.objs)
 project.presets=[]
 let count=0
 for(const [kind,parts] of Object.entries(fieldParts)){
  const o=all.find(a=>a.kind===kind)
  assert.ok(o&&!o.locked,kind)
  count+=parts.length
  o.hiddenParts=[parts[0][0]]
  o.partTints=Object.fromEntries(parts.map(([key])=>[key,'#11ffee']))
  o.partOffsets=Object.fromEntries(parts.map(([key])=>[key,[24,-24,5]]))
  project.presets.push({...appearance(o),name:kind})
 }
 assert.equal(count,29)
 const roundTrip=()=>validate(JSON.parse(JSON.stringify(project)),true)
 const saved=roundTrip()
 assert.deepEqual(saved.presets,project.presets)
 const restored=saved.maps.flatMap(m=>m.objs)
 for(const kind of Object.keys(fieldParts))assert.deepEqual(restored.find(o=>o.kind===kind),all.find(o=>o.kind===kind))
 const boat=all.find(o=>o.kind==='skiff')
 boat.partOffsets.sail=[25,0,0]
 assert.throws(roundTrip)
 delete boat.partOffsets.sail
 boat.hiddenParts=['vane']
 assert.throws(roundTrip)
})
