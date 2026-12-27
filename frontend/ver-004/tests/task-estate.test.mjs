import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {publishedDesign} from '../game/design.mjs'
import {roomScene} from '../game/world/index.mjs'

// Run the published controller with its real collision and door data. The
// zero-width canvas skips drawing and the test drives its animation clock.
const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
const controller=new Script(
  runtime.slice(runtime.indexOf('const factories='),runtime.indexOf('function roomMotion('))+
  runtime.slice(runtime.indexOf('async function installFurniture('),runtime.indexOf('function furnishingControls('))+
  "\n;({createEstate:use('estate/controller.mjs').createEstate,installFurniture})")
const {scenes}=publishedDesign([]).project
const noop=()=>{}
async function mount(source){
  const {house=0,region=0}=source
  const scene=roomScene(structuredClone(source),{house,decor:[]})
  const links=[]
  const BS={scene,cast:[],active:true,settings:scene.settings,link:key=>links.push(key),
    hasFacade:true,raster:async()=>({}),facade:async()=>({})}
  const canvas={style:{},addEventListener:noop,getContext:noop,clientWidth:0}
  let frame,now=0
  const {createEstate,installFurniture}=controller.runInNewContext({
    BS,AbortController,window:{addEventListener:noop},document:{createElement:()=>canvas},
    matchMedia:()=>({matches:false}),requestAnimationFrame:fn=>{frame=fn}
  })
  if(scene.interior)await installFurniture(house)
  const game=createEstate(canvas,{onRanch:noop,onAction:hit=>BS.link(hit.kind)})
  await game.load(region,house,0,[])
  if(scene.kind==='room')await game.enterHouse(scene.room)
  if(scene.kind==='ranch')await game.enterRanch()
  await game.attachStudio(BS,{refresh:noop,hero:noop})
  const tick=()=>frame(now+=40)
  tick()
  return {BS,game,links,tick}
}

test('Talk walks to a native exit on every farm, ranch and house floor',async()=>{
  const roomKeys=[
    ['return'],
    ['return','room-0','room-0'],
    ['return','return','room-1','room-2','room-3']
  ]
  for(const scene of scenes.filter(s=>['farm','ranch','room'].includes(s.kind))){
    const {BS,game,links,tick}=await mount(scene)
    const {actor}=game.state
    const start=[actor.x,actor.y]
    assert.equal(game.walkToMarket(),true,scene.id)
    assert.deepEqual([actor.x,actor.y],start,scene.id)
    assert.deepEqual(links,[])
    for(let i=0;i<400&&!links.length;i++){
      tick()
      assert.ok(BS.runtime.valid(actor.x,actor.y),scene.id+' crossed an obstacle')
    }
    const key=scene.kind==='room'?roomKeys[scene.house][scene.room]:scene.kind==='farm'?'market':'return'
    assert.deepEqual(links,[key],scene.id)
    assert.ok(actor.stride>0)
  }
})

test('cancelled, blocked, or disabled exits never advance the itinerary',async()=>{
  const {BS,game,links,tick}=await mount(scenes.find(s=>s.id==='farm-0-0'))
  assert.ok(game.walkToMarket())
  tick()
  game.stop()
  for(let i=0;i<150;i++)tick()
  assert.deepEqual(links,[])
  game.state.furnishings.push(['well',355,485,70,50,1])
  game.rebuild()
  assert.equal(game.walkToMarket(),false)
  assert.equal(game.state.route.length,0)
  game.state.furnishings.pop()
  game.rebuild()
  BS.scene.links.find(l=>l.key==='market').disabled=true
  assert.equal(game.walkToMarket(),false)
  assert.deepEqual(links,[])
})
