import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mountWorld} from '../game/world/index.mjs'
import {publishedDesign} from '../game/design.mjs'

function visit(t,{startPlaza=false,onScene}={}){
  const messages=[],talks=[]
  let frame,receive
  const env={
    addEventListener(type,f){if(type==='message')receive=f},
    removeEventListener(){},
    document:{createElement:()=>({
      style:{},setAttribute(){},remove(){},
      addEventListener(type,f){this[type]=f},
      contentWindow:{focus(){},postMessage(m){messages.push(m)}}
    })}
  }
  const prior=Object.getOwnPropertyDescriptors(globalThis)
  t.after(()=>world.destroy())
  for(const [key,value] of Object.entries(env)){
    globalThis[key]=value
    t.after(()=>{if(prior[key])Object.defineProperty(globalThis,key,prior[key]);else delete globalThis[key]})
  }
  const container={replaceChildren(el){frame=el;el?.load()}}
  const world=mountWorld(container,{project:publishedDesign([]).project,hero:0,house:0,region:0,cast:[{}],startPlaza},
    (action,d)=>{
      if(action==='npc')talks.push(d)
      if(action==='scene')onScene?.(world,d)
    })
  const send=(type,patch={})=>receive({source:frame.contentWindow,origin:'null',data:{type,channel:'blockshire:world:3',...patch}})
  const npc=(npcId,request)=>send('action',{action:'npc',detail:{npcId},request})
  const legs=()=>messages.filter(m=>m.type==='walk-npc')
  return {world,send,npc,talks,legs}
}

test('a task spans native scene loads, stays closed at the door and opens once at its own counter',t=>{
  const {world,send,npc,talks,legs}=visit(t)
  assert.equal(world.walkToNpc(1),false)
  send('ready')
  for(const id of [1,2,3])npc(id)
  assert.equal(world.walkToNpc(4),false)
  assert.equal(world.walkToNpc(1),true)
  const [{request}]=legs()
  npc(1,request)
  send('link',{id:'farm-0-0_market',request})
  assert.equal(legs().length,1)
  send('ready')
  assert.deepEqual(legs().map(l=>l.request),[request,request])
  npc(1,request)
  npc(3,request)
  send('venue',{id:'tavern'})
  assert.equal(world.atNpc(1),false)
  npc(2,request)
  npc(1,request+1)
  assert.deepEqual(talks,[])
  npc(1,request)
  npc(1,request)
  assert.deepEqual(talks,[{npcId:1,npcPage:'tasks'}])
  assert.equal(world.atNpc(1),true)
  send('venue',{id:''})
  assert.equal(world.atNpc(1),false)
})

test('another target, cancellation, a failed leg and a manual scene change invalidate old arrivals',t=>{
  const {world,send,npc,talks,legs}=visit(t,{startPlaza:true})
  send('ready')
  for(const id of [3,2,3,2])assert(world.walkToNpc(id))
  const [old,,stale,last]=legs()
  npc(3,old.request)
  npc(3,stale.request)
  world.cancelWalk()
  npc(2,last.request)
  world.walkToNpc(2)
  const {request}=legs().at(-1)
  send('walk-ended',{request})
  npc(2,request)
  world.walkToNpc(3)
  world.travel('market')
  send('ready')
  npc(3,legs().at(-1).request)
  assert.deepEqual(talks,[])
  npc(3)
  assert.deepEqual(talks,[{npcId:3}])
  world.leaveNpc()
  assert(!world.atNpc(3))
  world.update({sleeping:true})
  assert(!world.walkToNpc(1))
})

test('a preview started from the ready handler sends one walk and keeps its requested tab',t=>{
  const {send,npc,talks,legs}=visit(t,{startPlaza:true,onScene:(w,d)=>{if(d.kind==='tavern')w.walkToNpc(1,'brew')}})
  send('venue',{id:'tavern'})
  send('ready')
  assert.equal(legs().length,1)
  npc(1,legs()[0].request)
  assert.deepEqual(talks,[{npcId:1,npcPage:'brew'}])
})
