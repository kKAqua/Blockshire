import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  names, houses, kinds, fields, door, spawn, footprint, furniture,
  doorFor, startFor, pickHome, entrances, frameFor, walkable, routePlanner, pickField
} from '../web/src/estate/geometry.mjs'
import {newBeds, seedLists, farmWork, grow, confirmedBeds} from '../web/src/estate/demo-state.mjs'
import {homes, roomFor, downstairs, insideStairs} from '../web/src/estate/rooms.mjs'

import {courses,level,rise} from '../web/src/estate/architecture.mjs'
import {readFileSync} from 'node:fs'

const roomWidth=836,roomHeight=470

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
    test(terrain+' / '+model+' reaches every exterior entrance and plot from spawn and the south path',()=>{
      const outdoors={region,house,indoor:false}
      const free=walkable(outdoors), plan=routePlanner(outdoors)
      const home=footprint(house,region),door=doorFor(outdoors)
      assert.ok(door.x>home.x && door.x<home.x+home.w)
      assert.equal(free(door.x,door.y-42),false,'the building blocks movement')
      assert.equal(free(-1,-1),false)
      for(const [prop,x,y] of furniture(region,house))assert.ok(!free(x,y-2),prop)
      for(const start of [startFor(house),{x:337,y:259},{x:350,y:443}]){
        assert.ok(free(start.x,start.y),'spawn must clear the house and its roots')
        for(const entry of entrances(outdoors)){
          assert.deepEqual(pickHome(outdoors,entry.at),entry)
          expectRoute(plan,free,start,entry.at)
          expectRoute(plan,free,entry.at,start)
        }
        for(const [index,field] of fields.entries()){
          assert.equal(pickField(field),index)
          expectRoute(plan,free,start,field)
          // The controller approaches a plot from its near edge.
          expectRoute(plan,free,start,{x:field.x,y:field.y+14})
        }
      }
    })
  }
}

test('the cottage, manor and treehouse have one, three and five playable rooms',()=>{
  assert.deepEqual(homes.map(rooms=>rooms.length),[1,3,5])
  assert.deepEqual(homes.map(rooms=>[...new Set(rooms.map(r=>r.floor))]),[[1],[1,2],[1,2,3]])
  assert.equal(new Set(homes.flat().map(r=>r.sheet)).size,9)
  for(const r of homes.flat()){
    const art=readFileSync(new URL('../web/art/estate/'+r.sheet+'.webp',import.meta.url))
    assert.equal(art.toString('ascii',8,16),'WEBPVP8L')
    const wh=art.readUInt32LE(21)
    assert.ok(Math.abs((wh&16383)+1-2*roomWidth)<=1,r.name)
    assert.ok(Math.abs(((wh>>>14)&16383)+1-2*roomHeight)<=1,r.name)
  }
})

test('each upper floor can be reached by taking the stairs from the entrance',()=>{
  for(const [house,rooms] of homes.entries()){
    let room=0
    for(let floor=1;floor<=house;floor++){
      if(!rooms[room].stairs){
        const link=rooms[room].paths.find(p=>rooms[p.to]?.floor===floor&&rooms[p.to].stairs)
        assert.ok(link,'an adjoining room must lead to the stairs')
        room=link.to
      }
      const state={house,room,indoor:true}
      const stairs=roomFor(state).stairs
      assert.ok(stairs,houses[house]+' floor '+floor+' needs a staircase')
      const [l,t,r,b]=stairs.rect
      assert.ok(l>=0&&t>=0&&l<r&&t<b&&r<=roomWidth&&b<=roomHeight)
      assert.ok(insideStairs(state,(l+r)/2,(t+b)/2))
      assert.equal(insideStairs(state,rooms[room].spawn.x,rooms[room].spawn.y),false)
      assert.equal(rooms[stairs.to]?.floor,floor+1)
      room=stairs.to
    }
  }
})

for(const [house,rooms] of homes.entries()){
  for(const [room,record] of rooms.entries()){
    test(houses[house]+' / '+record.name+' has safe paths to its entrance and stairs',()=>{
      const state={house,room,indoor:true}
      assert.equal(roomFor(state),record)
      const {spawn:start,stairs,floor}=record
      const threshold=record.paths[0].at
      const free=walkable(state),plan=routePlanner(state)
      assert.ok(!free(0,0)&&!free(threshold.x,roomHeight+1))
      assert.ok(free(start.x,start.y)&&free(threshold.x,threshold.y))
      expectRoute(plan,free,start,threshold)
      expectRoute(plan,free,threshold,start)
      if(stairs){
        assert.equal(rooms[stairs.to]?.floor,floor+1)
        expectRoute(plan,free,start,stairs.at)
        expectRoute(plan,free,stairs.at,threshold)
      }
      const lower=downstairs(state)
      if(floor===1)assert.equal(lower,-1)
      else assert.equal(rooms[lower]?.floor,floor-1)
    })
  }
}

