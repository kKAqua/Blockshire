import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {mountWorld,resolveScene} from '../game/world/index.mjs'

const gear={hero:0,house:0,region:0}
const market={id:'market',kind:'market',links:[],settings:{props:{'npc-forge':{actor:6}}}}
const project={scenes:[market]}

test('the workshop never inherits an old NPC override from the market',()=>{
  const workshop=resolveScene(project,gear,'workshop')
  assert.equal(workshop.kind,'workshop')
  assert.deepEqual(workshop.settings,{})
  assert.deepEqual(workshop.layers,[])
  assert.equal(resolveScene({scenes:[]},gear,'workshop'),null)
  assert.equal(resolveScene(project,{...gear,hero:13},'workshop'),null)
})

test('A legacy custom backdrop still uses native workshop doors and the outdoor counter',t=>{
  // Stand in for the iframe transport only. Follow the links sent to the renderer.
  let receive,frame,boot,world
  const events=[]
  const env={
    addEventListener(type,fn){if(type==='message')receive=fn},
    removeEventListener(){},
    document:{createElement:()=>({
      style:{},setAttribute(){},remove(){},
      addEventListener(type,fn){this[type]=fn},
      contentWindow:{focus(){},postMessage(m){if(m.type==='boot')boot=m}}
    })}
  }
  const names=Object.keys(env)
  const original=Object.getOwnPropertyDescriptors(globalThis)
  t.after(()=>{
    world?.destroy()
    for(const k of names)if(original[k])Object.defineProperty(globalThis,k,original[k]);else delete globalThis[k]
  })
  Object.assign(globalThis,env)
  const container={replaceChildren(el){frame=el;frame?.load()}}
  const custom={scenes:[{...market,settings:{...market.settings,background:'custom.png'}}]}
  world=mountWorld(container,{...gear,project:custom,cast:[{}],startWorkshop:true},
    (action,detail)=>events.push(action==='scene'?detail.kind:detail.npcId))
  const send=(type,data={})=>receive({origin:'null',source:frame.contentWindow,data:{channel:boot.channel,type,...data}})
  function door(key){
    const link=boot.scene.links.find(l=>l.trigger==='native'&&l.key===key)
    assert.ok(link&&!link.disabled,'missing door to '+key)
    send('link',{id:link.id})
    send('ready')
  }
  send('ready')
  assert.deepEqual(events,['workshop'])
  door('market')
  assert.equal(boot.arrival,'workshop')
  door('workshop')
  assert.deepEqual(events,['workshop','market','workshop'])
  send('action',{action:'npc',detail:{npcId:2}})
  assert.equal(events.at(-1),'workshop')
  door('market')
  send('action',{action:'npc',detail:{npcId:2}})
  assert.equal(events.at(-1),2)
  world.travel('market','counter')
  assert.equal(boot.arrival,'counter')
  assert.deepEqual(market.links,[],'opening the workshop must preserve saved Editor links')
  world.destroy()
  events.length=0
  const seats=[]
  const plaza={leave(){},destroy(){},join(_,id){seats.push(id)},setVenue(id){seats.push(id)}}
  world=mountWorld(container,{...gear,project,cast:[{}],startWorkshop:true,plaza},
    (action,detail)=>events.push(action==='scene'?detail.kind:detail.npcId))
  assert.equal(boot.arrival,'inside-forge')
  send('venue',{id:'forge'})
  send('ready')
  send('action',{action:'npc',detail:{npcId:2}})
  send('venue',{id:''})
  send('venue',{id:'tavern'})
  send('action',{action:'npc',detail:{npcId:2}})
  send('action',{action:'npc',detail:{npcId:1}})
  send('venue',{id:'unknown'})
  send('venue',{id:''})
  send('action',{action:'npc',detail:{npcId:1}})
  assert.deepEqual(events,['market',2,'market','tavern',1,'market'])
  assert.deepEqual(seats,['forge','','tavern',''])
  world.travel('tavern')
  assert.equal(boot.arrival,'inside-tavern')
})

test('the threshold and counter share a clear aisle and furniture blocks footsteps',()=>{
  const noop=()=>{}
  const ctx={fillRect:noop,save:noop,restore:noop,scale:noop,translate:noop,beginPath:noop,
    lineTo:noop,closePath:noop,clip:noop,createRadialGradient:()=>({addColorStop:noop})}
  const document={createElement:()=>({getContext:()=>ctx})}
  const art=readFileSync(new URL('../game/world/workshop.js',import.meta.url),'utf8')
  const room=runInNewContext(art+'\nmakeWorkshop()',{document})
  assert.ok(!('smith' in room)&&!('counter' in room))
  const {can,spawn,exit}=room
  assert.ok(can(626,340))
  for(const [x,y] of [[610,452],exit]){
    for(let i=0;i<=128;i++)assert.ok(can(spawn[0]+(x-spawn[0])*i/128,spawn[1]+(y-spawn[1])*i/128))
  }
  for(const p of [[626,389],[277,452],[898,452],[exit[0]+80,exit[1]]])assert.ok(!can(...p))
})
