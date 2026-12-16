import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  names, houses, kinds, fields, door, gate, spawn, footprint, furniture,
  frameFor, walkable, routePlanner, pickField
} from '../web/src/estate/geometry.mjs'
import {newBeds, seedLists, farmWork, grow, confirmedBeds} from '../web/src/estate/demo-state.mjs'

function expectRoute(plan, free, start, end){
  const route=plan(start,end)
  assert.deepEqual(route.at(-1),end,'the destination must be reached, not just a nearby grid cell')
  // Test between waypoints too. A clear pair of ends can straddle a roof corner.
  let from=start
  for(const to of route){
    const dx=to.x-from.x, dy=to.y-from.y
    const n=Math.max(1,Math.ceil(2*Math.hypot(dx,dy)))
    for(let i=0;i<=n;i++){
      const x=from.x+dx*i/n, y=from.y+dy*i/n
      if(!free(x,y))assert.fail('Route intersects an obstacle at '+x+', '+y)
    }
    from=to
  }
}

test('nine diamond centres and their interiors resolve to the correct plot',()=>{
  assert.equal(houses.length,3)
  assert.equal(names.length,3)
  assert.equal(fields.length,9)
  fields.forEach(({x,y},i)=>{
    for(const [dx,dy] of [[0,0],[35,0],[-35,0],[0,16],[0,-16],[16,-9]]){
      assert.equal(pickField({x:x+dx,y:y+dy}),i)
    }
  })
  for(const p of [door,spawn,{x:fields[0].x,y:fields[0].y-18}])assert.equal(pickField(p),-1)
})

for(const [region,terrain] of names.entries()){
  for(const [house,model] of houses.entries()){
    test(terrain+' / '+model+' reaches all beds, the registered door and the room exit',()=>{
      const outdoors={region,house,indoor:false}
      const free=walkable(outdoors), plan=routePlanner(outdoors)
      const home=footprint(house)
      assert.ok(door.x>home.x && door.x<home.x+home.w)
      assert.equal(free(door.x,door.y-42),false,'the building blocks movement')
      assert.equal(free(-1,-1),false)
      for(const [prop,x,y] of furniture(region))assert.ok(!free(x,y-2),prop)
      expectRoute(plan,free,spawn,door)
      for(const field of fields)expectRoute(plan,free,spawn,field)
      const indoors={region,house,indoor:true}
      const floor=walkable(indoors), inside=routePlanner(indoors)
      assert.ok(!floor(0,0) && !floor(gate.x,gate.y+50))
      const centre={x:360,y:510}, left={x:232,y:466}, right={x:531,y:494}
      expectRoute(inside,floor,gate,centre)
      expectRoute(inside,floor,centre,left)
      expectRoute(inside,floor,left,right)
      expectRoute(inside,floor,right,gate)
    })
  }
}

test('clicks on a blocked prop stop on nearby open ground',()=>{
  const state={region:0,house:0,indoor:false}
  const free=walkable(state),plan=routePlanner(state)
  const [,x,y,w]=furniture(0).find(([type])=>type==='well')
  const target={x,y:y-2}
  const end=plan(spawn,target).at(-1)
  assert.ok(!free(target.x,target.y) && free(end.x,end.y))
  assert.ok(Math.hypot(end.x-target.x,end.y-target.y)<w+5)
})

test('the camera eases toward the actor at the same rate on different displays',()=>{
  const actor={x:403,y:272}
  const at=(pos,prev,dt)=>frameFor(pos,16/9,false,0,1,prev,dt)
  const start=at(spawn,null,0), target=at(actor,null,0)
  const partial=at(actor,start,1/60)
  assert.ok(start.x<partial.x && partial.x<target.x)
  assert.ok(start.y<partial.y && partial.y<target.y)
  const sample=at(actor,start,.5)
  for(const fps of [30,60,144]){
    let frame=start
    for(let i=0;i<fps/2;i++)frame=at(actor,frame,1/fps)
    assert.ok(Math.hypot(frame.x-sample.x,frame.y-sample.y)<1e-8)
    assert.ok(Math.hypot(frame.x-target.x,frame.y-target.y)<1)
  }
})

