// Node smoke test of the published player against real sprites and maps.
// node test.mjs path/to/editor/runtime/art. Requires @napi-rs/canvas.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createRequire} from 'node:module'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
import {mountWorld,readInteraction,resolveScene} from './index.mjs'
import {publishedDesign} from '../design.mjs'

const {createCanvas,Image:BaseImage}=createRequire(import.meta.url)('@napi-rs/canvas')
const root=resolve(process.argv[2]||'editor/runtime/art')
const origin='https://kkaqua.github.io'
const prefix=origin+'/Blockshire/editor/art/'
const channel='blockshire:world:3'
const data=publishedDesign([])
const {project,cast}=data
const art=Object.fromEntries(Object.entries(data.art).map(([k,v])=>[k,v.replace(/^file:.*\/editor\/art\//,prefix)]))
const code=new Script(readFileSync(new URL('runtime.js',import.meta.url),'utf8'))
const noop=()=>{}
const animals=['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const plots=Array.from({length:9},(_,i)=>({locked:i===8,used:i<8,crop:i,mature:i%3===0,dead:i===7,watered:i%2===0,percent:i*11}))
const pens=[0,1,2].map((slot)=>({slot,species:animals[slot],level:slot*45,capacity:100,fill:slot*.45,
  animals:[{occupied:true,dead:slot===1,hungry:slot===2},{occupied:slot>0,resolved:true},{occupied:slot>1,dead:slot===2}]}))
const state={plots,pens,night:false,weather:'fair',follower:{species:0}}
const missing=new Set()
class Image extends BaseImage{
  set src(url){
    if(!url.startsWith(prefix))throw Error('Unexpected image location: '+url.slice(0,80))
    let path=join(root,url.slice(prefix.length))
    if(!existsSync(path)&&path.includes('-bark.png')){
      missing.add(url)
      path=path.replace('-bark.png','.webp')
    }
    assert(existsSync(path),path)
    super.src=path
  }
}
const emitter=()=>{const events={}
  return {addEventListener:(name,fn)=>(events[name]??=[]).push(fn),fire(name,props={}){
    const e={target:this,type:name,preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stop=true},...props}
    for(const fn of events[name]||[]){if(e.stop)break;fn(e)}
  }}
}
async function sceneTest(id,hero=7,width=900,height=540){
  const scene=project.scenes.find(s=>s.id===id)
  const gear={hero,house:scene.house??0,region:scene.region??0}
  const messages=[],nodes=new Map(),frame=[]
  const parent={postMessage(m,target){assert.equal(target,origin);messages.push(m)}}
  const element=(name)=>Object.assign(name==='canvas'?createCanvas(1,1):{},emitter(),{
    hidden:true,style:{},firstElementChild:{style:{}},classList:{contains:()=>false,toggle:noop},
    setAttribute(k,v){this[k]=v},append:noop,replaceChildren(...nodes){this.children=nodes},focus:noop,setPointerCapture:noop,
    getBoundingClientRect:()=>({left:0,top:0,x:0,y:0,width,height}),
    clientWidth:width,clientHeight:height,textContent:'',offsetWidth:100,offsetHeight:30
  })
  const canvas=element('canvas')
  const document={...emitter(),body:element('body'),createElement:element,
    querySelector(key){
      if(key==='canvas'||key==='#world')return canvas
      if(!nodes.has(key))nodes.set(key,element('div'))
      return nodes.get(key)
    }}
  document.body.hidden=false
  let now=0
  const env={Image,parent,document,location:{origin,href:origin+'/Blockshire/ver-004/play/world/scene.html'},console,
    requestAnimationFrame:fn=>frame.push(fn),cancelAnimationFrame:noop,performance:{now:()=>now},
    innerWidth:width,innerHeight:height,devicePixelRatio:1,matchMedia:()=>({matches:false}),
    URL,URLSearchParams,AbortController,queueMicrotask,setTimeout:noop,clearTimeout:noop,...emitter()}
  env.window=env
  code.runInNewContext(env)
  const post=payload=>env.fire('message',{source:parent,origin,data:{channel,...payload}})
  const tick=(count=1,dt=67)=>{for(let i=0;i<count;i++){now+=dt;for(const fn of frame.splice(0))fn(now)}}
  const boot={type:'boot',gear,cast,art,flags:{},seen:[],state,scene,fromRoom:null,arrival:''}
  post(boot)
  for(let attempt=0;attempt<300&&!messages.length;attempt++){await new Promise(resolve=>setTimeout(resolve,5));tick()}
  assert.equal(messages[0]?.type,'ready','Failed scene '+id)
  let view
  const world=env.BS.world
  env.BS.world=(v,c)=>{view=v;world(v,c)}
  tick(2)
  assert(canvas.width>=1&&canvas.height>=1)
  assert(view?.actor,'Missing actor in '+id)
  if(process.env.SNAP)writeFileSync(new URL('check-'+id+'.png',import.meta.url),canvas.toBuffer('image/png'))
  const press=(key,n=2)=>{env.fire('keydown',{code:key,key:key.slice(-1)});tick(n);env.fire('keyup',{code:key,key:key.slice(-1)})}
  const click=(x,y,n=65)=>{
    const event={pointerId:1,isPrimary:true,button:0,pointerType:'mouse',clientX:(x-view.x)*width/view.w,clientY:(y-view.y)*height/view.h}
    canvas.fire('pointermove',event)
    canvas.fire('pointerdown',event)
    canvas.fire('pointerup',event)
    tick(n)
  }
  function hover(x,y){
    canvas.fire('pointermove',{pointerId:1,isPrimary:true,button:0,pointerType:'mouse',
      clientX:(x-view.x)*width/view.w,clientY:(y-view.y)*height/view.h})
    return nodes.get('#hint').textContent
  }
  if(id.startsWith('farm-')){
    click(236,200)
    assert.equal(messages.at(-1).id,id+'_house')
  }
  if(id==='farm-0-0'){
    assert.match(hover(461,224),/Plot 1 · Ripe · Sickle needed/)
    assert.match(hover(461,258),/Plot 5 · 44% grown$/)
    assert.match(hover(425,275),/Withered/)
    assert.match(hover(461,292),/Select hoe/)
    const select=(hand,other={})=>post({type:'update',state:{...state,hand,...other}})
    select('none',{hasSickle:true})
    assert.match(hover(461,224),/Sickle needed/)
    assert.match(hover(461,292),/Select hoe/)
    assert.match(hover(461,258),/44% grown$/)
    const label=()=>nodes.get('#hint').textContent
    select('sickle')
    assert.match(hover(461,224),/Harvest$/)
    assert.match(hover(425,275),/Clear plot$/)
    select('none')
    assert.match(label(),/Withered/)
    const empty=plots.map((p,i)=>i===4?{used:false}:p)
    select('none',{plots:empty})
    assert.match(hover(461,258),/Choose seeds$/)
    select('seed',{plots:empty})
    assert.match(label(),/Plant seeds$/)
    select('fertilizer')
    assert.match(label(),/Fertilize$/)
    select('can')
    assert.match(label(),/44% grown · Water plot$/)
    select('can',{plots:plots.map(p=>({...p,short:true}))})
    assert.match(label(),/Refill at well$/)
    select('can',{weather:'rain'})
    assert.match(label(),/Rain-watered$/)
    select('emptyCan')
    assert.match(label(),/Refill at well$/)
    select('hoe')
    assert.match(label(),/44% grown$/)
    press('Digit1')
    assert.equal(messages.at(-1).type,'slot')
    assert.equal(messages.at(-1).index,0)
    press('Numpad9')
    assert.equal(messages.at(-1).index,8)
    const count=messages.length
    env.fire('keydown',{code:'Digit4',repeat:true})
    env.fire('keydown',{code:'Digit4',metaKey:true})
    env.fire('keydown',{code:'Digit4',target:{closest:()=>true}})
    canvas.fire('wheel',{deltaY:100,ctrlKey:true})
    assert.equal(messages.length,count)
    canvas.fire('wheel',{deltaY:100})
    assert.equal(messages.at(-1).index,'next')
    tick(2)
    canvas.fire('wheel',{deltaY:-100})
    assert.equal(messages.at(-1).index,'prev')
    select('can')
    click(461,258)
    assert.equal(messages.at(-1).detail?.plot,4)
    assert.match(nodes.get('#talk').textContent,/Water plot/)
    select('none')
    tick(2)
    assert.doesNotMatch(nodes.get('#talk').textContent,/Water plot/)
    press('KeyE')
    assert.equal(messages.at(-1).detail?.plot,4)
    const startX=view.actor.x
    press('KeyD')
    assert(view.actor.x>startX)
    const locked=plots.map((p,i)=>i?{locked:true,used:false}:p)
    post({type:'update',state:{...state,weather:'thunder',plots:locked}})
    tick(2)
    assert.match(hover(461,258),/Locked · Open #2 first/)
    assert.match(hover(497,241),/Select hoe/)
    select('hoe',{plots:locked})
    assert.match(label(),/Expand with hoe/)
    click(461,258)
    assert.equal(messages.at(-1).detail?.plot,4)
    click(337,95)
    assert.equal(messages.at(-1).action,'well')
    click(580,118)
    assert.equal(messages.at(-1).id,'farm-0-0_ranch')
    click(355,471,100)
    assert.equal(messages.at(-1).id,'farm-0-0_market')
  }
  if(scene.layers.some(n=>n.type==='hot')&&(id==='farm-0-2'||id==='tavern-0')){
    const hot=nodes.get('#placed').children.find(el=>el.role==='button'&&el['aria-label']==='Market')
    assert(hot)
    hot.onpointerenter({pointerType:'mouse',clientX:180,clientY:330})
    const hint=nodes.get('#hint')
    assert.equal(hint.textContent,'Market')
    assert.equal(hint.hidden,false)
    hot.onclick()
    assert(hint.hidden)
    assert.equal(messages.at(-1).id,scene.links.find(l=>l.trigger==='click'&&l.to==='market')?.id)
  }
  if(id==='market'){
    assert(!env.BS.visible('npc-inn'))
    for(const [x,y,expected] of [[435,681,3],[1062,344,2],[1084,541,'market'],[1125,874,'camp'],[241,399,'market_tavern'],[905,235,'market_home']]){
      click(x,y)
      const m=messages.at(-1)
      assert.equal(m.detail?.npcId??m.id??m.action,expected)
    }
  }
  if(id==='ranch-0'){
    assert.match(hover(459,149),/Water 0%/)
    assert.match(hover(196,343),/1 to clear/)
    post({type:'update',state:{...state,pens:pens.map(p=>({...p,locked:true}))}})
    tick(2)
    assert.match(hover(459,149),/Select hammer/)
    post({type:'update',state:{...state,hand:'hammer',pens:pens.map(p=>({...p,locked:true}))}})
    assert.match(nodes.get('#hint').textContent,/Expand with hammer/)
    post({type:'update',state:{...state,hand:'bucket'}})
    assert.match(nodes.get('#hint').textContent,/Fill trough/)
    post({type:'update',state:{...state,hand:'none'}})
    assert.doesNotMatch(nodes.get('#hint').textContent,/Fill trough/)
    post({type:'update',state:{...state,pens:pens.map(p=>({...p,locked:true}))}})
    assert.match(hover(196,343),/Locked · Open #1 first/)
    for(const [i,[x,y]] of [[459,149],[196,343],[516,343]].entries()){click(x,y);assert.equal(messages.at(-1).detail?.pen,i)}
    click(355,480)
    assert.equal(messages.at(-1).id,'ranch-0_return')
  }
  if(id==='tavern-0'){
    click(260,196,130)
    assert.equal(messages.at(-1).detail?.npcId,1)
    click(212,165,130)
    assert.equal(messages.at(-1).id,'tavern-0_stairs')
  }
  if(id.startsWith('ranch-'))for(const species of animals){
    post({type:'update',state:{...state,pens:pens.map(p=>({...p,species}))}})
    tick()
  }
  if(id==='ranch-0'||id==='farm-0-0'){
    post({type:'update',state:{...state,weather:'thunder'}})
    tick(2)
    if(id==='ranch-0')assert.match(hover(459,149),/Rain-filled/)
    else assert.match(hover(461,258),/Rain-watered/)
  }
  const old={...view.actor}
  post({type:'update',state:{...state,night:true,weather:'rain',follower:null,plots:[],pens:[]}})
  tick()
  assert.equal(old.x,view.actor.x)
  press('KeyG')
  if(scene.kind!=='custom')assert.equal(messages.at(-1).id,id+(id==='market'?'_home':'_market'))
  console.log(id,'✓')
}
// Parent never forwards arbitrary capabilities, account data or chain values.
{
  let receive,frame,posted
  const events=[]
  globalThis.addEventListener=(name,fn)=>{if(name==='message')receive=fn}
  globalThis.removeEventListener=noop
  globalThis.document={createElement:name=>({...emitter(),style:{},setAttribute(k,v){this[k]=v},
    contentWindow:{postMessage:m=>{posted=m},focus:noop},remove:noop})}
  const container={replaceChildren:f=>{frame=f}}
  const world=mountWorld(container,{hero:7n,house:2n,region:1n,art,cast,project,
    account:'secret',plots:[{...plots[0],plantedAt:100123n}]},(...args)=>events.push(args))
  assert.equal(frame.sandbox,'allow-scripts')
  frame.fire('load')
  assert.equal(posted.scene.id,'farm-1-2')
  assert(!('plantedAt' in posted.state.plots[0]))
  assert(!JSON.stringify(posted).includes('"secret"'))
  const fromChild=message=>receive({source:frame.contentWindow,origin:'null',data:{channel,...message}})
  fromChild({type:'ready'})
  assert.equal(events.at(-1)[0],'scene')
  fromChild({type:'action',action:'plot',detail:{plot:2}})
  assert.equal(events.at(-1)[1].plot,2)
  receive({source:{},origin:'null',data:{channel,type:'action',action:'well'}})
  assert.equal(events.length,2)
  const initial=frame
  assert.equal(posted.state.hasSickle,false)
  world.update({plots,pens,hasSickle:true,follower:{species:0}})
  assert.equal(posted.state.hasSickle,true)
  assert.equal(frame,initial)
  assert.equal(posted.type,'update')
  assert.equal(posted.state.plots[8].locked,true)
  assert.deepEqual(posted.state.pens[1].animals[0],{occupied:true,dead:true,hungry:false,resolved:false})
  assert.equal(posted.state.pens[1].fill,.45)
  assert.equal(posted.state.pens[2].animals[0].hungry,true)
  assert.equal(posted.state.pens[1].animals[1].resolved,true)
  const slots=[]
  world.update({hand:'can',canUses:2n,onSlot:index=>slots.push(index),plots:[{...plots[1],waterCost:3n}]})
  assert.equal(posted.state.hand,'can')
  assert.equal(posted.state.plots[0].short,true)
  assert(!('canUses' in posted.state))
  assert(!('waterCost' in posted.state.plots[0]))
  for(const index of [0,8,'prev','next',9,-1,2.5,'1',7002,'water'])fromChild({type:'slot',index})
  receive({source:{},origin:'null',data:{channel,type:'slot',index:1}})
  assert.deepEqual(slots,[0,8,'prev','next'])
  assert.equal(events.length,2)
  world.update({hand:'untrusted'})
  fromChild({type:'slot',index:4})
  assert.equal(slots.length,4)
  assert.equal(posted.state.hand,undefined)
  fromChild({type:'link',id:'farm-1-2_house'})
  frame.fire('load')
  assert.equal(posted.scene.id,'room-2-0')
  world.destroy()
  assert.equal(frame,undefined)
}
assert.deepEqual(readInteraction({action:'pen',detail:{pen:2,transfer:'ignored'}}),['pen',{pen:2}])
for(const m of [{action:'sendTransaction'},{action:'plot',detail:{plot:9}},{action:'npc',detail:{npcId:0}},{action:'constructor'}])assert.equal(readInteraction(m),undefined)
assert.equal(resolveScene(project,{hero:7,house:1,region:2},'farm-1-2').id,'farm-2-1')
assert.equal(resolveScene(project,{hero:7,house:1,region:2},'draw'),null)
for(const [i,id] of (process.argv.slice(3).length?process.argv.slice(3):project.scenes.filter(s=>!['draw','entry'].includes(s.kind)).map(s=>s.id)).entries()){
  await sceneTest(id,i%13,...(process.env.PHONE?[390,844]:[]))
}
console.log('Passed. Local Editor art substitutions for published bark corrections:',missing.size)
