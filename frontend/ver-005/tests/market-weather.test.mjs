import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createMarketWeather} from '../game/market-weather.mjs'
import {mountWorld} from '../game/world/index.mjs'
import {drawMarketWeather} from '../../../scripts/ver-005/river-walk.mjs'

const flush=()=>new Promise(done=>setImmediate(done))
function player(region,weatherForDay){
  const seen=[],updates=[],owner={state:{playing:true,region},c:{Homestead:{weatherForDay}}}
  let site='farm',time=0
  const clock=createMarketWeather({session:()=>owner,scene:()=>site,region:s=>s.region,now:()=>time,
    paint:(_,frame,quality,value)=>seen.push([frame.blockTag,quality,value]),update:patch=>updates.push(patch)})
  const show=(weather,dayIndex=7n,blockTag=100,quality='live')=>{
    const frame={weather,calendar:{dayIndex},blockTag}
    clock.showClock(owner.state,frame,quality)
    return frame
  }
  return {seen,updates,clock,show,travel(kind){site=kind;clock.redraw()},advance(ms){time+=ms}}
}

test('Plains, coast and highland players share the same market weather without overwriting farm frames',async()=>{
  const calls=[]
  const read=(...args)=>{calls.push(args);return 1n}
  for(const [region,farm] of [[0,1],[1,0],[2,3]]){
    const p=player(region,read)
    const frame=p.show(farm)
    await flush()
    assert.equal(p.seen.at(-1)[2],farm)
    assert.equal(p.clock.sky,'rain')
    for(const kind of ['market','tavern','workshop']){
      p.travel(kind)
      assert.equal(p.seen.at(-1)[2],1)
    }
    p.show(farm,7n,101)
    p.travel('ranch')
    assert.equal(p.seen.at(-1)[2],farm)
    assert.equal(frame.weather,farm)
  }
  assert.deepEqual(calls,[[1,7n,{blockTag:100}],[1,7n,{blockTag:100}]])
})

test('dawn drops a stale response and late reads repaint the latest clock without leaking highland snow',async()=>{
  const requests=[]
  const p=player(2,()=>new Promise(resolve=>requests.push(resolve)))
  p.show(3)
  p.travel('market')
  p.show(3,8n,103)
  p.show(3,8n,105,'public')
  assert.equal(p.seen.at(-1)[2],undefined)
  assert.equal(requests.length,2)
  requests[0](1n)
  await flush()
  assert.deepEqual(p.updates,[])
  requests[1](2n)
  await flush()
  assert.deepEqual(p.seen.at(-1),[105,'public',2])
  assert.deepEqual(p.updates,[{marketWeather:'thunder'}])
  p.show(3,9n,1000)
  p.travel('farm')
  requests[2](0n)
  await flush()
  assert.deepEqual(p.seen.at(-1),[1000,'live',3])
  assert.equal(p.clock.sky,'fair')
})

test('a failed read retries on a later clock frame, without assuming clear weather',async()=>{
  let n=0
  const p=player(1,async()=>{if(!n++)throw Error('offline');return 3n})
  p.show(0)
  p.travel('market')
  await flush()
  p.show(0,7n,101)
  assert.equal(n,1)
  assert.equal(p.clock.sky,undefined)
  p.advance(5001)
  p.show(0,7n,102)
  await flush()
  assert.equal(p.clock.sky,'snow')
  assert.equal(p.seen.at(-1)[2],3)
})

test('market updates in place and never replaces farm soil or weather on return',t=>{
  const log=[],listeners={},noop=()=>{}
  const globals={document:{createElement:()=>({style:{},contentWindow:{focus:noop,postMessage:m=>log.push(m)},
    addEventListener:(k,v)=>listeners[k]=v,setAttribute:noop,remove:noop})},
    addEventListener:(k,v)=>listeners[k]=v,removeEventListener:noop}
  let frame
  for(const [name,value] of Object.entries(globals)){
    const old=globalThis[name]
    globalThis[name]=value
    t.after(()=>{if(old===undefined)delete globalThis[name];else globalThis[name]=old})
  }
  const scenes=[{id:'farm-2-0',kind:'farm'},{id:'market',kind:'market'},{id:'farm-0-0',kind:'farm'}]
  const world=mountWorld({replaceChildren:f=>{frame=f}},{project:{scenes},hero:0,house:0,region:2,cast:[{}],
    plots:[{used:true,soil:{percent:23}}],weather:'snow',marketWeather:'rain'},noop)
  try{
    function boot(){
      listeners.load()
      listeners.message({source:frame.contentWindow,origin:'null',data:{channel:'blockshire:world:3',type:'ready'}})
      return log.at(-1).state.weather
    }
    assert.equal(boot(),'snow')
    world.travel('market')
    assert.equal(boot(),'rain')
    assert.equal(log.at(-1).state.plots[0].soil.percent,23)
    const street=frame
    for(const marketWeather of ['thunder','fair','snow']){
      world.update({marketWeather})
      assert.equal(frame,street)
      assert.equal(log.at(-1).state.weather,marketWeather)
    }
    world.travel('farm')
    assert.equal(boot(),'snow')
    world.update({region:0,weather:'rain'})
    assert.equal(boot(),'rain')
    world.travel('market')
    assert.equal(boot(),'rain')
    world.update({weather:'fair'})
    assert.equal(log.at(-1).state.weather,'fair')
  }finally{world.destroy()}
})

test('published market uses the farm particles after outdoor lighting and before UI, with no weather indoors',()=>{
  const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
  const walk=runtime.slice(runtime.indexOf('async function createWalk('),runtime.indexOf('return {createWalk}'))
  assert.match(walk,/if\(rooms\?\.active\)return rooms\.draw\(t\)[\s\S]*square\.afterLight[^\n]+\n +drawMarketWeather\(c,view,reduced\?0:t,live\.weather,particles\)\s+if\(!ui.hidden\)/)
  const start=runtime.indexOf('"estate/ambient.mjs":()=>')
  const factory=runtime.slice(start,runtime.indexOf('\n},\n"',start)+2)
  const {particles}=runInNewContext('({'+factory+'})["estate/ambient.mjs"]()')
  for(const view of [{x:2150,y:760,w:1080,h:720},{x:750,y:580,w:404,h:902},{x:-280,y:-21,w:2650,h:1100}]){
    const marks=[]
    const ctx={save(){},restore(){},translate(){},scale(){},fillRect(){marks.push(this.fillStyle)}}
    drawMarketWeather(ctx,view,1,'fair',particles)
    assert.equal(marks.length,0)
    for(const weather of ['rain','thunder','snow']){
      marks.length=0
      drawMarketWeather(ctx,view,1,weather,particles)
      assert.ok(marks.filter(c=>c===(weather==='snow'?'#fcffff':'#d0ebff')).length>40)
    }
  }
})