test('clicks on a blocked prop stop on nearby open ground',()=>{
  const state={region:0,house:0,indoor:false}
  const free=walkable(state),plan=routePlanner(state)
  const [,x,y,w]=furniture(0,0).find(([type])=>type==='well')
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

test('phone and wide camera frames stay within each outdoor and indoor painting',()=>{
  for(const house of [0,1,2])for(const aspect of [.48,390/844,1,16/9,21/9]){
    for(const zoom of [.85,1,1.5]){
      for(const actor of [{x:0,y:0},spawn,...fields,{x:768,y:512}]){
        const {x,y,w,h}=frameFor(actor,aspect,false,house,zoom,null,0)
        assert.ok(w>0 && h>0 && x>=0 && y>=0 && x+w<=768 && y+h<=512)
        assert.ok(actor.x>=x && actor.x<=x+w && actor.y>=y && actor.y<=y+h)
      }
      const targets=homes[house].flatMap(r=>[r.spawn,...r.paths.flatMap(p=>[p.at,p.landing])])
      for(const target of targets){
        const {x,y,w,h}=frameFor(target,aspect,true,house,zoom,null,0)
        assert.ok(w>0 && h>0 && x>=0 && y>=0 && x+w<=roomWidth && y+h<=roomHeight)
        assert.ok(target.x>=x && target.x<x+w && target.y>=y && target.y<y+h)
      }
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

test('desktop spawns frame the new left facades, door and player together',()=>{
  for(const house of [1,2]){
    const front=footprint(house),start=startFor(house),door=front.door
    for(const aspect of [1.45,16/9,16/10]){
      const v=frameFor(start,aspect,false,house,1,null,0)
      assert.ok(v.x<front.x&&v.x+v.w>front.x+front.w)
      assert.ok(v.x+v.w>start.x+32&&v.y+v.h>door.y+12)
      assert.ok(v.y<=Math.max(front.y,0))
    }
  }
})

for(const [region,terrain] of names.entries()){
  test(terrain+' keeps one walkable stone landing in front of all three doors',()=>{
    const landing=footprint(0,region).stone
    assert.ok(landing)
    for(const [house,model] of houses.entries()){
      const {stone,door}=footprint(house,region)
      assert.deepEqual(stone,landing,model)
      const dx=door.x-stone.x,dy=door.y-stone.y,distance=Math.hypot(dx,dy)
      assert.ok(distance>8&&distance<19,model+' must meet the head of the path')
      const free=walkable({region,house,indoor:false})
      const steps=Math.ceil(4*distance)
      for(let i=0;i<=steps;i++){
        assert.ok(free(stone.x+dx*i/steps,stone.y+dy*i/steps),model+' blocks the approach')
      }
      // Sample the trail from the next slabs through the first bend.
      for(const [x,y] of [[251,245],[275,254],[268,276],[249,296],[234,317]]){
        assert.ok(free(x,y),model+' obstructs the trail at '+x+', '+y)
      }
    }
  })
}

test('each terrain reuses its own path texture across three distinct house scenes',async()=>{
  const {loadScene}=await import('../web/src/estate/scene.mjs')
  const paths=new Set(),boards=new Set()
  for(const [region,terrain] of names.entries()){
    const scenes=[]
    for(const house of houses.keys()){
      const images=new Set()
      await loadScene(region,-1,path=>{
        if(/^estate\/.*\.webp$/.test(path))images.add(path)
        return {}
      },house)
      assert.equal(images.size,2,terrain+' needs separate house and path artwork')
      scenes.push([...images])
    }
    const shared=scenes[0].filter(path=>scenes.every(scene=>scene.includes(path)))
    assert.equal(shared.length,1,terrain+' needs exactly one shared ground layer')
    paths.add(shared[0])
    for(const scene of scenes)boards.add(scene.find(path=>path!==shared[0]))
  }
  assert.equal(paths.size,names.length)
  assert.equal(boards.size,names.length*houses.length)
})

test('all timber manor elevations share the cottage angle and fit between the cottage and treehouse',()=>{
  for(const region of names.keys()){
    const [cottage,manor,tree]=houses.map((_,i)=>footprint(i,region))
    for(const measure of ['w','h']){
      assert.ok(cottage[measure]<manor[measure]&&manor[measure]<tree[measure])
    }
    assert.ok(manor.chimney[1]>10,'chimney clears the top of the frame')
    for(const [a,b,c,d] of courses(1,region)){
      const delta=2*(level(1,region,a/2,b/2)-level(1,region,c/2,d/2))
      assert.ok(Math.abs(delta-(c-a)*rise)<1.5,'the beams and eaves must remain parallel')
    }
  }
})

test('manor stores stay clear of the player, the timber door and the farm path',()=>{
  for(const region of names.keys()){
    const state={house:1,region,indoor:false}
    const {door,stone}=footprint(1,region)
    const plan=routePlanner(state),free=walkable(state)
    for(const [x,y] of [[314,133],[331,144],[331,175],[322,182]]){
      assert.ok(!free(x,y),'the player cannot walk onto the canopy or sacks')
      assert.equal(pickHome(state,{x,y}),undefined,'storage is not an entrance')
    }
    const start=startFor(1)
    for(const at of [start,{x:341,y:168},{x:324,y:197},stone,door])assert.ok(free(at.x,at.y))
    assert.deepEqual(plan(start,stone),[stone])
    expectRoute(plan,free,{x:341,y:168},stone)
    expectRoute(plan,free,stone,door)
  }
})
