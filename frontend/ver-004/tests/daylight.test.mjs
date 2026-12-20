import test from 'node:test'
import assert from 'node:assert/strict'
import {createSunClock,sunAt,paintSky} from '../game/world/sunlight.mjs'
import {mountWorld} from '../game/world/index.mjs'

test('06:00 and 18:00 are midpoints with no discontinuity, including the 899–0 rollover',()=>{
  assert.equal(sunAt(225).dark,0)
  assert.equal(sunAt(675).dark,1)
  assert.equal(sunAt(0).dark,.5)
  assert.equal(sunAt(450).dark,.5)
  assert.equal(sunAt(0).dawn,true)
  assert.equal(sunAt(450).dawn,false)
  for(let t=0;t<900;t++){
    const a=sunAt(t),b=sunAt((t+1)%900)
    for(const key of ['sun','dark','lamps','violet','fireflies','butterflies']){
      assert.ok(a[key]>=0&&a[key]<=1)
      assert.ok(Math.abs(a[key]-b[key])<.04,key+' at '+t)
    }
    if(t>=375&&t<525)assert.ok(a.dark<b.dark)
    if(t>=825||t<75)assert.ok(a.dark>b.dark)
  }
})

test('light stays inside the last observed interval and retargets without jumping',()=>{
  for(const ms of [400,2000]){
    const clock=createSunClock()
    clock.set(895,0,ms)
    clock.set(5,ms,ms)
    assert.equal(clock.at(ms),895)
    assert.equal(clock.at(ms*1.5),0)
    clock.set(9,ms*1.5,ms)
    assert.equal(clock.at(ms*1.5),0)
    assert.equal(clock.at(ms*2),4.5)
    clock.set(900,ms*2,ms)
    assert.equal(clock.at(ms*100),9)
  }
})

test('morning and evening have different light directions, softer in rain and indoors',()=>{
  function grade(t,weather,indoor){
    const calls=[]
    const ctx={
      save(){},restore(){},createLinearGradient(...args){return {args,addColorStop(){}}},
      fillRect(){calls.push({ink:this.fillStyle,opacity:this.globalAlpha})}
    }
    paintSky(ctx,sunAt(t,weather),0,0,768,512,'#0e164d8c',indoor)
    return calls
  }
  const east=grade(0).at(-1),west=grade(450).at(-1)
  assert.equal(east.ink.args[0],768)
  assert.equal(west.ink.args[0],0)
  for(const w of ['rain','thunder','snow'])assert.ok(grade(0,w).at(-1).opacity<east.opacity)
  assert.ok(grade(450,'fair',true).at(-1).opacity<west.opacity)
  assert.deepEqual(grade(225),[])
  assert.deepEqual(grade(675),[{ink:'#0e164d8c',opacity:1}])
})

test('ticking does not reload the scene. Only the day tick and cadence enter the light message',t=>{
  const log=[],handlers={},sync=[]
  const dom={document:{createElement:()=>({style:{},setAttribute(){},remove(){},
    contentWindow:{focus(){},postMessage:msg=>log.push(msg)},addEventListener:(k,v)=>handlers[k]=v})},
    addEventListener:(k,v)=>handlers[k]=v,removeEventListener(){}}
  let world
  t.after(()=>world?.destroy())
  for(const [k,v] of Object.entries(dom)){
    const old=globalThis[k]
    globalThis[k]=v
    t.after(()=>{if(old===undefined)delete globalThis[k];else globalThis[k]=old})
  }
  let frame
  world=mountWorld({replaceChildren:f=>{frame=f}},
    {project:{scenes:[{id:'farm-0-0',kind:'farm'}]},cast:[{}],hero:0,region:0,house:0,
      plaza:{syncLight:s=>sync.push(s),leave(){},destroy(){}},dayBlock:899,night:true,lightStep:400},()=>{})
  handlers.load()
  assert.equal(log[0].dayBlock,899)
  world.update({dayBlock:0,night:false})
  handlers.message({source:frame.contentWindow,origin:'null',data:{channel:'blockshire:world:3',type:'ready'}})
  assert.deepEqual(log.map(x=>x.type),['boot','light','update'])
  assert.equal(log.at(-1).state.night,false)
  world.update({dayBlock:2,balance:345n})
  world.update({dayBlock:2})
  assert.equal(log.length,4)
  assert.deepEqual(log.at(-1),{channel:'blockshire:world:3',type:'light',dayBlock:2,lightStep:400})
  assert.deepEqual(sync.at(-1),{dayBlock:2,lightStep:400,night:false})
})
