import {drawGenesis,loadCast} from './genesis.mjs'
import {asset,params,storage} from './paths.mjs'
import {drawMaid} from './attendant.mjs'
import {W,H,unit,left,world,stairs,arrows,windowSpot,starts,arrivals,stairAreas,floors,foreground} from './inn-map.mjs'
import {lightRoom,arrow} from './inn-light.mjs'
import {interiorFrame,spritePitch,interiorSpeed,destinationMarker} from './interior.mjs'

const clamp=(x,l,r)=>Math.min(r,Math.max(l,x))
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function inside(poly,x,y){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [u,v]=poly[i],[a,b]=poly[j]
    if((v>y)!==(b>y)&&x<(a-u)*(y-v)/(b-v)+u)hit=!hit
  }
  return hit
}
function clear(f,x,y){
  const [area,...blocked]=floors[f]
  return inside(area,x,y)&&!blocked.some(poly=>inside(poly,x,y))
}
function path(valid,from,to){
  function sight(a,b){
    const n=Math.max(1,Math.ceil(dist(a,b)/1.6))
    for(let i=1;i<=n;i++)if(!valid(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false
    return true
  }
  if(sight(from,to))return [to]
  const step=4,q=[from],parent=[-1],seen=new Set(),dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]
  let best=0,cost=dist(from,to)
  search:for(let i=0;i<q.length;i++){
    for(const [dx,dy] of dirs){
      const p=[q[i][0]+dx*step,q[i][1]+dy*step],k=Math.round(p[0])+1024*Math.round(p[1])
      if(seen.has(k)||!sight(q[i],p))continue
      seen.add(k);q.push(p);parent.push(i)
      const d=dist(p,to)
      if(d<cost){best=q.length-1;cost=d}
      if(d<step*1.5&&sight(p,to)){
        q.push(to);parent.push(q.length-2);best=q.length-1;break search
      }
    }
  }
  const out=[]
  while(best>0){
    out.unshift(q[best])
    let i=parent[best]
    while(i>0&&sight(q[parent[i]],q[best]))i=parent[i]
    best=i
  }
  return out
}
async function load(path){
  const im=new Image()
  im.src=asset(path);await im.decode();return im
}
const keyset=['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d','shift']
export async function createLantern(canvas,{hero,floor,change,chime,interact,night=false}){
  const studio=globalThis.BS?.studio===true?globalThis.BS:null
  const editing=()=>studio&&!studio.preview
  const arrival=params().get('arrival')
  const [images,atlas,...layers]=await Promise.all([loadCast(load),
    !studio||!floor?load('tavern/maid.png'):null,
    ...[0,17].map((n,i)=>!studio||i===floor?load('tavern/'+n+'.png'):null)])
  const c=canvas.getContext('2d'),keys=new Set()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const $=s=>document.querySelector(s)
  const button=$('#action'),bubble=$('#bubble'),stick=$('#stick'),tourButton=$('#tour')
  const pixel=spritePitch(unit)
  const requests=$('#requests')
  requests.hidden=true
  const [mx,my]=world(283,285)
  const baseMaid={key:'npc-maid',name:'侍女 · Tavern Maid',x:mx,y:my,w:27*pixel,h:38*pixel}
  const maid={x:baseMaid.x,y:baseMaid.y,scale:pixel}
  const hasMaid=()=>!floor&&studio?.visible?.(baseMaid.key)!==false
  let bg=null,background=null,request=0,heroScale=1,lastSpawn
  let paused=false,route=[],action=null,view=null,clock=0,prev=0
  let actor={x:0,y:0,stride:0,walk:false,face:'front'}
  const xy=()=>[actor.x,actor.y]
  const valid=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&clear(floor,x,y)&&
    (!hasMaid()||Math.hypot(x-maid.x,(y-maid.y)*1.5)>maid.scale*9)
  let pointer=null,guide=true,bubbleEnd=0,tour=null
  function stop(){
    keys.clear();route=[];action=null;actor.walk=false
    pointer=null;stick.hidden=true
  }
  function spawnAt([x,y,face]){
    stop();view=null
    Object.assign(actor,{x,y,face,stride:0})
  }
  async function update(){
    if(!studio)return
    const settings=studio.settings||{},spawn=settings.spawn
    const edit=settings.props?.[baseMaid.key]||{}
    $('#maid-help').hidden=!hasMaid()
    maid.x=edit.x??baseMaid.x;maid.y=edit.y??baseMaid.y;maid.scale=pixel*clamp(edit.scale||1,.25,4)
    const face=['front','back','left','right'].includes(spawn?.face)?spawn.face:'front'
    const tag=(spawn?spawn.x+'|'+spawn.y+'|'+face:'default')+'|'+studio.preview
    if(tag!==lastSpawn){
      lastSpawn=tag
      let start=starts[floor]
      if(spawn&&(editing()||valid(spawn.x,spawn.y)))start=[spawn.x,spawn.y,face]
      if(!editing()&&arrival==='stairs')start=arrivals[floor]
      spawnAt(start)
    }
    if(editing())stop()
    heroScale=Number.isFinite(settings.heroScale)?clamp(settings.heroScale,.05,20):1
    const path=settings.background||null
    if(path===background)return render(0)
    const id=++request
    background=path
    try{
      const image=path?await load(path):null
      if(request===id){bg=image;view=null;render(0)}
    }catch(e){
      if(request===id){bg=null;background=null;console.warn('Could not load the tavern backdrop.',e);render(0)}
    }
  }
  function visit(next,automated=false){
    stop();clearSpeech()
    chime(next?'up':'down')
    if(studio){
      if(automated)storage.setItem('lantern.tour',next)
      else endTour()
      return studio.link('stairs')
    }
    floor=Number(next)===1?1:0
    spawnAt(arrivals[floor]);change(floor)
    if(automated)startTour(true)
  }
  spawnAt(starts[floor])
  function nearby(){
    const opts=[['stairs',dist(xy(),stairs[floor]),26]]
    if(floor)opts.push(['window',dist(xy(),windowSpot),29])
    if(hasMaid())opts.push(['maid',dist(xy(),[maid.x,maid.y]),27+8*maid.scale])
    return opts.filter(k=>k[1]<=k[2]).sort((a,b)=>a[1]-b[1])[0]?.[0]
  }
  function clearSpeech(){
    bubble.hidden=true;requests.hidden=true
  }
  requests.onclick=e=>{
    e.preventDefault()
    if(editing()||paused||requests.hidden||nearby()!=='maid')return
    clearSpeech();interact()
  }
  function look(){
    actor.face='back'
    bubble.textContent='Beyond the branches, smoke curls from the smithy above the market stalls.'
    bubble.hidden=false;bubbleEnd=clock+4.4
    chime('look')
  }
  function use(what=nearby()){
    if(paused||editing()||!what)return
    if(what==='maid'&&hasMaid()&&dist(xy(),[maid.x,maid.y])<=27+8*maid.scale){
      stop()
      actor.face=Math.abs(maid.x-actor.x)>Math.abs(maid.y-actor.y)?(maid.x<actor.x?'left':'right'):(maid.y<actor.y?'back':'front')
      if(!requests.hidden){clearSpeech();return interact()}
      bubble.textContent='You can see the whole market from the round window upstairs. Look for the striped awning!'
      bubbleEnd=clock+5
      requests.hidden=false;bubble.hidden=false
      chime('talk')
      return render(0)
    }
    if(what==='window'&&floor&&dist(xy(),windowSpot)<=29){stop();return look()}
    if(what==='stairs'&&dist(xy(),stairs[floor])<=26)return visit(1-floor)
  }
  function approach(){
    const offset=maid.scale*10+14
    return [[1,.35],[0,1],[-1,.35],[1,0],[-1,0],[0,-1]]
      .map(([i,j])=>[maid.x+i*offset,maid.y+j*offset]).find(p=>valid(...p))||[maid.x,maid.y]
  }
  function showTour(on){
    tourButton.setAttribute('aria-pressed',String(on))
    $('#tour span').textContent=on?'End tour':'Tour'
  }
  function endTour(){
    if(tour){stop();tour=null;showTour(false)}
    storage.removeItem('lantern.tour')
  }
  function startTour(last=false){
    stop();guide=false;clearSpeech()
    const spots=floor?
      [[...world(369,321),'back'],[...windowSpot,'window'],[...world(558,326),'right'],[...world(389,360),'front']]:
      [[...world(386,310),'back'],[...world(570,268),'right'],[...world(475,357),'left'],...(hasMaid()?[[...approach(),'left']]:[])]
    if(!last)spots.push([...stairs[floor],'stairs'])
    tour={spots,until:clock,next:null}
    showTour(true)
  }
  function tourStep(){
    if(!tour||route.length||clock<tour.until)return
    if(tour.next){
      const task=tour.next
      tour.next=null
      if(task==='stairs'){
        tour=null
        return visit(1-floor,true)
      }
      if(task==='window')look()
      else actor.face=task
      tour.until=clock+(task==='window'?3.3:1.3)
      return
    }
    if(!tour.spots.length)return endTour()
    const [x,y,task]=tour.spots.shift()
    route=path(valid,xy(),[x,y])
    tour.next=task
  }
  tourButton.onclick=()=>{if(!editing()&&!paused)tour?endTour():startTour()}
  button.onclick=()=>use()
  window.addEventListener('keydown',e=>{
    if(editing()||paused||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey)return
    const k=e.key.toLowerCase()
    if(k==='escape'){endTour();clearSpeech();return}
    if(keyset.includes(k)){
      if(k!=='shift'){endTour();guide=false;route=[];action=null}
      keys.add(k);e.preventDefault()
    }
    if(k==='e'&&!e.repeat){e.preventDefault();endTour();use()}
  })
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur',()=>{keys.clear();pointer=null;stick.hidden=true})
  function point(e){
    const rect=canvas.getBoundingClientRect()
    return [view.x+(e.clientX-rect.left)*view.w/rect.width,view.y+(e.clientY-rect.top)*view.h/rect.height]
  }
  function hit([x,y]){
    if(hasMaid()&&Math.abs(x-maid.x)<15*maid.scale&&y>maid.y-39*maid.scale&&y<maid.y+9*maid.scale)return 'maid'
    if(dist([x,y],arrows[floor])<14||inside(stairAreas[floor],x,y))return 'stairs'
    if(floor&&dist([x,y],world(330,141))<72*unit)return 'window'
    return null
  }
  function walkTo(pos){
    action=hit(pos)
    if(action&&action===nearby())return use(action)
    const target=action==='stairs'?stairs[floor]:action==='window'?windowSpot:action==='maid'?approach():pos
    route=path(valid,xy(),target)
    if(!route.length&&action){const pending=action;action=null;use(pending)}
  }
  canvas.addEventListener('pointerdown',e=>{
    if(editing()||paused||!view||e.button!==0||pointer)return
    endTour();stop();guide=false;clearSpeech()
    canvas.focus({preventScroll:true})
    if(e.pointerType==='mouse')return walkTo(point(e))
    canvas.setPointerCapture(e.pointerId)
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,pos:point(e)}
  })
  canvas.addEventListener('pointermove',e=>{
    if(editing()||paused||!view)return
    if(e.pointerType==='mouse')canvas.style.cursor=hit(point(e))?'pointer':''
    if(!pointer||pointer.id!==e.pointerId)return
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,n=Math.hypot(dx,dy)
    if(n<8&&stick.hidden)return
    pointer.dx=n>5?dx:0;pointer.dy=n>5?dy:0
    const scale=Math.min(1,28/Math.max(1,n))
    stick.hidden=false;stick.style.left=pointer.x+'px';stick.style.top=pointer.y+'px'
    $('#stick b').style.transform='translate('+dx*scale+'px,'+dy*scale+'px)'
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{
    if(!pointer||e.pointerId!==pointer.id)return
    const {pos}=pointer
    pointer=null
    if(type==='pointerup'&&stick.hidden)walkTo(pos)
    stick.hidden=true
  })
  function move(dt){
    tourStep()
    const down=(a,b)=>Number(keys.has(a)||keys.has(b))
    let dx=pointer?.dx||down('arrowright','d')-down('arrowleft','a'),dy=pointer?.dy||down('arrowdown','s')-down('arrowup','w')
    const auto=!dx&&!dy&&route.length
    if(auto){dx=route[0][0]-actor.x;dy=route[0][1]-actor.y}
    const n=Math.hypot(dx,dy),step=interiorSpeed(unit,keys.has('shift')||pointer&&n>52)*dt
    actor.walk=false
    if(n){
      const scale=(auto?Math.min(n,step):step)/n
      const x=actor.x+dx*scale,y=actor.y+dy*scale,was=xy()
      actor.face=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'back':'front')
      if(valid(x,y)){actor.x=x;actor.y=y}
      else if(valid(x,actor.y))actor.x=x
      else if(valid(actor.x,y))actor.y=y
      const distance=dist(was,xy())
      if(Math.floor(actor.stride/21)!==Math.floor((actor.stride+distance)/21))chime('step')
      actor.stride+=distance;actor.walk=distance>.001
      if(actor.walk)clearSpeech()
      if(auto&&!actor.walk&&step>.01&&n>step){route=[];action=null}
    }
    if(auto&&n<=step+.001){
      route.shift()
      if(!route.length&&action){const pending=action;action=null;use(pending)}
    }
  }
  function hints(edit){
    const near=edit||tour||route.length?null:nearby()
    if(near||clock>4.8)guide=false
    $('#guide').style.opacity=guide&&!edit?'1':'0'
    if(clock>bubbleEnd)bubble.hidden=true
    if(near!=='maid')requests.hidden=true
    if(!bubble.hidden){
      const half=Math.min(155,canvas.clientWidth*.4)+6
      const speaker=floor?actor:maid
      bubble.style.left=clamp((speaker.x-view.x)/view.w*canvas.clientWidth,half,canvas.clientWidth-half)+'px'
      bubble.style.top=Math.max(bubble.offsetHeight+8||135,(speaker.y-47*(floor?pixel*heroScale:maid.scale)-view.y)/view.h*canvas.clientHeight)+'px'
    }
    button.hidden=!near||!bubble.hidden||!requests.hidden
    if(near){
      const label=near==='stairs'?(floor?'Downstairs':'Upstairs'):near==='maid'?'Talk':'Look outside'
      if($('#action span').textContent!==label)$('#action span').textContent=label
    }
  }
  function render(dt){
    const dpr=Math.min(2,devicePixelRatio||1)
    const width=Math.max(1,Math.round(canvas.clientWidth*dpr)),height=Math.max(1,Math.round(canvas.clientHeight*dpr))
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const edit=editing()
    view=edit?{x:0,y:0,w:W,h:H}:interiorFrame(actor,canvas.clientWidth,canvas.clientHeight,unit,view,dt,reduced)
    const {w,h}=view,z=width/w
    c.setTransform(z,0,0,height/h,-view.x*z,-view.y*height/h)
    c.fillStyle='#100c20';c.fillRect(view.x-1,view.y-1,w+2,h+2)
    c.imageSmoothingEnabled=true
    const scenery=()=>bg?c.drawImage(bg,0,0,W,H):c.drawImage(layers[floor],left,0,768*unit,H)
    scenery()
    if(!bg)lightRoom(c,floor,clock,studio?.settings?.night||(!studio&&night),reduced)
    arrow(c,arrows[floor],!floor,reduced?0:clock)
    if(route.length&&!action&&!tour){
      destinationMarker(c,...route.at(-1),unit)
    }
    const props=floor?[]:[{...baseMaid,x:maid.x,y:maid.y}]
    studio?.world({...view,actor:{x:actor.x,y:actor.y,face:actor.face},baseScale:pixel,props},c)
    const attendant=()=>{if(hasMaid())drawMaid(c,atlas,maid,clock,reduced)}
    if(actor.y>=maid.y)attendant()
    if(studio?.visible?.('hero')!==false)drawGenesis(c,images,hero,actor,clock,pixel*heroScale,reduced)
    if(actor.y<maid.y)attendant()
    if(!bg)for(const [depth,poly] of foreground[floor]){
      if(actor.y>=depth||actor.x<Math.min(...poly.map(p=>p[0]))-25||actor.x>Math.max(...poly.map(p=>p[0]))+25||actor.y<Math.min(...poly.map(p=>p[1])))continue
      c.save();c.beginPath()
      for(const p of poly)c.lineTo(...p)
      c.closePath();c.clip();scenery();lightRoom(c,floor,clock,studio?.settings?.night||(!studio&&night),reduced);c.restore()
    }
    if(!bg){
      c.fillStyle='#2f214714'
      c.fillRect(view.x,view.y,w,h)
    }
    hints(edit)
  }
  function frame(now){
    const dt=prev?Math.min(.04,(now-prev)/1000):0
    prev=now
    if(!paused){clock+=dt;if(!editing())move(dt);if(!paused)render(dt)}
    requestAnimationFrame(frame)
  }
  if(studio)await update()
  if(arrival==='stairs'&&storage.getItem('lantern.tour')===String(floor))startTour(true)
  storage.removeItem('lantern.tour')
  requestAnimationFrame(frame)
  return {
    select(id){hero=id;render(0)},visit,paused:()=>paused,
    pause(value){paused=value;if(value){endTour();stop()}},
    update,valid
  }
}
