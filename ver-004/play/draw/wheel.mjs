import {paint} from './foil.mjs?v=edeef8d041cbb4a2'
import {sleeve, icon} from './markup.mjs?v=edeef8d041cbb4a2'
import {pools} from './pools.mjs?v=edeef8d041cbb4a2'

const size=8
const step=Math.PI*2/size
// Angular speed is independent of the number of wrappers on the ring.
// The original 16-pack wheel travelled .47 slots/s plus 10.5 during entry.
const cruiseTurns=.47/16/2,boostTurns=10.5/16/2
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
// Positions on a horizontal circle, in pack widths. A single camera projects
// both the front and rear arcs. Packs stand like spokes with a narrow edge
// pointing inward. Only the display position pivots its pack toward the viewer.
const radius=1.78, camera=6.5
const pitch=radius*step
const ease=t=>t*t*(3-2*t)
export function packPose(offset,entry=1){
  const a=offset*step, depth=Math.cos(a), side=Math.sin(a)
  const theta=Math.atan2(side,depth)
  const distance=Math.abs(theta)/step
  // With wider spacing, let adjacent fronts show as they pass the centre.
  const reveal=1-ease(clamp(distance/.88,0,1))
  const rear=clamp(-depth,0,1)
  const angle=theta*180/Math.PI-Math.sign(theta)*90*(1-reveal)
  return {
    x:radius*side*entry,z:radius*(depth-1)*entry,
    angle,depth,side,reveal,
    lift:.44*reveal,
    shade:.04+.15*(1-reveal)+.18*(1-depth)+.15*rear,
    shine:reveal
  }
}

export function wheelMarkup(pool){
  const title=pools[pool].name
  const wrapper=sleeve(pool)
  return '<div class="wheel k'+pool+'" role="group" aria-label="'+title+'">'+
    Array.from({length:size},(_,i)=>'<button class="packet" data-i="'+i+
      '" aria-label="'+title+', pack '+(i+1)+'"><span class="film">'+wrapper+'</span></button>').join('')+'</div>'
}

