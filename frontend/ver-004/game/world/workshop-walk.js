// The workshop runs inside the same sandbox as the market. Only the smith
// forwards an interaction to the parent, never the doorway or room load.
globalThis.enterWorkshop=function({canvas,BS,smithId,people,drawGenesis,routePlanner,interact,leave,reduced,shade}){
  const room=makeWorkshop(),c=canvas.getContext('2d',{alpha:false})
  const {width,height,spawn,smith,counter,exit,can}=room
  const actor={x:spawn[0],y:spawn[1],stride:0,face:'front',walk:false}
  const vendor={x:smith[0],y:smith[1],face:'front'}
  // Use the estate's indoor pathfinder in half-resolution board units.
  const plan=routePlanner({indoor:true},(x,y)=>can(x*2,y*2))
  const half=p=>({x:p.x/2,y:p.y/2})
  const $=id=>document.getElementById(id)
  const near=$('near'),talk=$('talk'),hint=$('hint'),stick=$('stick')
  const clamp=(v,lo,hi)=>Math.min(Math.max(lo,v),hi)
  const distance=([x,y])=>Math.hypot(x-actor.x,y-actor.y)
  const nearby=()=>distance(counter)<=86?'smith':distance(exit)<=78?'exit':''
  const label=id=>id==='smith'?'Talk to '+(BS.cast[smithId]?.name||'the smith'):'Return to plaza'
  const keys=new Set(),fine=matchMedia('(pointer:fine)').matches
  let view,press,path=[],pending='',time=0,last=0,leaving=false
  function unhover(){
    hint.hidden=true;canvas.style.cursor=''
  }
  function stop(){
    keys.clear();press=null;stick.hidden=true;path=[];pending='';actor.walk=false;unhover()
  }
  function use(id){
    if(!id||id!==nearby()||leaving)return
    stop()
    if(id==='exit'){leaving=true;leave();return}
    actor.face='back'
    interact()
  }
  function point(e){
    return [view.x+e.clientX/view.z,view.y+e.clientY/view.z]
  }
  function hit([x,y]){
    if((Math.abs(x-vendor.x)<37&&y>vendor.y-102&&y<=vendor.y)||
      (x>=490&&x<=774&&y>=320&&y<=424))return 'smith'
    if(x>=502&&x<=650&&y>=622&&y<=722)return 'exit'
    return ''
  }
  function walk(pos){
    pending=hit(pos)
    if(pending==='smith'&&nearby()===pending)return use(pending)
    const [x,y]=pending==='smith'?counter:pending==='exit'?exit:pos
    path=plan(half(actor),half({x,y})).map(p=>[p.x*2,p.y*2])
    if(!path.length){const id=pending;pending='';use(id)}
  }
  talk.onclick=()=>{canvas.focus({preventScroll:true});use(nearby())}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||leaving)return
    stop();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId)
    press={id:e.pointerId,pos:point(e),x:e.clientX,y:e.clientY}
  })
  canvas.addEventListener('pointermove',e=>{
    if(press&&press.id===e.pointerId){
      const x=e.clientX-press.x,y=e.clientY-press.y,len=Math.hypot(x,y)
      if(stick.hidden&&len<9)return
      press.dx=len>5?x:0;press.dy=len>5?y:0
      stick.hidden=false;stick.style.left=(press.x-38)+'px';stick.style.top=(press.y-38)+'px'
      const f=Math.min(1,28/(len||1))
      stick.firstElementChild.style.transform='translate('+x*f+'px,'+y*f+'px)'
    }else if(e.pointerType==='mouse'){
      const id=hit(point(e))
      if(!id)return unhover()
      canvas.style.cursor='pointer';hint.hidden=false;hint.textContent=label(id)
      const x=clamp(e.clientX+12,6,innerWidth-hint.offsetWidth-6)
      hint.style.transform='translate('+x+'px,'+Math.max(6,e.clientY-hint.offsetHeight-10)+'px)'
    }
  })
  canvas.addEventListener('pointerleave',unhover)
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(!press||press.id!==e.pointerId)return
    const {pos}=press,tap=stick.hidden&&type==='pointerup'
    press=null;stick.hidden=true
    if(tap)walk(pos)
  })
  addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='KeyE'&&!e.repeat){e.preventDefault();use(nearby());return}
    if(!/^(Arrow(Left|Right|Up|Down)|Key[WASD]|Shift(Left|Right))$/.test(e.code))return
    e.preventDefault();keys.add(e.code)
    if(!e.code.startsWith('Shift')){path=[];pending='';unhover()}
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',stop)
  function advance(dt){
    const down=(a,b)=>Number(keys.has(a)||keys.has(b))
    let dx=press?.dx??(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'))
    let dy=press?.dy??(down('KeyS','ArrowDown')-down('KeyW','ArrowUp'))
    const target=path[0]
    if(target){dx=target[0]-actor.x;dy=target[1]-actor.y}
    const n=Math.hypot(dx,dy),step=(down('ShiftLeft','ShiftRight')||press&&n>54?380:222)*dt
    actor.walk=false
    if(n>0){
      const f=(target?Math.min(n,step):step)/n
      const x=actor.x,y=actor.y
      actor.face=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'back':'front'
      if(can(x+dx*f,y+dy*f)){actor.x+=dx*f;actor.y+=dy*f}
      else if(can(x+dx*f,y))actor.x+=dx*f
      else if(can(x,y+dy*f))actor.y+=dy*f
      const d=Math.hypot(actor.x-x,actor.y-y)
      actor.stride+=d;actor.walk=d>.001
      if(target&&d<.001&&n>.01){path=[];pending=''}
    }
    if(target&&distance(target)<.01){
      path.shift()
      if(!path.length&&pending){const id=pending;pending='';use(id);return}
    }
    if(actor.walk&&distance(exit)<18)use('exit')
  }
  function render(dt){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),z=Math.max(w/width,h/height)
    const dpr=Math.min(2,devicePixelRatio||1,2420/Math.max(w,h))
    if(canvas.width!==Math.round(w*dpr))canvas.width=Math.round(w*dpr)
    if(canvas.height!==Math.round(h*dpr))canvas.height=Math.round(h*dpr)
    const vw=w/z,vh=h/z
    const ease=!view||reduced||view.w!==vw||view.h!==vh?1:1-Math.exp(-12*dt)
    const follow=(at,old,size,limit,bias)=>old+(clamp(at-size*bias,0,Math.max(0,limit-size))-old)*ease
    view={x:follow(actor.x,view?.x||0,vw,width,.5),y:follow(actor.y,view?.y||0,vh,height,.62),w:vw,h:vh,z}
    const sx=canvas.width/vw,sy=canvas.height/vh
    c.setTransform(sx,0,0,sy,-view.x*sx,-view.y*sy)
    c.imageSmoothingEnabled=false
    const id=!path.length&&stick.hidden&&nearby()
    room.draw(c,time,()=>{
      if(!pending&&path.length){
        const [x,y]=path.at(-1)
        c.strokeStyle='#ffe49e';c.lineWidth=2;c.beginPath()
        c.moveTo(x-14,y);c.lineTo(x,y-7);c.lineTo(x+14,y);c.lineTo(x,y+7);c.closePath();c.stroke()
      }
      if(BS.visible('hero')){
        BS.follow(c,actor,time,2)
        drawGenesis(c,people,BS.loadout.hero,actor,time,2,reduced)
      }
    },()=>{
      drawGenesis(c,people,smithId,vendor,time,2,reduced)
      if(id==='smith')return
      const x=vendor.x,y=vendor.y-94
      c.fillStyle='#372236';c.fillRect(x-14,y,28,17);c.fillRect(x-4,y+17,6,4)
      c.fillStyle='#ffedbf';c.fillRect(x-12,y+2,24,13);c.fillRect(x-2,y+15,3,4)
      c.fillStyle='#532931';for(const i of [-7,0,7])c.fillRect(x+i-2,y+7,4,4)
    },reduced,actor.y,actor.x)
    shade?.(c,width,height)
    BS.world({...view,actor,baseScale:2},c)
    near.hidden=!id
    if(id){
      // The red carpet and threshold must remain tappable after closing the shop.
      const focus=id==='smith'?vendor:actor
      const x=clamp((focus.x-view.x)*z,Math.min(92,w/2),Math.max(w-92,w/2))
      const y=clamp((focus.y-94-view.y)*z-42,Math.min(114,h*.26),h-126)
      near.style.left=Math.round(x)+'px'
      near.style.top=Math.round(y)+'px'
      near.style.bottom='auto'
      const caption=(fine?'E · ':'')+label(id)
      if(talk.textContent!==caption)talk.textContent=caption
    }
  }
  function frame(now){
    if(leaving)return
    const dt=Math.min((now-last)/1000,.08)
    const active=keys.size||press||path.length||actor.walk
    if(dt>=(active ? .012 : .032)){
      last=now;time+=dt
      for(let n=dt;n>0&&!leaving;n-=.01)advance(Math.min(n,.01))
      render(dt)
    }
    requestAnimationFrame(frame)
  }
  const update=()=>render(0)
  addEventListener('resize',update)
  update();requestAnimationFrame(frame)
  return {update}
}
