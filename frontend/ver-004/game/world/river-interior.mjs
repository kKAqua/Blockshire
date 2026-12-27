// Packaged in the same closure as the Building Studio model and path modules.
// Only the room is local. The caller owns the player sheet and every shop action.
export function createRiverInterior({scene,c,cast,hero,scale,heroAt,inspectSelf,serve,leave}){
  const $=id=>document.getElementById(id)
  const prompt=$('near'),talk=$('talk'),hint=$('hint'),stick=$('stick')
  const keys=new Set(),touches=new Map(),markers=[],stops=[]
  const labels={tavern:'Tavern Maid',forge:'Blacksmith',fishery:'Fishmonger',tailor:'Clothing Shop',furnisher:'Furniture Shop'}
  const directions=['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
  const actor=makeCanvas(1,1),ink=actor.getContext('2d')
  let site=null,v=null,pos,way=[],goal=null,face='back',moving=false,stride=0,flight=null
  let press=null,delta=null,pinch=0,zoom=1,fade=0,hover=null,arriving=true
  let width,height,k,left,top,focus,elapsed=0,manual=false,tapPoint,tapTarget
  const near=()=>stops.find(({target})=>norm(pos,target)<18&&visibleStep(pos,target,v))
  const screen=([x,y])=>[left+k*x,top+k*y]
  const local=e=>[(e.clientX-left)/k,(e.clientY-top)/k]
  const actorPitch=()=>v.s*.77*clamp(scale(),.5,2)
  const self={kind:'self',label:'Character'}
  const heading=([a,b],[x,y])=>Math.abs(x-a)>Math.abs(y-b)*1.25?x<a?'left':'right':y<b?'back':'front'

  // Use the exact same projected foot point for the actor, camera and stairs.
  function actorPoint(){
    if(!flight)return roomPoint(v,pos)
    const q=flight.up?flight.t:1-flight.t
    const rise=business(site)?61:64
    return v.V([139+4*Math.min(1,q*5),Math.floor(q*16)*rise/16,-53-52*q])
  }
  function follow(dt){
    const [x,y]=actorPoint()
    const gain=reduced||!focus?1:1-Math.exp(-14*dt)
    if(!focus)focus=[x,y]
    focus[0]+=(x-focus[0])*gain
    focus[1]+=(y-focus[1])*gain
  }
  function resize(){
    if(!v)return
    width=innerWidth;height=innerHeight
    const margin=Math.min(62,height*.085)
    const fit=Math.min(width*.97/v.w,(height-margin*2)/v.h)
    // A tall screen needs more magnification to reach a playable character size.
    const close=clamp(Math.min(height/178,Math.max(3,width/192))/(fit*v.s),1.62,3.1)
    if(!manual){
      const p=clamp((elapsed-.30)/1.04,0,1)
      zoom=1+(close-1)*p*p*(3-2*p)
    }
    k=fit*zoom
    // Pan together with the zoom, from a centred cutaway to the character.
    // Leave some room ahead near the perimeter, with no dead zone at the door.
    const amount=clamp((zoom-1)/(close-1),0,1)
    const pan=fit*amount*(Math.max(close,zoom)-.34)
    left=(width-v.w*k)/2-(focus[0]-v.w/2)*pan
    top=(height-v.h*k)/2-(focus[1]-13*v.s-v.h/2)*pan
  }
  function setZoom(value){
    manual=true
    zoom=clamp(value,1,5)
  }
  function stop(){
    if(!site)return
    keys.clear();touches.clear()
    way=[];goal=press=delta=hover=tapPoint=tapTarget=null;pinch=0;moving=false
    scene.style.cursor='default'
    hint.hidden=prompt.hidden=stick.hidden=true
  }
  function resetMarkers(){
    for(const m of markers)m.button.remove()
    markers.length=stops.length=0
  }
  // Use the same world-space hit as clicking the scene. Accessible buttons
  // keep small targets operable on phones without opening a separate menu.
  function marker(stop,show=true){
    const merchant=stop.kind==='merchant'||stop.kind==='maid'
    const kind=merchant?'merchant':stop.kind
    const label=merchant?labels[site.id]:kind==='fitting'?'Fitting Room':kind==='exit'?'Back to Plaza':v.upper?'Downstairs':'Upstairs'
    const m={...stop,kind,label}
    stops.push(m)
    if(!show)return
    const button=document.createElement('button'),icon=makeCanvas(21,18)
    button.type='button';button.dataset.roomStop=kind;button.title=label
    button.setAttribute('aria-label',label)
    button.style.cssText='position:absolute;z-index:1;left:0;top:0;width:38px;height:38px;min-height:0;display:grid;place-items:center;padding:0;border:none;background:none;outline:none;outline-offset:-2px'
    button.onfocus=()=>button.style.outline='2px solid #ffdf84'
    button.onblur=()=>button.style.outline='none'
    icon.style.cssText='width:32px;height:27px;image-rendering:pixelated;filter:drop-shadow(0 2px 0 #150e1b80)'
    const ctx=icon.getContext('2d')
    const rect=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
    const shade='#351f2e',gold='#ffdf84'
    if(merchant){
      rect(1,3,19,9,shade);rect(3,1,15,13,shade);rect(8,13,5,2,shade);rect(9,15,3,2,shade)
      rect(3,4,15,7,'#fff0c8');rect(4,3,13,9,'#fff0c8');rect(9,11,3,3,'#fff0c8')
      for(const x of [5,9,13])rect(x,6,2,3,shade)
    }else if(kind==='fitting'){
      // Gold shirt with a dark collar, hem and sleeve outline.
      rect(4,1,13,16,shade);rect(2,3,17,8,shade);rect(0,5,21,6,shade)
      rect(4,5,13,4,gold);rect(2,7,17,2,gold);rect(6,3,9,12,gold)
      rect(8,3,5,2,shade);rect(9,5,3,1,shade)
      rect(6,3,2,2,'#fff0c8');rect(6,9,1,5,'#fff0c8');rect(7,14,8,1,'#ec9850')
    }else{
      const up=kind==='stair'&&!v.upper
      for(const [n,color] of [[2,shade],[0,gold]]){
        for(let i=0;i<4;i++)for(const dir of [-1,1])
          rect(9+dir*i*2-n,(up?4+i*2:11-i*2)-n,3+2*n,3+2*n,color)
      }
    }
    const tip=document.createElement('span')
    tip.style.cssText='position:absolute;inset:0;pointer-events:none'
    const arrow=document.createElement('span')
    arrow.style.cssText='position:absolute;right:-5px;top:14px;border:5px solid transparent;border-left:7px solid #ffdf84;border-right:0'
    tip.append(arrow)
    Object.assign(m,{button,tip})
    button.append(icon,tip);button.onclick=()=>{if(v&&!flight)select(m)}
    document.body.append(button);markers.push(m)
  }
  function floor(upper,fromStair=false){
    stop();resetMarkers()
    v=renderSite(site,upper?'upper':'ground',0)
    pos=[...(upper?roomPlan.top:fromStair?roomPlan.bottom:roomPlan.entry)]
    face=upper?'left':fromStair?'front':'back'
    arriving=true;fade=reduced?0:.24;flight=null
    document.body.dataset.floor=upper?'upper':'ground'
    focus=null;follow(0)
    if(site.id==='tailor'&&!upper){
      // Both props lead to the same preview. Use one sign above the curtain
      // and leave a walkable gap in front of each solid footprint.
      for(const [name,height,sign] of [['Velvet fitting booth',46,true],['Gold fitting mirror',39,false]]){
        const part=v.parts.find(p=>p.name===name&&!p.hidden)
        if(!part)continue
        const {x,z,w,d}=part
        marker({kind:'fitting',anchor:[x,height,z],target:[x,z+d/2+7],radius:w/2+1},sign)
      }
    }
    for(const m of roomStops(v))marker(m)
    resize()
  }
  function enter(id,upper=false){
    const target=sites.find(s=>s.id===id&&!s.small)
    if(!target||site)return false
    site=target;zoom=1;stride=0
    elapsed=reduced?2:0;manual=false
    document.body.dataset.interior=id
    scene.focus({preventScroll:true})
    floor(upper)
    return true
  }
  function exit(){
    if(!site)return
    const id=site.id
    stop();resetMarkers()
    site=v=flight=null
    delete document.body.dataset.interior
    delete document.body.dataset.floor
    document.body.classList.remove('south')
    scene.focus({preventScroll:true});leave(id)
  }
  function finish(){
    moving=false
    if(!goal)return
    const m=goal
    goal=null
    if(m.kind==='exit')return exit()
    if(m.kind==='merchant'||m.kind==='fitting'){
      const [x,,z]=m.anchor
      face=heading(roomPoint(v,pos),roomPoint(v,[x,z]))
      serve(site.id)
      return
    }
    const up=!v.upper
    if(reduced)return floor(up,true)
    if(!up)floor(false,true)
    flight={up,t:0}
    face=up?'right':'left'
    for(const item of markers)item.button.hidden=true
  }
  function walk(point,m=null){
    stop()
    arriving=false
    way=route(pos,point,v)
    const end=way.at(-1)||pos
    if(m&&norm(end,m.target)<1.2)goal=m
    const reached=goal===m
    if(!way.length)finish()
    return reached
  }
  function select(m){
    scene.focus({preventScroll:true})
    return walk(m.target,m)
  }
  // Guided visits use the same collision solver and finish callback as a tap.
  function approach(kind){
    const m=stops.find(stop=>stop.kind===kind)
    return !!m&&!flight&&select(m)
  }
  function pick(point){
    // The merchant can be in front of the visitor or behind them. Use
    // the same staff mask and depth as the composited room sprite.
    const [x,y,z]=actorPoint(),[u,b]=point
    if(heroAt?.(u,b,x,y,actorPitch())&&
        !(v.host&&hostCovers(v,u,b,z+(y-b)/(v.s*Math.sqrt(3))+3.5)))return self
    if(v.host&&hostHit(v,point))return markers.find(m=>m.kind==='merchant')
    for(const m of stops){
      if(m.kind==='merchant')continue
      if(m.kind==='fitting'){
        const [x,,z]=m.anchor,[cx,top]=v.V(m.anchor)
        const [,base]=v.V([x,0,z])
        if(Math.abs(u-cx)<=v.s*m.radius&&b>=top-2*v.s&&b<=base+v.s*m.radius/2)return m
        continue
      }
      if(norm(point,v.V(m.anchor))<v.s*(m.kind==='stair'?19:12))return m
      if(m.kind==='stair'&&!v.upper){
        for(let i=0;i<16;i++)if(norm(point,v.V([143,4*i,-56-3.3*i]))<v.s*12)return m
      }
    }
  }
  function update(dt){
    if(!v)return
    // Model creation can make the first street frame several hundred ms long.
    // Don't let that frame consume the opening shot.
    const step=Math.min(dt,.06)
    elapsed=Math.min(2,elapsed+step)
    fade=Math.max(0,fade-step)
    advance(dt)
    if(v)follow(dt)
  }
  function advance(dt){
    if(flight){
      flight.t=Math.min(1,flight.t+dt*1.15);stride+=dt*380
      if(flight.t===1){
        if(flight.up)floor(true,true)
        else{flight=null;face='front'}
      }
      return
    }
    const held=(a,b)=>Number(keys.has(a)||keys.has(b))
    const [dx,dy]=delta||[held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),held('KeyS','ArrowDown')-held('KeyW','ArrowUp')]
    const prev=pos
    let remain=(keys.has('ShiftLeft')||keys.has('ShiftRight')?133:86)*dt
    if(dx||dy){
      arriving=false
      way=[];goal=null
      const [a,b]=floorAt(v,v.ox+v.s*dx,v.oy+v.s*dy)
      const f=remain/Math.hypot(a,b)
      for(const [u,w] of [[a*f,b*f],[a*f,0],[0,b*f]]){
        if(!u&&!w)continue
        const next=[pos[0]+u,pos[1]+w]
        if(walkable(...next,v)&&visibleStep(pos,next,v)){pos=next;break}
      }
    }else while(way.length&&remain>0){
      const d=norm(pos,way[0])
      if(d>remain){pos=pos.map((p,i)=>p+(way[0][i]-p)*remain/d);break}
      remain-=d;pos=way.shift()
    }
    const d=norm(prev,pos)
    moving=d>.001
    if(moving){
      stride+=d*v.s
      face=heading(roomPoint(v,prev),roomPoint(v,pos))
    }
    if(goal&&!way.length)finish()
  }

  // Composite the equipped character once. Cut a translucent silhouette
  // against the model depth buffer without reading opaque-origin sprites.
  function playerAt([x,y,z]){
    const size=40*actorPitch()
    const u=Math.floor(x-size*.62),b=Math.floor(y-size*1.1)
    const w=Math.ceil(size*1.24),h=Math.ceil(size*1.25)
    if(actor.width!==w||actor.height!==h){actor.width=w;actor.height=h}
    ink.save();ink.clearRect(0,0,w,h);ink.translate(-u,-b)
    ink.imageSmoothingEnabled=false
    cast(hero(),x,y,face,size,moving||!!flight,stride,true,undefined,ink)
    ink.restore()
    const step=Math.max(1,Math.floor(size/40))
    ink.save();ink.beginPath()
    for(let j=0;j<h;j+=step){
      const sy=b+j+Math.floor(step/2)
      const d=z+(y-sy)/(v.s*Math.sqrt(3))+3.5
      let start=-1
      for(let i=0;i<w;i+=step){
        const sx=u+i+Math.floor(step/2)
        const covered=(sx>=0&&sx<v.w&&v.depth[sy*v.w+sx]>d)||
          (v.host&&typeof hostCovers==='function'&&hostCovers(v,sx,sy,d))
        if(covered&&start<0)start=i
        if(!covered&&start>=0){ink.rect(start,j,i-start,step);start=-1}
      }
      if(start>=0)ink.rect(start,j,w-start,step)
    }
    ink.globalCompositeOperation='destination-out';ink.globalAlpha=.7;ink.fill()
    ink.restore()
    c.drawImage(actor,u,b)
  }
  // A zoomed-in visitor can still choose the stairs, the clerk or the door.
  // Edge pointers use the same walk targets as their in-room counterparts.
  function placeMarkers(opacity){
    const inset=Math.min(108,height*.24),placed=[]
    for(const m of markers){
      const {button,tip}=m
      button.hidden=!!flight||opacity>.5
      if(button.hidden)continue
      const [x,y]=screen(v.V(m.anchor))
      const yy=y-(m.kind==='merchant'?15:m.kind==='exit'?-19:10)
      const px=clamp(x,29,width-29)
      let py=clamp(yy,29,height-29)
      const edge=px!==x||py!==yy
      if(edge){
        py=clamp(py,inset,height-inset)
        const step=py>height/2?-45:45
        while(placed.some(([a,b])=>Math.abs(a-px)<42&&Math.abs(b-py)<42))py+=step
        tip.style.transform='rotate('+Math.atan2(yy-py,x-px)+'rad)'
      }
      placed.push([px,py])
      tip.hidden=!edge
      button.style.background=edge?'#241b1dea':'none'
      button.style.borderRadius=edge?'50%':'0'
      button.style.transform='translate('+Math.round(px-19)+'px,'+Math.round(py-19)+'px)'
      button.style.filter=hover===m||goal===m?'brightness(1.25)':''
    }
  }

  function draw(t){
    if(!v)return
    resize()
    if(v.host)paintHost(v,t,reduced)
    const ratioX=scene.width/width,ratioY=scene.height/height
    c.save()
    c.setTransform(1,0,0,1,0,0);c.globalAlpha=1
    c.fillStyle='#000';c.fillRect(0,0,scene.width,scene.height)
    c.setTransform(k*ratioX,0,0,k*ratioY,left*ratioX,top*ratioY)
    c.imageSmoothingEnabled=false
    c.drawImage(v.canvas,0,0)
    if(way.length){
      const [x,y]=roomPoint(v,way.at(-1))
      c.beginPath();c.ellipse(x,y,5*v.s,2.5*v.s,0,0,Math.PI*2)
      c.lineWidth=2/k;c.strokeStyle='#ffe6ac';c.stroke()
    }
    const at=actorPoint()
    playerAt(at)
    const opacity=Math.max(fade/.24,flight?.up?clamp((flight.t-.88)/.12,0,1):0)
    if(opacity){
      c.setTransform(1,0,0,1,0,0);c.globalAlpha=opacity;c.fillStyle='#000';c.fillRect(0,0,scene.width,scene.height)
    }
    c.restore()
    placeMarkers(opacity)
    const m=!flight&&!arriving&&!moving&&!way.length&&near()
    prompt.hidden=!m
    if(m){
      document.body.classList.toggle('south',screen(at)[1]>height-128)
      const label=(matchMedia('(pointer:fine)').matches?'E · ':'')+m.label
      if(talk.textContent!==label)talk.textContent=label
    }
  }

  // Capture only while indoors. Street controls, chat and the parent shop
  // dialogs keep their normal lifetime and never receive indoor gestures.
  function listen(el,name,fn){
    el.addEventListener(name,e=>{
      if(!site)return
      e.stopImmediatePropagation()
      if(!flight)fn(e)
    },{capture:true,passive:false})
  }
  function focusHint(e){
    hover=pick(local(e))
    hint.hidden=!hover
    scene.style.cursor=hover?'pointer':'default'
    if(hover){
      hint.textContent=hover.label
      hint.style.transform='translate('+clamp(e.clientX+12,4,width-hint.offsetWidth-4)+'px,'+Math.max(4,e.clientY-42)+'px)'
    }
  }
  listen(talk,'click',()=>{const m=near();if(m)select(m)})
  listen(scene,'pointerdown',e=>{
    if(e.button!==0)return
    scene.focus({preventScroll:true})
    scene.setPointerCapture(e.pointerId)
    const p=[e.clientX,e.clientY]
    touches.set(e.pointerId,p)
    if(touches.size===2){
      pinch=norm(...touches.values());press=delta=null;stick.hidden=true
    }else if(e.isPrimary){press=p;tapPoint=local(e);tapTarget=pick(tapPoint)}
    hint.hidden=true
  })
  listen(scene,'pointermove',e=>{
    const point=[e.clientX,e.clientY]
    if(touches.has(e.pointerId))touches.set(e.pointerId,point)
    if(touches.size===2){
      const length=norm(...touches.values())
      if(pinch)setZoom(zoom*length/pinch)
      pinch=length;return
    }
    if(!press){if(e.pointerType==='mouse')focusHint(e);return}
    const distance=norm(press,point)
    if(distance<8&&!delta)return
    delta=point.map((n,i)=>n-press[i])
    stick.hidden=false
    stick.style.left=press[0]-38+'px';stick.style.top=press[1]-38+'px'
    const [x,y]=delta.map(n=>n*28/Math.max(28,distance))
    stick.firstElementChild.style.transform='translate('+x+'px,'+y+'px)'
  })
  listen(scene,'pointerup',e=>{
    touches.delete(e.pointerId)
    const tap=press&&!delta
    press=delta=null;stick.hidden=true
    if(!tap)return
    const p=tapPoint,m=tapTarget
    if(m===self){stop();inspectSelf()}
    else if(m)select(m)
    else walk(floorAt(v,...p))
  })
  listen(scene,'pointercancel',stop)
  listen(scene,'pointerleave',()=>{hover=null;hint.hidden=true})
  listen(scene,'wheel',e=>{
    if(e.ctrlKey)return
    e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0016))
  })
  addEventListener('keydown',e=>{
    if(!site||e.altKey||e.ctrlKey||e.metaKey)return
    const code=e.code
    const move=directions.includes(code)||code==='ShiftLeft'||code==='ShiftRight'
    if(!move&&!['KeyG','KeyE','Escape','Digit0'].includes(code))return
    e.preventDefault();e.stopImmediatePropagation()
    if(code==='Escape'||code==='KeyG'){if(!e.repeat)exit();return}
    if(flight)return
    if(move)keys.add(code)
    else if(code==='Digit0'&&!e.repeat){
      if(manual&&zoom===1){manual=false;elapsed=reduced?2:.30}
      else setZoom(1)
    }
    else if(code==='KeyE'&&!e.repeat){const m=near();if(m)select(m)}
  },true)
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('blur',stop)
  return {enter,exit,resize,stop,update,draw,approach,get busy(){return !!flight||way.length>0},get active(){return !!site},get id(){return site?.id},get upper(){return !!v?.upper}}
}
