import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createRiverInterior} from '../game/world/river-interior.mjs'

const source=['core','shops','stalls','smithyard','heritage','inn','workshops','rooms','path','plaza']
  .map(file=>readFileSync(new URL('../../../tools/toolbox/studio/buildings/'+file+'.js',import.meta.url),'utf8'))
  .join('\n')

function mount(reduced=false){
  const buttons=new Set(),fields={},served=[],exits=[],camera={},actor={},inspections=[]
  const paint={createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
    save(){},restore(){},putImageData(){},
    setTransform(k,b,c,d,x,y){if(k!==1||x||y)Object.assign(camera,{k,x,y})},
    translate(){},fillRect(){},clearRect(){},
    drawImage(){},beginPath(){},rect(){},fill(){},ellipse(){},stroke(){}}
  function node(){
    const events={}
    return {style:{},firstElementChild:{style:{}},dataset:{},classList:{remove(){},toggle(){}},getContext:()=>paint,focus(){},setAttribute(){},
      setPointerCapture(){},append(item){if(this===document.body)buttons.add(item)},remove(){buttons.delete(this)},
      addEventListener:(type,fn)=>events[type]=fn,
      emit:(type,data)=>events[type]({preventDefault(){},stopImmediatePropagation(){},...data})}
  }
  const document={body:node(),createElement:node,getElementById:id=>fields[id]??=node()}
  const env={document,atob,innerWidth:1280,innerHeight:800,makeWishingPool(){},
    ImageData:class{},matchMedia:()=>({matches:reduced}),...node()}
  // Exercise the real meshes, collision shapes, transformed stops and character
  // masks, using smaller Studio rasters to keep CI independent of GPU support.
  const create=runInNewContext(source+`
    const real=renderSite
    renderSite=(s,m,t)=>globalThis.room=real(s,m,t,{w:420,h:290,fit:true})
    ;(${createRiverInterior.toString()})`,env)
  const scene={...node(),width:1280,height:800}
  const inside=create({scene,c:paint,hero:()=>2,scale:()=>1,
    cast(id,x,y,face,size){assert.equal(id,2);Object.assign(actor,{x,y,size})},
    heroAt(u,b,x,y,pitch){
      return Math.abs(u-x)<12*pitch&&b<=y&&b>=y-40*pitch
    },
    inspectSelf:()=>inspections.push(inside.upper),
    serve:id=>served.push(id),leave:id=>exits.push(id)})
  const el=kind=>[...buttons].find(b=>b.dataset.roomStop===kind)
  const advance=(n=280)=>{
    for(let i=0;i<n;i++)inside.update(1/30)
    inside.draw(3)
  }
  return {inside,served,exits,el,advance,scene,env,buttons,camera,actor,inspections,fields,body:document.body}
}

test('the tailor curtain and mirror share one fitting sign and support touch, approach and E',()=>{
  const {inside,scene,env,el,advance,served,fields,camera,buttons}=mount(true)
  inside.enter('tailor')
  env.emit('keydown',{code:'Digit0'})
  advance()
  assert.equal([...buttons].filter(b=>b.dataset.roomStop==='fitting').length,1)
  assert.equal(el('fitting').title,'Fitting Room')
  function point(name,height){
    const {x,z}=env.room.parts.find(p=>p.name===name)
    const [u,v]=env.room.V([x,height,z])
    return {button:0,isPrimary:true,pointerId:7,pointerType:'touch',
      clientX:camera.x+camera.k*u,clientY:camera.y+camera.k*v}
  }
  for(const [name,height] of [['Gold fitting mirror',20],['Velvet fitting booth',29]]){
    const e=point(name,height)
    scene.emit('pointermove',{...e,pointerType:'mouse'})
    assert.equal(fields.hint.textContent,'Fitting Room')
    scene.emit('pointerdown',e)
    scene.emit('pointerup',e)
    assert.deepEqual(served,[])
    advance()
    assert.deepEqual(served,['tailor'])
    assert.equal(fields.near.hidden,false)
    assert.match(fields.talk.textContent,/Fitting Room/)
    env.emit('keydown',{code:'KeyE'})
    advance()
    assert.deepEqual(served,['tailor','tailor'])
    served.length=0
  }
  el('merchant').onclick()
  advance()
  el('fitting').onclick()
  inside.stop()
  advance()
  assert.deepEqual(served,['tailor'])
  el('fitting').onclick()
  advance()
  assert.deepEqual(served,['tailor','tailor'])
  assert(!inside.upper)
})

test('both shop floors pick the character at the rendered zoom without stealing drags or serving the shop',()=>{
  const {inside,scene,advance,el,served,camera,actor,inspections}=mount(true)
  inside.enter('tailor')
  function tap(drag=false){
    const e={button:0,isPrimary:true,pointerId:5,pointerType:'touch',
      clientX:camera.x+actor.x*camera.k,clientY:camera.y+(actor.y-actor.size*.65)*camera.k}
    scene.emit('pointerdown',e)
    if(drag)scene.emit('pointermove',{...e,clientX:e.clientX+20})
    scene.emit('pointerup',e)
  }
  advance()
  tap(true)
  assert.deepEqual(inspections,[])
  tap()
  assert.deepEqual(inspections,[false])
  el('stair').onclick()
  advance()
  scene.emit('wheel',{deltaY:-180})
  advance(1)
  tap()
  assert.deepEqual(inspections,[false,true])
  assert.deepEqual(served,[])
})

