import test from 'node:test'
import assert from 'node:assert/strict'
import {roomMotion,homeFrame} from '../game/world/room-camera.mjs'
import {mountWorld} from '../game/world/index.mjs'
import {basics,pack} from '../game/furniture.mjs'

const unit=470/512,left=65.5
const actor={x:left+381*unit,y:310*unit}
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' ≠ '+b)
const rect={x:334.25,y:65.5,width:825,height:550}

test('room camera projects the entire painting into the measured edit area and returns to the same follow frame',()=>{
  for(const [width,height,box] of [
    [1200,700,rect],
    [375,812,{x:6.5,y:403.25,width:363,height:242}],
    [1440,405,{x:570,y:47,width:459,height:306}]
  ]){
    const frame=homeFrame(actor,width,height,unit,null,0)
    const project=(v,x,y)=>[(x*unit+left-v.x)*width/v.w,(y*unit-v.y)*height/v.h]
    let returned=0
    const cam=roomMotion(false,()=>returned++)
    cam.target(box,100)
    assert.equal(cam.view(frame,width,height,unit,100),frame)
    const during=cam.view(frame,width,height,unit,350)
    cam.target({...box},480) // A late furniture/grid edit must not restart the zoom.
    const wide=cam.view(frame,width,height,unit,600)
    for(const [x,y] of [[0,0],[381,310],[768,512]]){
      const start=project(frame,x,y),mid=project(during,x,y),end=project(wide,x,y)
      close(end[0],box.x+box.width*x/768)
      close(end[1],box.y+box.height*y/512)
      mid.forEach((n,i)=>close(n,(start[i]+end[i])/2))
    }
    assert.equal(wide.actorScale,frame.actorScale)
    cam.target(null,620)
    assert.deepEqual(cam.view(frame,width,height,unit,870),during)
    assert.equal(returned,0)
    assert.equal(cam.view(frame,width,height,unit,1120),frame)
    assert.equal(cam.view(frame,width,height,unit,1130),frame)
    assert.equal(returned,1)
  }
})
test('mid-zoom cancellation is continuous, and reduced motion changes projection immediately',()=>{
  const frame=homeFrame(actor,1200,700,unit,null,0)
  const cam=roomMotion(false,()=>{})
  cam.target(rect,0)
  const during=cam.view(frame,1200,700,unit,190)
  cam.target(null,190)
  assert.deepEqual(cam.view(frame,1200,700,unit,190),during)
  assert.equal(cam.view(frame,1200,700,unit,700),frame)
  const instant=roomMotion(true,()=>{})
  instant.target(rect,0)
  close(instant.view(frame,1200,700,unit,0).w,1200*768*unit/rect.width)
  instant.target(null,0)
  assert.equal(instant.view(frame,1200,700,unit,0),frame)
})

test('the live room keeps its iframe, filters interactions and switches draft, cancelled and committed furniture',t=>{
  const messages=[],events=[]
  let frame,button,receive
  const host={style:{},replaceChildren:f=>{frame=f},append:b=>{button=b}}
  const globals={document:{createElement:()=>({style:{},isConnected:true,setAttribute(){},remove(){},
    addEventListener(type,fn){this[type]=fn},contentWindow:{postMessage:m=>messages.push(m),focus(){}}})},
    addEventListener(type,fn){if(type==='message')receive=fn},removeEventListener(){}}
  t.after(()=>world.destroy())
  for(const [k,v] of Object.entries(globals)){
    const old=globalThis[k]
    t.after(()=>{if(old===undefined)delete globalThis[k];else globalThis[k]=old})
    globalThis[k]=v
  }
  const base={id:'room-0-0',kind:'room',room:0,layers:[],links:[]}
  const world=mountWorld(host,{hero:0,region:0,house:0,cast:[{}],restAvailable:true,
    project:{scenes:[base,{kind:'farm',id:'farm-0-0'}]},startRoom:base.id},(...args)=>events.push(args))
  const initial=frame
  const fromScene=m=>receive({source:initial.contentWindow,origin:'null',data:{channel:'blockshire:world:3',...m}})
  initial.load()
  fromScene({type:'ready'})
  fromScene({type:'pose',x:381,y:310})
  button.onclick()
  assert.deepEqual(events.at(-1),['decorate',{room:0,pose:{x:381,y:310}}])
  assert.equal(world.arrange({rect,words:[-1]}),false)
  assert(world.arrange({rect,words:basics(0)}))
  assert(frame.inert&&button.hidden)
  fromScene({type:'link',id:'game:closet1'})
  fromScene({type:'action',action:'bag'})
  assert.equal(events.length,2)
  world.arrange({rect,words:[],grid:false})
  assert.deepEqual(messages.at(-1).props,[])
  assert.equal(messages.at(-1).grid,false)
  world.arrange(null)
  assert(!frame.inert&&!button.hidden)
  assert.equal(messages.at(-1).rect,null)
  assert.equal(messages.at(-1).props.length,2)
  const words=[pack({room:0,id:2,turn:2,x:560,y:352})]
  world.arrange({rect,words})
  const moved=messages.at(-1)
  assert.equal(moved.props[0].turn,2)
  assert.equal(moved.layers.length,1)
  assert.equal(moved.layers[0].x,left+560*unit)
  world.update({decor:words})
  assert.equal(messages.at(-1),moved)
  world.arrange(null)
  assert.equal(messages.at(-1).rect,null)
  fromScene({type:'link',id:'game:closet0'})
  assert.equal(events.at(-1)[0],'wardrobe')
  world.update({decor:[]})
  assert.deepEqual(messages.at(-1).props,[])
  assert.equal(messages.filter(m=>m.type==='boot').length,1)
  assert.equal(frame,initial)
  assert.deepEqual(base.layers,[])
  assert(world.travel('farm'))
  frame.load()
  receive({source:frame.contentWindow,origin:'null',data:{channel:'blockshire:world:3',type:'ready'}})
  assert.equal(world.arrange({rect,words}),false)
})
