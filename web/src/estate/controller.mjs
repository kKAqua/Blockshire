import {bindFacing} from './facing.mjs'
import {homes,roomFor} from './rooms.mjs'
import {pickPassage,nearestPassage,thresholdAt} from './passage.mjs'
import {clamp,dist,entrances,pickHome,spawn,startFor,fields,footprint,furniture,walkable,pickField,routePlanner,frameFor} from './geometry.mjs'
import {loadScene,render,imageFor} from './scene.mjs'
import {ranches,backGate,gateHit,onTrail,ranchWalkable,pickRanch,atRanchExit,ranchFrame,nearestPen} from './ranch.mjs'

const moves=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight']
const propH={well:60,stump:26,cart:41,lantern:52,snowman:48,scarecrow:46,mailbox:32,sign:27}
const makeActor=where=>({face:'front',...where,walk:false,stride:0})
export function createEstate(canvas,hooks={}){
  const ctx=canvas.getContext('2d',{alpha:false})
  const signaler=new AbortController(), held=new Set()
  const on=(el,key,fn)=>el.addEventListener(key,fn,{signal:signaler.signal})
  const facing=bindFacing(canvas,signaler.signal)
  // Keep the artwork and each half-pixel leaf on one native 2x world grid.
  // The copy to the display buffer uses nearest-neighbour even at fractional DPR.
  const buffer=document.createElement('canvas')
  const layer=buffer.getContext('2d',{alpha:false})
  const state={room:0,region:0,house:0,character:0,art:null,actor:null,indoor:false,ranch:false,time:0,
    reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,hover:null,selected:null,
    night:false,weather:'fair',route:[],tracks:[],fx:[],beds:[],zoom:1}
  const s=state
  let roomRequest=0,entering=false,frame,view,nav,free,raf,last,generation=0,dead=false,paused=false,arrival,drag,cursor,loading=false
  const blocked=()=>dead||paused||loading||entering||!s.art
  const stop=()=>{
    if(drag?.active)hooks.onStick?.(null)
    held.clear();drag=null;arrival=null;s.route=[]
    if(s.climbing){
      Object.assign(s.actor,s.climbing)
      s.climbing=null
    }
    if(s.actor)s.actor.walk=false
  }
  function build(){
    stop()
    facing.reset()
    frame=view=null
    s.hover=cursor=null
    canvas.style.cursor=''
    s.fx=[];s.tracks=[]
    free=s.ranch?ranchWalkable(s.region):walkable(s)
    nav=routePlanner(s,free)
    hooks.onHover?.(null)
  }
  async function load(region,house,character,beds){
    const token=++generation
    roomRequest++;entering=false;loading=true;stop()
    try{
      const art=await loadScene(region,character,imageFor,house)
      if(dead||token!==generation)return false
      Object.assign(s,{region,house,character,beds,art,room:0,indoor:false,ranch:false,actorScale:1,actor:character<0?null:makeActor(startFor(house)),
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
  async function switchRoom(inside,index=0,from=null){
    if(dead||paused||loading||!s.art||s.house<0||s.ranch)return false
    if(inside&&!homes[s.house]?.[index])return false
    const req=++roomRequest
    entering=false
    if(inside===s.indoor&&(!inside||s.room===index)){hooks.onLoading?.(false);return false}
    stop()
    if(inside){
      entering=true
      hooks.onLoading?.(true)
      try{
        const sheet=await imageFor('estate/'+homes[s.house][index].sheet+'.webp')
        if(dead||req!==roomRequest)return false
        s.art.rooms=sheet
      }catch(e){
        if(!dead&&req===roomRequest)hooks.onRoomError?.(e)
        return false
      }finally{
        if(!dead&&req===roomRequest){entering=false;hooks.onLoading?.(false)}
      }
    }
    s.indoor=inside;s.room=inside?index:0
    if(s.actor){
      if(inside){
        const room=roomFor(s)
        s.actor=makeActor(room.paths.find(path=>path.to===from)?.landing??room.spawn)
      }else{
        // The upper exterior doorway leads back to the foot of its own
        // stairs. Ground doors, Esc and Leave house use the garden path.
        const stairs=entrances(s).find(h=>h.kind==='stairs'&&h.to===from)
        s.actor=makeActor(stairs?.at??footprint(s.house,s.region).stone)
      }
    }
    build();paint(0)
    hooks.onIndoor?.(inside,s.room)
    return true
  }
  // The preview alone owns the ranch controls. A chain-backed farm that
  // shares this renderer keeps its existing navigation and equipment rules.
  const canVisit=()=>!!(hooks.onRanch&&s.actor&&s.house>=0&&!s.indoor&&!s.climbing)
  async function visitRanch(enter){
    if(blocked()||!canVisit()||s.ranch===enter)return false
    const spec=ranches[s.region],req=++roomRequest
    stop()
    if(enter){
      entering=true
      hooks.onLoading?.(true,spec.name)
      try{
        const sheet=await imageFor('estate/'+spec.file)
        if(dead||req!==roomRequest)return false
        s.art.ranch=sheet
      }catch{
        if(!dead&&req===roomRequest)hooks.onRanchError?.()
        return false
      }finally{
        if(!dead&&req===roomRequest){entering=false;hooks.onLoading?.(false)}
      }
    }
    s.ranch=enter
    s.actor=makeActor(enter?{...spec.start,face:'back'}:backGate(s).landing)
    build();paint(0)
    hooks.onRanch(enter)
    return true
  }
  function previewAt(point){
    if(blocked()||s.indoor||s.ranch||!s.actor||!free(point.x,point.y))return false
    stop();Object.assign(s.actor,point);frame=null;paint(0)
    return true
  }
  function pick(p){
    const {x,y}=p
    if(s.indoor)return pickPassage(s,p,view)
    if(s.ranch)return pickRanch(s,p)
    if(canVisit()&&gateHit(s,p))return backGate(s)
    let plot=pickField(p)
    if(plot<0){
      const above=pickField({x,y:y+14})
      if(above>=0&&s.beds[above]?.phase>=2)plot=above
    }
    if(plot!==-1)return {kind:'plot',plot,at:fields[plot]}
    for(const [kind,u,v,w] of furniture(s.region,s.house)){
      if(Math.abs(x-u)<=Math.max(w+4,11)&&y<=v+3&&y>=v-propH[kind])return {kind,at:{x:u,y:v}}
    }
    return pickHome(s,p)??null
  }
  function nearby(){
    if(!s.actor)return
    if(s.indoor)return nearestPassage(s)
    if(s.ranch)return nearestPen(s)
    const all=fields.map((at,plot)=>({kind:'plot',at,plot}))
    all.push(...entrances(s))
    for(const [kind,x,y] of furniture(s.region,s.house))all.push({kind,at:{x,y}})
    return all.filter(h=>dist(h.at,s.actor)<47).sort((a,b)=>dist(a.at,s.actor)-dist(b.at,s.actor))[0]
  }
  function execute(hit){
    if(!hit)return
    if(s.indoor)return switchRoom(hit.to>=0,hit.to,s.room)
    if(hit.kind==='ranch'||hit.kind==='farm')return visitRanch(hit.kind==='ranch')
    if(s.ranch){
      if(hit.kind==='pen'){
        s.fx.push({pen:hit.pen,time:s.time})
        hooks.onAction?.(hit,s)
      }
      return
    }
    if(hit.kind==='door')return switchRoom(true)
    if(hit.kind==='stairs'){
      if(!s.actor||s.reduced)return switchRoom(true,hit.to,-1)
      // The upper doorway is reachable only by following the curved planks.
      // Restore the ground position on cancellation or a failed sheet load.
      stop()
      const flight=footprint(s.house,s.region).flight
      s.climbing=flight[0]
      s.route=flight.slice()
      arrival={kind:'landing',to:hit.to}
      return
    }
    if(hit.kind==='landing')return switchRoom(true,hit.to,-1)
    hooks.onAction?.(hit,s)
  }
  function go(p,hit){
    if(blocked()||s.climbing)return
    if(!s.actor)return execute(hit)
    const b=hit?{...hit.at}:{...p}
    if(!s.indoor&&!s.ranch&&hit&&!['door','stairs','ranch'].includes(hit.kind))b.y+=hit.kind==='plot'?14:16
    const approach=hit?.kind==='ranch'&&s.actor.y>hit.approach.y?hit.approach:
      !s.indoor&&hit?.kind==='door'&&footprint(s.house,s.region)?.stone
    s.route=nav(s.actor,approach||b)
    if(approach&&s.route.length&&dist(approach,s.route.at(-1))<1)s.route.push(b)
    arrival=hit&&s.route.length&&dist(s.route.at(-1),b)<10?hit:null
    canvas.style.cursor=''
    s.hover=null;hooks.onHover?.(null)
    cursor=null
  }
  function interact(){
    if(s.climbing)return true
    const h=nearby()
    if(!h)return false
    stop()
    if(h.kind==='stairs'&&!s.indoor)go(h.at,h)
    else execute(h)
    return true
  }
  const proj=({clientX,clientY})=>{
    const b=canvas.getBoundingClientRect()
    return {x:(clientX-b.left)*view.w/b.width+view.x,y:(clientY-b.top)*view.h/b.height+view.y}
  }
  function hover(e){
    if(!view||s.climbing||blocked())return
    cursor=e
    const h=e?pick(proj(e)):null
    s.hover=h
    canvas.style.cursor=h?'pointer':''
    hooks.onHover?.(h,e)
  }
  on(canvas,'pointerdown',e=>{
    if(!view||s.climbing||blocked()||e.button!==0||!e.isPrimary)return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:proj(e)}
  })
  on(canvas,'pointermove',e=>{
    if(!view||s.climbing||blocked()||!e.isPrimary)return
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
    if(blocked()||s.climbing||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.target.closest?.('input,textarea,select,[contenteditable=true],dialog'))return
    if(moves.includes(e.code)){
      e.preventDefault()
      // A transition clears movement. Ignore repeats from the same held
      // key until it is released so it cannot walk back through the doorway.
      if(e.repeat&&!held.has(e.code))return
      held.add(e.code)
      s.route=[];arrival=null
      if(cursor)hover(null)
    }else if(e.code==='KeyE'&&!e.repeat){
      e.preventDefault()
      if(!interact())hooks.onIdle?.()
    }else if(e.code==='Escape'&&s.indoor)switchRoom(false)
    else if(e.code==='Escape'&&s.ranch)visitRanch(false)
  })
  on(window,'keyup',e=>held.delete(e.code))
  function walk(dt){
    const a=s.actor
    if(!a)return
    const h=(key,alt)=>+(held.has(key)||held.has(alt))
    let dx=h('KeyD','ArrowRight')-h('KeyA','ArrowLeft'),dy=h('KeyS','ArrowDown')-h('KeyW','ArrowUp')
    const manual=!!(dx||dy||drag?.active)
    if(drag?.active){dx=drag.dx;dy=drag.dy}
    const pace=(s.indoor?130:88)*(h('ShiftLeft','ShiftRight')?1.55:1)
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
      a.stride+=distance/(s.indoor?1.46:1)
      if(!s.indoor&&!s.climbing&&!s.reduced&&Math.floor(a.stride/9)!==Math.floor(old/9)){
        s.tracks.push({x:Math.round(a.x)+(Math.floor(a.stride/9)%2?3:-3),y:Math.round(a.y),time:s.time})
      }
    }
    if(!s.route.length&&arrival){
      const hit=arrival
      arrival=null;a.walk=false;a.face='back'
      execute(hit)
    }else if(a.walk&&!arrival&&(manual||!s.route.length)){
      if(s.indoor)execute(thresholdAt(s,a))
      else if(s.ranch){
        if(atRanchExit(s,a))visitRanch(false)
      }
      else if(canVisit()&&onTrail(s,a))visitRanch(true)
      else if(s.house>=0&&dy<0){
        const entry=entrances(s).find(({at})=>Math.abs(a.x-at.x)<16&&a.y<=at.y&&a.y>at.y-10)
        if(entry)execute(entry)
      }
    }
  }
  function paint(dt){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||!s.art)return
    const ratio=clamp(w/h,.3,4.5)
    frame=s.ranch?ranchFrame(s,ratio,s.reduced?null:frame,dt):
      frameFor(s.actor||spawn,ratio,s.indoor,s.house,s.zoom,s.reduced?null:frame,dt)
    s.actorScale=frame.actorScale??1
    view={...frame,x:Math.round(frame.x*2)/2,y:Math.round(frame.y*2)/2,cssWidth:w,cssHeight:h}
    facing.update(s,view)
    const dpr=Math.min(3,window.devicePixelRatio||1)
    const dw=Math.round(w*dpr),dh=Math.round(h*dpr)
    if(canvas.width!==dw||canvas.height!==dh){
      canvas.width=dw;canvas.height=dh
      ctx.imageSmoothingEnabled=false
    }
    if(buffer.width!==view.w*2||buffer.height!==view.h*2){
      buffer.width=view.w*2;buffer.height=view.h*2
    }
    layer.setTransform(2,0,0,2,0,0)
    render(layer,s,view)
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(buffer,0,0,dw,dh)
  }
  function loop(now){
    if(dead)return
    raf=requestAnimationFrame(loop)
    const dt=Math.min(.075,Math.max(0,(now-(last??now))*.001))
    last=now
    if(blocked()||document.hidden)return
    s.time+=dt
    while(s.tracks.length&&s.time-s.tracks[0].time>4)s.tracks.shift()
    while(s.fx.length&&s.time-s.fx[0].time>(s.ranch?2.4:1))s.fx.shift()
    walk(dt);hooks.onTick?.(dt,s)
    if(!dead)paint(dt)
  }
  raf=requestAnimationFrame(loop)
  function pause(value=true){
    paused=!!value;facing.reset()
    if(paused&&entering){roomRequest++;entering=false;hooks.onLoading?.(false)}
    stop();hooks.onStick?.(null)
    if(paused){s.hover=cursor=null;hooks.onHover?.(null)}
    last=null
  }
  function dispose(){
    dead=true;generation++;roomRequest++;stop()
    cancelAnimationFrame(raf);signaler.abort()
    canvas.style.cursor=''
  }
  return {state,load,pause,dispose,previewAt,enterHouse:(index=0)=>switchRoom(true,index),exitHouse:()=>switchRoom(false),
    enterRanch:()=>visitRanch(true),exitRanch:()=>visitRanch(false),
    approachPen:i=>{
      const pen=s.ranch&&ranches[s.region].pens[i]
      if(pen)go(pen.at,{kind:'pen',pen:i,at:pen.at})
    },
    approachDoor:()=>{
      const entry=!s.indoor&&!s.ranch&&entrances(s)[0]
      if(entry)go(entry.at,entry)
    },interact}
}