test('all five buildings require an explicit conversation and have a two-way stair and front exit',()=>{
  const {inside,served,exits,el,advance,buttons,body}=mount()
  assert(!inside.enter('trade'))
  for(const id of ['tavern','forge','fishery','tailor','furnisher']){
    assert(inside.enter(id))
    assert(!inside.enter(id))
    assert.equal(body.dataset.interior,id)
    advance()
    assert.equal(served.length,0)
    assert.equal(el('merchant').hidden,false)
    assert.equal(!!el('fitting'),id==='tailor')
    el('merchant').onclick()
    assert.equal(served.length,0)
    advance()
    assert.deepEqual(served,[id])
    el('stair').onclick()
    advance()
    assert.equal(inside.upper,true)
    assert.equal(body.dataset.floor,'upper')
    assert(!el('merchant')&&!el('exit')&&!el('fitting'))
    el('stair').onclick()
    advance()
    assert.equal(inside.upper,false)
    el('exit').onclick()
    advance()
    assert.deepEqual(exits,[id])
    assert.deepEqual(served,[id])
    assert(!inside.active&&buttons.size===0)
    assert.equal(body.dataset.interior,undefined)
    exits.length=served.length=0
  }
})

test('the entrance opens on the full room, eases in and tracks the walk without restarting on stairs',()=>{
  const {inside,el,advance,camera,env,served}=mount()
  inside.enter('furnisher')
  advance(0)
  const wide=camera.k
  inside.update(.42)
  advance(6)
  assert.equal(camera.k,wide,'a slow first render must not skip the opening view')
  advance(16)
  const mid=camera.k
  advance(25)
  const {k,x,y}=camera
  assert(wide<mid&&mid<k&&k>wide*1.5)
  el('merchant').onclick()
  advance(14)
  assert.equal(camera.k,k)
  assert(Math.hypot(camera.x-x,camera.y-y)>10,'camera should move along with the player')
  advance()
  assert.deepEqual(served,['furnisher'])
  el('stair').onclick()
  advance()
  assert(inside.upper&&camera.k>wide*1.5)
  env.emit('keydown',{code:'Escape'})
  inside.enter('furnisher')
  advance(0)
  assert.equal(camera.k,wide)
})

test('manual control overrides arrival zoom, 0 restores follow and reduced motion skips the intro',()=>{
  const {inside,advance,scene,camera,env,buttons}=mount()
  inside.enter('tailor')
  advance(0)
  const wide=camera.k
  advance(13)
  scene.emit('wheel',{deltaY:-100})
  advance(1)
  const manual=camera.k
  advance(50)
  assert.equal(camera.k,manual)
  env.emit('keydown',{code:'Digit0'})
  advance(1)
  assert.equal(camera.k,wide)
  env.emit('keydown',{code:'Digit0'})
  advance(45)
  const reduced=mount(true)
  reduced.inside.enter('tailor')
  reduced.advance(0)
  assert.equal(camera.k,reduced.camera.k)
  assert(camera.k>manual)
  scene.width=env.innerWidth=390
  scene.height=env.innerHeight=844
  advance(1)
  for(const b of buttons){
    const [x,y]=b.style.transform.match(/-?\d+/g).map(Number)
    assert(!b.hidden&&x>=0&&y>=0&&x+38<=scene.width&&y+38<=scene.height)
  }
})

test('Editor upstairs arrival, keyboard return, cancelling a shop approach and escaping leave no active room',()=>{
  const {inside,served,exits,el,advance,env}=mount(true)
  inside.enter('tailor',true)
  advance()
  assert(!el('merchant'))
  env.emit('keydown',{code:'KeyE'})
  advance()
  assert.equal(inside.upper,false)
  el('merchant').onclick()
  inside.stop()
  advance()
  assert(!served.length)
  env.emit('keydown',{code:'Escape'})
  assert(!inside.active)
  assert.deepEqual(exits,['tailor'])
})


test('guided visits walk downstairs and reach the real attendant or exit before dispatch',()=>{
  const {inside,served,exits,advance}=mount()
  assert(inside.enter('tavern',true))
  assert(!inside.approach('merchant'))
  assert(inside.approach('stair'))
  assert(inside.busy)
  advance()
  assert(!inside.upper&&!inside.busy)
  assert(inside.approach('merchant'))
  assert.deepEqual(served,[])
  inside.stop()
  advance()
  assert.deepEqual(served,[])
  assert(inside.approach('merchant'))
  advance()
  assert.deepEqual(served,['tavern'])
  assert(inside.approach('exit'))
  assert.deepEqual(exits,[])
  advance()
  assert.deepEqual(exits,['tavern'])
})
