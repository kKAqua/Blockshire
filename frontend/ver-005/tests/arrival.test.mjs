import test from 'node:test'
import assert from 'node:assert/strict'
import {createArrival} from '../game/arrival.mjs'

function fixture(t,reduced=true){
  const listeners=new Set(),messages=[],events=[],frames=[]
  let controller
  const elements={splash:{},game:{},draw:{},admission:{replaceChildren(){}},
    world:{style:{},setAttribute(k,v){this[k]=v},replaceChildren(...nodes){frames.splice(0,frames.length,...nodes)},
      append(f){frames.push(f)},get lastElementChild(){return frames.at(-1)},
      closest:()=>elements.game.inert?elements.game:null}}
  const body={dataset:{}}
  const globals={
    document:{body,getElementById:id=>elements[id],createElement:()=>{
      const handlers={}
      return {style:{},setAttribute(){},remove(){const i=frames.indexOf(this);if(i>=0)frames.splice(i,1)},
        addEventListener:(k,v)=>handlers[k]=v,emit:k=>handlers[k](),
        contentWindow:{focus(){events.push('focus')},postMessage:m=>messages.push(m)}}
    }},
    addEventListener:(k,v)=>listeners.add(v),removeEventListener:(k,v)=>listeners.delete(v),
    matchMedia:()=>({matches:reduced})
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
  function send(type,action,frame=frames.at(-1)){
    for(const listener of listeners)listener({source:frame.contentWindow,origin:'null',data:{channel:'blockshire:world:3',type,action}})
  }
  function ready(frame=frames.at(-1)){frame.emit('load');send('ready',undefined,frame)}
  function enter(options){
    controller=arrival.attach(elements.world,{...arrival.defaults(design),...options},kind=>events.push(kind))
    arrival.enter(()=>controller.focus())
  }
  return {arrival,design,elements,ready,enter,send,messages,events,frames,get frame(){return frames.at(-1)}}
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
  f.enter({region:0})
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
  f.enter({region:1})
  assert.notEqual(f.frame,old)
  f.ready()
  await Promise.resolve()
  assert.equal(f.messages.filter(m=>m.type==='boot').at(-1).gear.region,1)
  assert.equal(f.events.filter(kind=>kind==='scene').length,1)
})

test('wallet staging waits for the new farm, then Enter adopts that exact frame without a second boot',async t=>{
  const f=fixture(t)
  f.ready()
  const {arrival,elements,frame:original}=f
  const options={...arrival.defaults(f.design),region:1,plots:[{used:true,crop:3,percent:48}]}
  let settled=false
  const pending=arrival.stage(options).then(ok=>{settled=true;return ok})
  const incoming=f.frame
  assert.deepEqual(f.frames,[original,incoming])
  assert.equal(incoming.style.opacity,'0')
  incoming.emit('load')
  assert.equal(f.messages.at(-1).gear.region,1)
  assert.equal(f.messages.at(-1).state.plots[0].percent,48)
  f.send('ready',undefined,original)
  await Promise.resolve()
  assert(!settled)
  assert.equal(elements.world['aria-label'],'Farm 0')
  f.send('ready')
  assert.equal(await pending,true)
  assert.deepEqual(f.frames,[incoming])
  assert.equal(incoming.style.opacity,'1')
  assert.equal(elements.world['aria-label'],'Farm 1')
  assert.equal(arrival.phase(),'welcome')
  assert(!elements.splash.hidden&&elements.game.inert)
  f.send('action','well')
  assert.deepEqual(f.events,[])
  f.enter(options)
  await Promise.resolve()
  assert.equal(f.frame,incoming)
  assert.equal(f.messages.filter(m=>m.type==='boot').length,2)
  assert.equal(arrival.phase(),'playing')
  f.send('action','well')
  assert.deepEqual(f.events,['focus','scene','well'])
})

test('a replacement or a disconnect cancels a pending farm and ignores late frames',async t=>{
  const f=fixture(t)
  f.ready()
  const {arrival,design,frame:original}=f
  const first=arrival.stage({...arrival.defaults(design),region:1})
  const stale=f.frame
  const second=arrival.stage(arrival.defaults(design))
  const next=f.frame
  assert.equal(await first,false)
  f.ready(stale)
  assert.deepEqual(f.frames,[original,next])
  arrival.home(design,undefined,true)
  assert.equal(await second,false)
  const reset=f.frame
  assert.notEqual(reset,original)
  f.ready(next)
  assert.equal(arrival.phase(),'loading')
  assert.deepEqual(f.frames,[reset])
  f.ready()
  assert.equal(arrival.phase(),'welcome')
  assert.deepEqual(f.messages.filter(m=>m.type==='boot').map(m=>m.gear.region),[0,0])
})

function pauseFade(frame){
  let finish,cancelled=false
  const finished=new Promise(resolve=>{finish=resolve})
  frame.animate=()=>({finished,cancel(){cancelled=true;finish()}})
  return {finish,get cancelled(){return cancelled}}
}

test('a wardrobe-only sync keeps the previous farm visible until the new sprite has faded in',async t=>{
  const f=fixture(t,false)
  f.ready()
  const {arrival,design,frame:original}=f
  const art={'hero.png':'new pixels'},cast=[{sheet:'hero.png'}]
  let settled=false
  const pending=arrival.stage({...arrival.defaults(design),art,cast}).then(ok=>{settled=true;return ok})
  const incoming=f.frame,fade=pauseFade(incoming)
  f.ready()
  await Promise.resolve()
  assert(!settled)
  assert.equal(f.messages.at(-1).art,art)
  assert.deepEqual(f.frames,[original,incoming])
  fade.finish()
  assert.equal(await pending,true)
  assert.deepEqual(f.frames,[incoming])
  assert.equal(arrival.phase(),'welcome')
  assert(f.elements.game.inert)
})

test('cancelling mid-fade keeps the welcome scene and never promotes the staged frame',async t=>{
  const f=fixture(t,false)
  f.ready()
  const {arrival,design,frame:original}=f
  const pending=arrival.stage({...arrival.defaults(design),region:1})
  const fade=pauseFade(f.frame)
  f.ready()
  assert.deepEqual(f.frames,[original,f.frame])
  arrival.home(design)
  assert.equal(await pending,false)
  await Promise.resolve()
  assert(fade.cancelled)
  assert.deepEqual(f.frames,[original])
  assert.equal(f.elements.world['aria-label'],'Farm 0')
  assert(f.elements.game.inert)
})

test('a failed wallet scene leaves the original backdrop inert and a fresh attempt can succeed',async t=>{
  const f=fixture(t)
  f.ready()
  const {arrival,design,frame:original}=f
  const options={...arrival.defaults(design),region:1}
  for(const fail of [()=>f.frame.emit('error'),()=>f.send('error')]){
    const pending=arrival.stage(options)
    const failed=f.frame
    fail()
    await assert.rejects(pending,/could not be displayed/)
    f.ready(failed)
    assert.deepEqual(f.frames,[original])
    assert.equal(arrival.phase(),'welcome')
    assert(f.elements.game.inert)
  }
  const retry=arrival.stage(options)
  f.ready()
  assert.equal(await retry,true)
  assert.equal(f.elements.world['aria-label'],'Farm 1')
  assert.deepEqual(f.events,[])
})
