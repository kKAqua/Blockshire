import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRealm,arrival,travel,resolvePlace,pairDoor,makeCluster,stampCluster} from './realm.mjs'
import {validate,spot,hero,items,makeMap,obj,grid,idx} from './world.mjs'
import {scenes} from '../scenes.mjs'
test('each physical location opens as a mutable document or a focus in the same document',()=>{
 const p=createRealm()
 assert.equal(p.maps.length,35)
 validate(p,true)
 const ids=new Set()
 for(const id of [...scenes.keys(),'wild-0','wild-1','wild-2']){
  if(['entry','draw'].includes(id))continue
  const {map,focus}=resolvePlace(p,id)
  assert.ok(map,id)
  if(['stalls','trade','camp','news','bridge'].includes(id))assert.equal(focus.landmark,id)
  ids.add(map.id)
 }
 assert.equal(ids.size,p.maps.length)
 for(const m of p.maps){
  assert.ok(['meadow','town','model'].includes(m.style))
  assert.ok(m.objs.some(o=>o.target),m.id)
  const o=m.objs.find(o=>o.kind!=='hero')
  assert.ok(!o.locked&&items[o.kind])
  o.name='modified '+m.id
  assert.ok(spot(m,o),m.id)
 }
 const copy=JSON.parse(JSON.stringify(p))
 assert.deepEqual(validate(copy,true),copy)
 assert.ok(createRealm().maps.every(m=>!m.objs.some(o=>o.name.startsWith('modified '))))
})
test('a return from the coast villa uses the right house and an open cell beside the door',()=>{
 const p=createRealm(),from='farm-1-1',room='room-1-0',state={}
 const gate=p.maps.find(m=>m.id===from).objs.find(o=>o.target===room)
 assert.equal(travel(state,from,gate.target),room)
 assert.equal(travel(state,room,'farm-0-1'),from)
 const foyer=resolvePlace(p,room).map
 assert.deepEqual(arrival(foyer,from),arrival(foyer,'farm-0-1'))
 assert.deepEqual(arrival(p.maps[0],from),arrival(p.maps[0],'farm-1-0'))
 const m=resolvePlace(p,from).map,point=arrival(m,room)
 assert.ok(grid(m)[idx(m,point.x,point.y)])
 assert.notEqual(point,hero(m))
})
test('authoring a return link and stamping a group are atomic and keep independent instances',()=>{
 const m=makeMap('island','岛',16)
 m.objs=[obj('hero',4,4),obj('sign',5,5,0,0,2),obj('bush',6,6,0,0,3)]
 const room=makeMap('loft','阁楼',16)
 room.objs=[obj('hero',4,4)]
 const p={format:'blockshire.world.005',maps:[m,room],start:m.id}
 pairDoor(p,m,m.objs[1],room)
 assert.equal(room.objs[1].target,m.id)
 assert.equal(m.objs[1].target,room.id)
 const kit=makeCluster('入口',m.objs.slice(1))
 const count=room.objs.length
 assert.throws(()=>stampCluster(room,kit,15,15))
 assert.equal(room.objs.length,count)
 stampCluster(room,kit,8,8)
 assert.equal(room.objs.length,count+2)
 assert.equal(room.objs.at(-2).target,'')
 assert.equal(new Set(room.objs.map(o=>o.id)).size,count+2)
 validate(p,true)
})

import {destinations,addConnectedMap} from './realm.mjs'
import {interiorShell} from './interiors.mjs'
test('walk from market to every room, all nine farms, wildlands and ranches',()=>{
 const p=createRealm(),seen=new Set([p.start])
 for(const id of seen){
  const m=p.maps.find(a=>a.id===id)
  for(const door of m.objs.filter(a=>a.target)){
   for(const d of destinations(p,id,door.target)){
    const a=arrival(d,id)
    assert.ok(grid(d)[idx(d,a.x,a.y)])
    seen.add(d.id)
   }
  }
 }
 assert.deepEqual(seen,new Set(p.maps.map(m=>m.id)))
 assert.equal(destinations(p,'market','farm-2-1').length,1)
})
test('a new interior gets a working two-way door and a safe opening sequence',()=>{
 const p=createRealm(),market=p.maps[0],room=interiorShell('studio','新工作室',24,'L')
 p.opening='entry'
 addConnectedMap(p,market,room)
 assert.equal(room.objs.filter(o=>o.target===market.id).length,1)
 assert.equal(market.objs.filter(o=>o.target===room.id).length,1)
 validate(p,true)
 assert.throws(()=>validate({...p,opening:'other'}))
 const before=JSON.stringify(p)
 assert.throws(()=>addConnectedMap(p,market,structuredClone(room)))
 assert.equal(JSON.stringify(p),before)
})
