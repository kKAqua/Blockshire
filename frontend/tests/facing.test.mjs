import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bindFacing} from '../web/src/estate/facing.mjs'

function setup(){
  const win=new EventTarget(),canvas=new EventTarget(),abort=new AbortController()
  const box={left:80,top:90,width:800,height:600}
  let reads=0
  canvas.ownerDocument={defaultView:win}
  canvas.getBoundingClientRect=()=>{reads++;return {...box}}
  const facing=bindFacing(canvas,abort.signal)
  const view={x:100,y:50,w:400,h:300}
  const state={actor:{x:300,y:220,face:'front',stride:27,walk:false},indoor:false,house:0}
  function emit(x,y,type='pointermove',pointerType='mouse'){
    const e=Object.assign(new Event(type),{
      pointerType,clientX:x+box.left,clientY:y+box.top
    })
    canvas.dispatchEvent(e)
  }
  function tick(){
    facing.update(state,view)
    return state.actor?.face
  }
  return {emit,tick,view,state,box,win,abort,reset:facing.reset,reads:()=>reads}
}

test('the mouse turns the character in all four directions without moving it',()=>{
  const {emit,tick,state}=setup()
  const before={...state.actor}
  for(const [x,y,face] of [[700,300,'right'],[100,300,'left'],[400,100,'back'],[400,530,'front']]){
    emit(x,y)
    assert.equal(tick(),face)
    assert.deepEqual(state.actor,{...before,face})
  }
})

test('a stationary mouse follows world movement and camera motion without frame layout reads',()=>{
  const {emit,tick,view,state,reads}=setup()
  emit(500,300,'pointerenter')
  assert.equal(tick(),'right')
  state.actor.walk=true
  state.actor.x+=125
  assert.equal(tick(),'left')
  view.x+=75
  view.y-=60
  for(let i=0;i<60;i++){
    state.actor.face='right'
    assert.equal(tick(),'back')
  }
  assert.equal(reads(),1)
})

test('interior aim accounts for each room scale and can use a supplied scale',()=>{
  const {emit,tick,state,reset}=setup()
  state.indoor=true
  for(const [house,scale] of [[0,1.83],[1,1.53],[2,1.39],[2,2.5]]){
    reset()
    state.house=house
    state.actorScale=scale===2.5?scale:undefined
    emit(424,340-40*scale)
    assert.equal(tick(),'right')
    emit(400,340-40*scale+28)
    assert.equal(tick(),'front')
  }
})

test('diagonal hysteresis and a central dead zone keep the last stable facing',()=>{
  const {emit,tick,state}=setup()
  for(const [x,y,face] of [[500,380,'right'],[500,401,'right'],[500,425,'front'],[500,398,'front'],[400,299,'front'],[389,300,'left']]){
    state.actor.face='back'
    emit(x,y)
    assert.equal(tick(),face)
  }
})

test('touch, pen, leaving the canvas, pause and focus loss hand direction back to walking',()=>{
  const {emit,tick,state,win,reset}=setup()
  for(const cancel of [
    ()=>emit(10,300,'pointerdown','touch'),
    ()=>emit(10,300,'pointermove','pen'),
    ()=>emit(10,300,'pointerleave'),
    ()=>emit(10,300,'pointercancel'),
    ()=>emit(810,300),
    ()=>win.dispatchEvent(new Event('blur')),
    reset
  ]){
    emit(20,300,'pointerdown')
    assert.equal(tick(),'left')
    cancel()
    state.actor.face='back'
    assert.equal(tick(),'back')
  }
})

test('resize and scroll reproject a still mouse, disposal stops tracking',()=>{
  const {emit,tick,state,win,box,abort}=setup()
  emit(500,300)
  assert.equal(tick(),'right')
  box.width=1200
  win.dispatchEvent(new Event('resize'))
  assert.equal(tick(),'left')
  box.top+=200
  win.dispatchEvent(new Event('scroll'))
  assert.equal(tick(),'back')
  abort.abort()
  state.actor.face='front'
  emit(40,300)
  assert.equal(tick(),'front')
  state.actor=null
  assert.equal(tick(),undefined)
})
