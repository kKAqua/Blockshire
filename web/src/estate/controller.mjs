import {clamp,dist,door,spawn,gate,fields,footprint,furniture,walkable,pickField,routePlanner,frameFor} from './geometry.mjs'
import {loadScene,render} from './scene.mjs'

const moves=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight']
const propH={well:60,stump:26,cart:41,lantern:52,snowman:48,scarecrow:46,mailbox:32,sign:27}
const makeActor=where=>({...where,face:'front',walk:false,stride:0})
export function createEstate(canvas,hooks={}){
  const ctx=canvas.getContext('2d',{alpha:false})
  const signaler=new AbortController(), held=new Set()
  const on=(el,key,fn)=>el.addEventListener(key,fn,{signal:signaler.signal})
  const state={region:0,house:0,character:0,art:null,actor:null,indoor:false,time:0,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,hover:null,selected:null,
    night:false,weather:'fair',route:[],tracks:[],fx:[],beds:[],zoom:1}
  const s=state
  let frame,view,nav,free,raf,last,generation=0,dead=false,paused=false,arrival,drag,cursor,loading=false
  const blocked=()=>dead||paused||loading||!s.art
  const stop=()=>{
    held.clear();drag=null;arrival=null;s.route=[]
    if(s.actor)s.actor.walk=false
  }
  function build(){
    stop()
    frame=view=null
    s.hover=cursor=null
    canvas.style.cursor=''
    s.fx=[];s.tracks=[]
    nav=routePlanner(s);free=walkable(s)
    hooks.onHover?.(null)
  }
  async function load(region,house,character,beds){
    const token=++generation
    loading=true;stop()
    try{
      const art=await loadScene(region,character)
      if(dead||token!==generation)return false
      Object.assign(s,{region,house,character,beds,art,indoor:false,actor:character<0?null:makeActor(spawn),
        selected:null,weather:region===2?'snow':'fair'})
      build()
      loading=false
      paint(0)
      return true
    }catch(e){
      if(!dead&&generation===token){
        loading=false
        if(!hooks.onError)throw e
        hooks.onError(e)
      }
      return false
    }
  }
  function switchRoom(inside){
    if(blocked()||inside===s.indoor||s.house<0)return
    s.indoor=inside
    if(s.actor)s.actor=makeActor(inside?{x:362,y:506}:{x:248,y:235})
    build();paint(0)
    hooks.onIndoor?.(inside)
  }
  function pick(p){
    const {x,y}=p
    if(s.indoor)return Math.abs(x-362)<60&&y>579?{kind:'exit',at:gate}:null
    let plot=pickField(p)
    if(plot<0){
      const above=pickField({x,y:y+14})
      if(above>=0&&s.beds[above]?.phase>=2)plot=above
    }
    if(plot!==-1)return {kind:'plot',plot,at:fields[plot]}
    for(const [kind,u,v,w] of furniture(s.region)){
      if(Math.abs(x-u)<=Math.max(w+4,11)&&y<=v+3&&y>=v-propH[kind])return {kind,at:{x:u,y:v}}
    }
    if(s.house>=0){
      const h=footprint(s.house)
      if((Math.abs(x-door.x)<24&&Math.abs(y-door.y)<39)||
          (x>h.x+11&&x<h.x+h.w-15&&y>h.y+h.h*.22&&y<h.y+h.h-18))return {kind:'door',at:door}
    }
    return null
  }
  function nearby(){
    if(!s.actor)return
    if(s.indoor)return dist(s.actor,gate)<145?{kind:'exit',at:gate}:null
    const all=fields.map((at,plot)=>({kind:'plot',at,plot}))
    if(s.house>=0)all.push({kind:'door',at:door})
    for(const [kind,x,y] of furniture(s.region))all.push({kind,at:{x,y}})
    return all.filter(h=>dist(h.at,s.actor)<47).sort((a,b)=>dist(a.at,s.actor)-dist(b.at,s.actor))[0]
  }
  function execute(hit){
    if(!hit)return
    if(hit.kind==='door')return switchRoom(true)
    if(hit.kind==='exit')return switchRoom(false)
    hooks.onAction?.(hit,s)
  }
  function go(p,hit){
    if(blocked())return
    if(!s.actor)return execute(hit)
    const b=hit?{...hit.at}:{...p}
    if(hit&&hit.kind!=='door'&&hit.kind!=='exit')b.y+=hit.kind==='plot'?14:16
    s.route=nav(s.actor,b)
    arrival=hit&&s.route.length&&dist(s.route.at(-1),b)<10?hit:null
    canvas.style.cursor=''
    s.hover=null;hooks.onHover?.(null)
    cursor=null
  }
  function interact(){
    const h=nearby()
    if(!h)return false
    stop();execute(h)
    return true
  }
  const proj=({clientX,clientY})=>{
    const b=canvas.getBoundingClientRect()
    return {x:(clientX-b.left)*view.w/b.width+view.x,y:(clientY-b.top)*view.h/b.height+view.y}
  }
  function hover(e){
    if(!view||blocked())return
    cursor=e
    const h=e?pick(proj(e)):null
    s.hover=h
    canvas.style.cursor=h?'pointer':''
    hooks.onHover?.(h,e)
  }
  on(canvas,'pointerdown',e=>{
    if(!view||blocked()||e.button!==0||!e.isPrimary)return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:proj(e)}
  })
  on(canvas,'pointermove',e=>{
    if(!view||blocked()||!e.isPrimary)return
    if(drag&&drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(drag.active||Math.hypot(dx,dy)>12){
        if(!drag.active){arrival=null;s.route=[];hover(null)}
        drag.active=true;drag.dx=dx;drag.dy=dy
        hooks.onStick?.(drag)
      }
    }else if(e.pointerType!=='touch')hover(e)
  })
  on(canvas,'pointerup',e=>{
    if(drag?.id!==e.pointerId)return
    const {active,start}=drag
    drag=null;hooks.onStick?.(null)
    if(!active&&!blocked())go(start,pick(start))
  })
  on(canvas,'pointerleave',()=>hover(null))
  on(canvas,'pointercancel',()=>{stop();hooks.onStick?.(null)})
  on(window,'blur',()=>{stop();hover(null);hooks.onStick?.(null)})
  on(window,'keydown',e=>{
    if(blocked()||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.target.closest?.('input,textarea,select,[contenteditable=true],dialog'))return
    if(moves.includes(e.code)){
      e.preventDefault()
      held.add(e.code)
      s.route=[];arrival=null
      if(cursor)hover(null)
    }else if(e.code==='KeyE'&&!e.repeat){
      e.preventDefault()
      if(!interact())hooks.onIdle?.()
    }else if(e.code==='Escape'&&s.indoor)switchRoom(false)
  })
  on(window,'keyup',e=>held.delete(e.code))
  function walk(dt){
    const a=s.actor
    if(!a)return
    const h=(key,alt)=>+(held.has(key)||held.has(alt))
    let dx=h('KeyD','ArrowRight')-h('KeyA','ArrowLeft'),dy=h('KeyS','ArrowDown')-h('KeyW','ArrowUp')
    const manual=!!(dx||dy||drag?.active)
    if(drag?.active){dx=drag.dx;dy=drag.dy}
    const pace=(s.indoor?159:88)*(h('ShiftLeft','ShiftRight')?1.55:1)
    let budget=dt*pace
    const x0=a.x,y0=a.y
    while(budget>0&&(manual||s.route.length)){
      if(!manual){dx=s.route[0].x-a.x;dy=s.route[0].y-a.y}
      const d=Math.hypot(dx,dy)
      if(!d){if(manual)break;s.route.shift();continue}
      const step=Math.min(1.2,budget,manual?Infinity:d)
      const x=a.x+step*dx/d,y=a.y+step*dy/d
      if(!manual||free(x,y)){a.x=x;a.y=y}
      else if(free(x,a.y))a.x=x
      else if(free(a.x,y))a.y=y
      if(!manual&&step>=d-1e-6)s.route.shift()
      budget-=step
    }
    dx=a.x-x0;dy=a.y-y0
    const distance=Math.hypot(dx,dy)
    a.walk=distance>.001
    if(a.walk){
      a.face=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'back':'front'
      const old=a.stride
      a.stride+=distance/(s.indoor?1.6:1)
      if(!s.indoor&&!s.reduced&&Math.floor(a.stride/9)!==Math.floor(old/9)){
        s.tracks.push({x:Math.round(a.x)+(Math.floor(a.stride/9)%2?3:-3),y:Math.round(a.y),time:s.time})
      }
    }
    if(!s.route.length&&arrival){
      const hit=arrival
      arrival=null;a.walk=false;a.face='back'
      execute(hit)
    }else if(s.indoor&&a.y>=624)switchRoom(false)
  }
  function paint(dt){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||!s.art)return
    const ratio=clamp(w/h,.3,4.5)
    frame=frameFor(s.actor||spawn,ratio,s.indoor,s.house,s.zoom,s.reduced?null:frame,dt)
    view={...frame,x:Math.round(frame.x),y:Math.round(frame.y)}
    if(canvas.width!==view.w||canvas.height!==view.h){
      canvas.width=view.w;canvas.height=view.h
    }
    render(ctx,s,view)
  }
  function loop(now){
    if(dead)return
    raf=requestAnimationFrame(loop)
    const dt=Math.min(.075,Math.max(0,(now-(last??now))*.001))
    last=now
    if(blocked()||document.hidden)return
    s.time+=dt
    while(s.tracks.length&&s.time-s.tracks[0].time>4)s.tracks.shift()
    while(s.fx.length&&s.time-s.fx[0].time>1)s.fx.shift()
    walk(dt);hooks.onTick?.(dt,s)
    if(!dead)paint(dt)
  }
  raf=requestAnimationFrame(loop)
  function pause(value=true){
    paused=!!value
    stop();hooks.onStick?.(null)
    if(paused){s.hover=cursor=null;hooks.onHover?.(null)}
    last=null
  }
  function dispose(){
    dead=true;generation++;stop()
    cancelAnimationFrame(raf);signaler.abort()
    canvas.style.cursor=''
  }
  return {state,load,pause,dispose,enterHouse:()=>switchRoom(true),exitHouse:()=>switchRoom(false),
    approachDoor:()=>go(door,{kind:'door',at:door}),interact}
}
