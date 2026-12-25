import test from 'node:test'
import assert from 'node:assert/strict'
import {createArrival} from '../game/arrival.mjs'

function fixture(t){
  const handlers={},messages=[],events=[]
  let frame,controller
  const elements={splash:{},game:{},draw:{},admission:{replaceChildren(){}},
    world:{style:{},setAttribute(){},replaceChildren(f){frame=f},
      closest:()=>elements.game.inert?elements.game:null}}
  const body={dataset:{}}
  const globals={
    document:{body,getElementById:id=>elements[id],createElement:()=>({
      style:{},setAttribute(){},remove(){},addEventListener:(k,v)=>handlers[k]=v,
      contentWindow:{focus(){events.push('focus')},postMessage:m=>messages.push(m)}})},
    addEventListener:(k,v)=>handlers[k]=v,removeEventListener(){},matchMedia:()=>({matches:true})
  }
  t.after(()=>{if(controller)controller.destroy();else arrival.direct()})
  for(const [key,value] of Object.entries(globals)){
    const before=globalThis[key]
    globalThis[key]=value
    t.after(()=>{if(before===undefined)delete globalThis[key];else globalThis[key]=before})
  }
  const design={project:{scenes:[0,1].map(region=>({name:'Farm '+region,id:'farm-'+region+'-0',kind:'farm'}))},cast:[{}],art:{}}
  const arrival=createArrival()
  arrival.home(design)
  const send=(type,action)=>handlers.message({source:frame.contentWindow,origin:'null',data:{channel:'blockshire:world:3',type,action}})
  function ready(){handlers.load();send('ready')}
  function enter(region){
    controller=arrival.attach(elements.world,{...design,hero:0,house:0,region},kind=>events.push(kind))
    arrival.enter(()=>controller.focus())
  }
  return {arrival,design,elements,ready,enter,send,messages,events,get frame(){return frame}}
}

test('welcome, cancel, practice draw and farm share one scene and keep input locked until play',async t=>{
  const f=fixture(t)
  const {arrival,design,frame,elements,events}=f
  f.ready()
  assert.equal(arrival.phase(),'welcome')
  assert.equal(elements.game.inert,true)
  assert.deepEqual(events,[])
  arrival.show('activation')
  assert.equal(elements.admission.hidden,false)
  assert.equal(elements.splash.inert,true)
  arrival.home(design)
  assert.equal(elements.splash.inert,false)
  arrival.show('activation')
  arrival.show('draw')
  assert.equal(elements.draw.hidden,false)
  f.send('action','well')
  assert.deepEqual(events,[])
  f.enter(0)
  await Promise.resolve()
  assert.equal(arrival.phase(),'playing')
  assert.equal(elements.game.inert,false)
  assert.equal(elements.splash.hidden,true)
  assert.equal(f.frame,frame)
  assert.equal(f.messages.filter(m=>m.type==='boot').length,1)
  f.send('action','well')
  assert.deepEqual(events,['focus','scene','well'])
})

test('a different equipped farm replaces the backdrop without retaining its old scene',async t=>{
  const f=fixture(t)
  f.ready()
  const old=f.frame
  f.enter(1)
  assert.notEqual(f.frame,old)
  f.ready()
  await Promise.resolve()
  assert.equal(f.messages.filter(m=>m.type==='boot').at(-1).gear.region,1)
  assert.equal(f.events.filter(kind=>kind==='scene').length,1)
})