// The z order follows the depth at the instant of the press.
export function wheel({main,pool,actions,reduced,blocked,select,tick,settings}){
  main.innerHTML=wheelMarkup(pool)
  const ring=main.querySelector('.wheel')
  const items=[...ring.children]
  paint(ring)
  let width=ring.getBoundingClientRect().width,turn=null
  const observer=new ResizeObserver(([entry])=>{width=entry.contentRect.width;if(active)wake()})
  observer.observe(ring)
  actions.innerHTML='<button class="pause control"></button>'
  const toggle=actions.firstElementChild
  let frame,position=0,velocity=0,held,paused=reduced,active=true,target,nearest=0
  function speedSetting(){
    const seconds=Number(settings?.()?.spin??2)
    return Math.max(0,Math.min(12,Number.isFinite(seconds)?seconds:2))
  }
  let spin=speedSetting(),burst=spin>0?spin+.72:0
  let last=performance.now(),start=last,defer=0
  function pauseLabel(){
    toggle.innerHTML=icon(paused?'play':'pause')+'<span>'+(paused?'Resume rotation':'Pause rotation')+'</span>'
  }
  function pause(){
    burst=0;paused=!paused
    velocity=0
    target=Math.round(position)
    pauseLabel()
    wake()
  }
  toggle.onclick=pause
  pauseLabel()
  function draw(appear=1){
    const entry=1-(1-appear)**3
    ring.style.perspective=width*camera+'px'
    nearest=((Math.round(position)%size)+size)%size
    for(let i=0;i<size;i++){
      const button=items[i]
      const pose=packPose(i-position,entry)
      const {depth,x,z,angle,lift}=pose
      const back=depth<-.01
      button.style.transform='translate3d('+x*width+'px,0,'+(z+lift)*width+'px) rotateY('+angle+'deg)'
      button.style.zIndex=Math.round(100+depth*90)
      button.style.setProperty('--fold',(Math.min(.25,Math.abs(Math.tan(angle*Math.PI/180))*.071)*100)+'%')
      button.classList.toggle('left',angle<0)
      button.style.setProperty('--shade',pose.shade.toFixed(3))
      button.style.setProperty('--light',pose.shine.toFixed(3))
      button.style.setProperty('--shift',(-pose.side*385)+'%')
      if(button.tabIndex!==(i===nearest?0:-1))button.tabIndex=i===nearest?0:-1
      if(button.inert!==back)button.inert=back
    }
  }
  function move(now){
    frame=0
    if(!active)return
    const dt=clamp((now-last)/1000,0,.05)
    last=now
    const appear=reduced?1:clamp((now-start)/630,0,1)
    if(!held&&!blocked()&&!document.hidden){
      if(turn){
        turn.elapsed+=dt
        const t=clamp(turn.elapsed/turn.duration,0,1)
        position=turn.start+(turn.end-turn.start)*ease(t)
        if(t===1){
          position=turn.end
          draw()
          return finishPick()
        }
      }else if(target!=null){
        position+=(target-position)*(1-Math.exp(-16*dt))
        if(Math.abs(target-position)<.002){position=target;target=null}
      }else if(Math.abs(velocity)>.07){
        position+=velocity*dt
        velocity*=Math.exp(-4.6*dt)
        if(Math.abs(velocity)<=.07){target=Math.round(position);velocity=0}
      }else if(!paused&&now>defer&&appear===1){
        // Start fast, then ease to a continuous browsing speed.
        const turnsPerSecond=cruiseTurns+boostTurns*ease(clamp(burst/.72,0,1))
        position-=dt*size*turnsPerSecond
        burst=Math.max(0,burst-dt)
      }
    }
    draw(appear)
    if(turn||!paused||target!=null||velocity||appear!==1)wake()
  }
  function wake(){if(!frame&&active)frame=requestAnimationFrame(move)}
  function focus(n){
    burst=0;position=Math.round(position)+n;target=null;velocity=0
    defer=performance.now()+2400
    draw()
    items[nearest].focus({preventScroll:true})
  }
  ring.onkeydown=e=>{
    if(!active||turn||held)return
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault()
      focus(e.key==='ArrowLeft'?-1:1)
      tick(4)
    }
  }
  ring.onfocusin=e=>{
    if(e.target.matches(':focus-visible')){
      paused=true;velocity=0;target=null;pauseLabel()
      if(!held&&e.target!==items[nearest])items[nearest].focus({preventScroll:true})
    }
  }
  ring.onpointerdown=e=>{
    if(!active||turn||!e.isPrimary||e.button!==0||held)return
    const button=e.target.closest('button')
    const w=ring.getBoundingClientRect().width
    burst=0;held={id:e.pointerId,button,x:e.clientX,y:e.clientY,pos:position,w,t:e.timeStamp,dragged:false}
    velocity=0;target=null
    e.preventDefault()
    ring.setPointerCapture(e.pointerId)
    ring.classList.add('moving')
  }
  ring.onpointermove=e=>{
    if(!held||held.id!==e.pointerId)return
    const delta=e.clientX-held.x
    if(!held.dragged&&Math.hypot(delta,e.clientY-held.y)<7)return
    held.dragged=true
    const prev=position
    position=held.pos-delta/(held.w*pitch)
    if(e.timeStamp>held.t)velocity=clamp((position-prev)*1000/(e.timeStamp-held.t),-6,6)
    held.t=e.timeStamp
    if(Math.round(prev)!==Math.round(position))tick(2)
    draw()
  }
  function finishPick(){
    turn.button.style.visibility='hidden'
    stop()
    select(turn.button.getBoundingClientRect())
  }
  function pick(button){
    if(!active||turn||!button||button.inert)return
    // Resolve the press once. Keep the chosen pack on its arc until face-on.
    const delta=Number(button.dataset.i)-position
    const distance=delta-size*Math.round(delta/size)
    turn={button,start:position,end:Math.round(position+distance),elapsed:0,duration:.18+.11*Math.abs(distance)}
    toggle.disabled=true
    ring.inert=true
    if(reduced||Math.abs(distance)<.01){
      position=turn.end
      draw()
      return finishPick()
    }
    wake()
  }
  function release(e){
    if(!held||held.id!==e.pointerId)return
    const {button,dragged,t}=held
    held=null
    ring.classList.remove('moving')
    if(!dragged&&e.type==='pointerup'&&button)return pick(button)
    if(paused||reduced||e.type!=='pointerup'||e.timeStamp-t>90||Math.abs(velocity)<.1){
      velocity=0
      target=Math.round(position)
      if(reduced){position=target;target=null;draw()}
    }
    defer=performance.now()+1100
    wake()
  }
  ring.onpointerup=ring.onpointercancel=ring.onlostpointercapture=release
  // Pointer-up already resolved the original hit, including while the reel was moving.
  ring.onclick=e=>{if(!e.detail)pick(e.target.closest('button'))}
  function stop(){
    active=false
    cancelAnimationFrame(frame)
    observer.disconnect()
    held=null
    ring.inert=true
    toggle.onclick=null
  }
  stop.update=()=>{
    const value=speedSetting()
    if(!active||spin===value)return
    spin=value;burst=value>0?value+.72:0
    wake()
  }
  draw(reduced?1:0)
  wake()
  return stop
}
