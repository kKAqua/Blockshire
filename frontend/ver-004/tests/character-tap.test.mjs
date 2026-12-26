import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {makeFoliage} from '../game/world/foliage.mjs'

const runtime=readFileSync(new URL('../game/world/runtime.js',import.meta.url),'utf8')
function section(start,end){
  const a=runtime.indexOf(start),b=runtime.indexOf(end,a)
  assert(a>=0&&b>a,start)
  return runtime.slice(a,b)
}
const adapter=section('function buildScene({scene,gear,cast','function followCompanion(image)')
const input=section('const proj=({clientX,clientY})',"on(canvas,'pointerleave'")
function mount(kind,visiting=false,scene={}){
  const messages=[],events={},targets=[],layers={}
  const canvas={style:{},focus(){},setPointerCapture(){},
    getBoundingClientRect:()=>({left:12,top:8,width:960,height:480})}
  const s={actor:{x:288,y:177},actorScale:kind==='room'?1.5:1}
  const view={x:140,y:42,w:320,h:160,actor:s.actor,baseScale:s.actorScale}
  const env={makeFoliage,canvas,s,view,URLSearchParams,innerWidth:960,innerHeight:480,
    document:{body:{classList:{add(){}}},createElement:()=>({style:{},append(){},setAttribute(){}})},
    $:id=>id==='#placed'?{replaceChildren:(...els)=>{layers.elements=els}}:{},
    addEventListener(){},send:m=>messages.push(m),followCompanion(){},hint(){},allowed:()=>'',reduced:true,
    clamp:(v,min,max)=>Math.min(max,Math.max(min,v)),on:(el,k,fn)=>{events[k]=fn},
    editing:()=>env.BS.arranging,blocked:()=>false,stop(){},hooks:{},pick(){},go:p=>targets.push(p),
    args:{scene:{kind,settings:{},...scene},state:{visiting},gear:{hero:0},seen:[],cast:[{
      clips:{'front-idle':{stops:[[0,0,300]],length:300}},cell:[32,42],anchor:[16,40]
    }]}}
  runInNewContext(adapter+'\nlet drag,cursor;this.BS=buildScene(args);BS.environment();BS.done();BS.world(view);\n'+input,env)
  messages.length=0
  const point=(x,y)=>({button:0,pointerId:2,isPrimary:true,pointerType:'touch',detail:1,
    clientX:12+(s.actor.x+x*s.actorScale-view.x)*3,clientY:8+(s.actor.y+y*s.actorScale-view.y)*3})
  function tap(e,drag=false){
    events.pointerdown(e)
    if(drag)events.pointermove({...e,clientX:e.clientX+35})
    events.pointerup(e)
  }
  return {point,tap,events,messages,targets,layers,s,bs:env.BS}
}

test('the visible character opens the self card on farms, ranches and rooms including read-only visits',()=>{
  for(const kind of ['farm','ranch','room'])for(const visiting of [false,true]){
    const {point,tap,messages,targets}=mount(kind,visiting)
    for(const y of [-33,-16,0])tap(point(3,y))
    assert.deepEqual(messages.map(m=>[m.type,m.cmd,m.id]),Array(3).fill(['plaza','inspect','self']))
    assert.equal(targets.length,0)
    tap(point(18,-18))
    tap(point(0,7))
    assert.equal(targets.length,2)
  }
})

test('joystick gestures, hidden sprites and decorating cannot open a character card',()=>{
  const {point,tap,messages,bs,s,targets}=mount('room')
  tap(point(0,-20),true)
  bs.arranging=true
  tap(point(0,-20))
  assert.equal(targets.length,0)
  bs.arranging=false
  s.heroHidden=true
  tap(point(0,-20))
  assert.equal(targets.length,1)
  assert.equal(messages.length,0)
})

test('a resting character and the rest of the bed retain separate actions',()=>{
  const layers=[{type:'npc',actor:0,id:'game:rest-sprite'},{type:'hot',id:'game:rest'}]
  const links=layers.map(n=>({id:'game:rest',trigger:'click',source:n.id}))
  const result=mount('room',false,{layers,links,settings:{props:{hero:{hidden:true}}},interior:{sleeping:true}})
  for(const el of result.layers.elements)el.onclick(result.point(0,-22))
  assert.deepEqual(result.messages.map(m=>[m.type,m.id]),[['plaza','self'],['link','game:rest']])
})