test('phone and wide camera frames stay within the painting or centre oversized rooms',()=>{
  for(const house of [0,1,2])for(const aspect of [.48,390/844,1,16/9,21/9]){
    for(const zoom of [.85,1,1.5]){
      for(const actor of [{x:0,y:0},spawn,...fields,{x:768,y:512}]){
        const {x,y,w,h}=frameFor(actor,aspect,false,house,zoom,null,0)
        assert.ok(w>0 && h>0 && x>=0 && y>=0 && x+w<=768 && y+h<=512)
        assert.ok(actor.x>=x && actor.x<=x+w && actor.y>=y && actor.y<=y+h)
      }
      const {x,y,w,h}=frameFor(gate,aspect,true,house,zoom,null,0)
      if(w>724)assert.equal(x,(724-w)/2)
      else assert.ok(x>=0 && x+w<=724)
      assert.ok(y>=0 && y+h<=724)
      assert.ok(gate.x>=x && gate.x<x+w && gate.y>=y && gate.y<y+h)
    }
  }
})

test('demo crops stay local, match their climate and can be replanted after harvest',()=>{
  for(const region of [0,1,2]){
    const beds=newBeds(region),other=newBeds(region)
    const pristine=structuredClone(other)
    assert.equal(beds.length,9)
    assert.ok(beds.every(b=>seedLists[region].includes(b.kind)))
    const bed=beds[0],kind=bed.kind
    assert.deepEqual(farmWork(bed,'auto'),{op:'harvest',kind})
    assert.deepEqual(bed,{phase:0,kind:null,wet:false,age:0})
    assert.ok(farmWork(bed,'water').note)
    assert.ok(farmWork(bed,'harvest').note)
    const seed=seedLists[region].at(-1)
    assert.deepEqual(farmWork(bed,'auto',seed),{op:'seed'})
    assert.equal(bed.phase,1)
    assert.ok(farmWork(bed,'seed','wheat').note)
    assert.equal(bed.kind,seed)
    assert.ok(farmWork(bed,'harvest').note)
    assert.deepEqual(farmWork(bed,'auto'),{op:'water'})
    const watered={...bed}
    assert.ok(farmWork(bed,'water').note)
    assert.deepEqual(bed,watered)
    grow(beds,1)
    assert.equal(bed.phase,2)
    grow(beds,10)
    assert.equal(bed.phase,3)
    assert.ok(farmWork(bed,'water').note)
    assert.deepEqual(farmWork(bed,'harvest'),{op:'harvest',kind:seed})
    grow(beds,99)
    assert.equal(bed.phase,0)
    assert.deepEqual(other,pristine)
    assert.deepEqual(newBeds(region),pristine)
  }
})

test('dry demo beds reach each growth stage at its boundary',()=>{
  const bed={phase:0}
  farmWork(bed,'seed','wheat')
  for(const [dt,phase] of [[6,1],[1,2],[12,2],[1,3]]){
    grow([bed],dt)
    assert.equal(bed.phase,phase)
  }
})

test('confirmed views only reflect supplied snapshots, never demo time, actions or defaults',()=>{
  const empty=Array.from({length:9},()=>({phase:0}))
  assert.deepEqual(confirmedBeds(),empty)
  const source=Object.freeze([
    Object.freeze({crop:0,progress:.349,watered:false}),
    Object.freeze({crop:1,progress:.35,watered:true}),
    Object.freeze({crop:14,progress:0,mature:true}),
    Object.freeze({crop:15,progress:1,mature:false}),
    Object.freeze({crop:2,empty:true,mature:true}),
    Object.freeze({crop:16,mature:true}),
    null
  ])
  const view=confirmedBeds(source)
  assert.deepEqual(view,[
    {kind:'wheat',phase:1,wet:false},
    {kind:'carrot',phase:2,wet:true},
    {kind:'iceflower',phase:3,wet:false},
    {kind:'clover',phase:2,wet:false},
    ...empty.slice(4)
  ])
  const original=structuredClone(view)
  const demo=newBeds(2)
  farmWork(demo[0],'auto')
  grow(demo,3600)
  assert.deepEqual(view,original)
  assert.notEqual(view[0],source[0])
  assert.notEqual(view[0],confirmedBeds(source)[0])
  assert.deepEqual(confirmedBeds(source),original)
  assert.equal(confirmedBeds(kinds.map((_,crop)=>({crop}))).length,9)
})
