import {loadCast,drawGenesis} from './genesis.mjs'
import {asset} from './paths.mjs'
// All positions here are in background pixels at the soles of each sprite.
import {npc,residentVisible} from './npc.mjs'

const W=1672,H=941,{min,max,round,hypot,sin,cos,abs}=Math
const clamp=(x,l,h)=>max(l,min(x,h))
const residents=Object.entries(npc)
const points={
  inn:[212,512,'back'],seeds:[487,659,'left'],trade:[1028,633,'back'],
  forge:[967,383,'right'],camp:[1044,910,'right'],home:[852,359,'left'],river:[1550,484,'right']
}
const areas={
  inn:[[33,192],[217,135],[460,23],[618,47],[697,211],[738,418],[527,510],[400,554],[160,527],[53,409]],
  forge:[[996,266],[1055,157],[1157,55],[1387,111],[1480,220],[1449,424],[1315,411],[1174,393],[995,365]],
  seeds:[[65,695],[154,622],[353,578],[478,651],[510,785],[265,865],[54,794]],
  trade:[[970,430],[1063,393],[1191,428],[1260,484],[1257,579],[1120,615],[956,556]],
  camp:[[955,784],[1065,684],[1479,589],[1565,678],[1565,864],[1280,923],[1047,898],[950,844]],
  home:[[777,239],[993,69],[1055,94],[942,319],[823,363]],
  river:[[1456,412],[1672,432],[1672,549],[1454,513]]
}
function inside(poly,x,y){
  let result=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j]
    if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)result=!result
  }
  return result
}
function hit(x,y,hosts){
  for(const [id,p] of hosts){
    if(!p.hidden&&abs(x-p.x)<=max(30,p.size*.4)&&y>=p.y-p.size-34&&y<=p.y+2)return id
  }
  // Include the stone steps, which are also walkable for keyboard players.
  if(inside([[178,393],[254,418],[276,496],[254,545],[145,509]],x,y))return 'inn'
  // Building silhouettes may overlap the lane. Keep its paving walkable.
  if(inside(areas.river,x,y))return 'river'
  if(streets.can(x,y))return
  return Object.keys(areas).find(id=>inside(areas[id],x,y))
}
const dir=(dx,dy)=>abs(dx)>abs(dy)?dx<0?'left':'right':dy<0?'back':'front'
function load(path,full=false){
  const im=new Image()
  return new Promise((resolve,reject)=>{im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Missing '+path));im.src=asset(full?path:path+'.png')})
}
const group=(base,names)=>Promise.all(names.map(n=>Promise.all(['front','side','back'].map(d=>load(base+'/'+n+'/'+d)))))
const moves=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowRight','ArrowLeft','ArrowUp','ArrowDown'])
export async function createWalk({scene,state,actors,pets,paintLocals,tip,open,note,ui,panel,L}){
  const $=s=>document.querySelector(s),c=scene.getContext('2d',{alpha:false})
  const studio=globalThis.BS?.studio===true?globalThis.BS:null
  const editing=()=>studio&&!studio.preview
  const scaleOf=n=>Number.isFinite(n)?clamp(n,.05,20):1
  const [original,people]=await Promise.all([load('plaza/plaza'),loadCast(path=>load(path.slice(0,-4)))])
  // Never mutate the shared NPC catalogue. Server actions and menu portraits
  // use the same identity even when an editor moves the corresponding host.
  const props=residents.map(([id,p])=>({key:'npc-'+id,name:p.name,actor:p.actor,x:p.x,y:p.y,w:p.size*.8,h:p.size}))
  const local=Object.fromEntries(residents.map(([id,p])=>[id,{...p}]))
  const locals=Object.entries(local),hosts=locals.filter(([,p])=>!p.ambient)
  const spots=Object.fromEntries(Object.entries(points).map(([k,v])=>[k,[...v]]))
  let bg=original,background=null,request=0,lastSpawn,heroScale=1
  async function swapBackground(path){
    if(path===background)return
    const id=++request
    background=path
    try{
      const image=path?await load(path,true):original
      if(request===id)bg=image
    }catch(e){
      if(request===id){bg=original;background=null;console.warn('Could not load the market backdrop.',e)}
    }
  }
  function applyHosts(){
    for(const [id,p] of locals){
      const key='npc-'+id,edit=studio?.settings?.props?.[key]??{},base=npc[id]
      p.x=Number.isFinite(edit.x)?edit.x:base.x;p.y=Number.isFinite(edit.y)?edit.y:base.y
      p.size=base.size*scaleOf(edit.scale)
      p.moved=p.x!==base.x||p.y!==base.y
      p.custom=p.moved||p.size!==base.size||bg!==original
      p.hidden=!residentVisible(id,studio)
      // A shop still has its original entrance when its host is removed.
      if(!p.ambient)spots[id]=p.moved&&!p.hidden?[...streets.nearest(p.x,p.y+p.size*.52),'back']:points[id]
    }
  }
  const beasts=[]
  const player={x:756,y:668,walk:false,stride:0,face:'front'},pet={x:697,y:689,face:'right',steps:0}
  let selected=state.pet
  const swap=async()=>{
    if(selected<0 && state.pet>=0)Object.assign(pet,{x:player.x-50,y:player.y,face:'right',steps:0})
    selected=state.pet
    if(selected<0)return
    if(!beasts[selected]){
      const i=selected
      beasts[i]=(await group('pets',[pets[i]]))[0]
    }
  }
  await swap()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const held=new Set(),dust=[],view={x:0,y:0,z:1}
  let path=[],pending=null,t=0,prev=performance.now(),stick=null,hover=null,near='',timer=0,zoom=1,aim=null,press=null
  const stickUI=$('#stick'),hint=$('#hint'),talk=$('#talk'),prompt=$('#near')
  const caption=id=>id==='inn'?L('Enter ','进入')+tip(id):local[id]&&!local[id].hidden?local[id].name+' · '+tip(id):tip(id)
  const target=(x,y)=>state.pet>=0&&beasts[state.pet]&&hypot(x-pet.x,y-pet.y+21)<24?'camp':hit(x,y,hosts)
  const restore=(x,y,w,h)=>{if(bg===original)c.drawImage(bg,x,y,w,h,x,y,w,h)}
  function update(){
    if(!studio)return
    const settings=studio.settings||{},spawn=settings.spawn
    const face=['front','back','left','right'].includes(spawn?.face)?spawn.face:'front'
    const tag=(spawn?spawn.x+'|'+spawn.y+'|'+face:'default')+'|'+studio.preview
    if(tag!==lastSpawn){
      lastSpawn=tag;stop()
      const sx=Number.isFinite(spawn?.x)?spawn.x:756,sy=Number.isFinite(spawn?.y)?spawn.y:668
      const [x,y]=editing()?[sx,sy]:streets.nearest(sx,sy)
      Object.assign(player,{x,y,face,stride:0})
      Object.assign(pet,{x:x-59,y:y+21,steps:0})
    }
    heroScale=scaleOf(settings.heroScale)
    state.night=!!settings.night
    if(editing())stop()
    resize()
    if(background!==(settings.background||null))return swapBackground(settings.background||null).then(draw)
    draw()
  }
  function resize(){
    const w=innerWidth,h=innerHeight,r=min(2,devicePixelRatio||1,2250/max(w,h))
    if(scene.width!==round(w*r))scene.width=round(w*r)
    if(scene.height!==round(h*r))scene.height=round(h*r)
    if(editing()){
      Object.assign(view,{x:0,y:0,w:W,h:H,z:w/W})
      return
    }
    const base=max(w/W,h/H)
    // Fill the viewport without stretching the map. The camera follows on either cropped axis.
    const z=base*zoom
    view.w=w/z;view.h=h/z;view.z=z
    camera(1)
  }
  function camera(dt){
    const k=dt===1||reduced?1:1-Math.exp(-9*dt)
    const targetX=clamp(player.x-view.w*.5,0,max(0,W-view.w))
    const targetY=clamp(player.y-view.h*.63,0,max(0,H-view.h))
    view.x+=(targetX-view.x)*k;view.y+=(targetY-view.y)*k
  }
  document.addEventListener("visibilitychange",()=>{prev=performance.now();held.clear()})
  function stop(){
    path=[];pending=null;aim=null;held.clear();player.walk=false;stick=null;press=null;stickUI.hidden=true;hint.hidden=true
  }
  function start(x,y,id){
    stop()
    path=streets.route(player.x,player.y,x,y)
    if(!path.length)return
    pending=id;aim=path.at(-1);timer=0;note(65,.12,.022)
  }
  function go(id){start(...spots[id].slice(0,2),id)}
  function nearest(){
    // Also accept E at the workshop's east stairs, away from the anvil.
    let d=hypot(player.x-1376,player.y-455),id=d<108?'forge':''
    d=min(d,108)
    for(const [k,[x,y]] of Object.entries(spots)){
      const a=hypot(player.x-x,player.y-y)
      if(a<d){d=a;id=k}
    }
    if(player.y<336&&player.x>810&&player.x<1045)id='home'
    if(player.y>876&&player.x>=548&&player.x<=900)id='home'
    return id
  }
  function interact(){
    const id=nearest()
    if(!id)return open('map')
    stop();player.face=spots[id][2];open(id)
  }
  talk.onclick=interact
  function advance(dt){
    let dx=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'))
    let dy=Number(held.has('KeyS')||held.has('ArrowDown'))-Number(held.has('KeyW')||held.has('ArrowUp'))
    const oldX=player.x,oldY=player.y
    const speed=held.has('ShiftLeft')||held.has('ShiftRight')?465:278
    if(stick){dx=stick.dx;dy=stick.dy}
    if(dx||dy){
      const step=dt*speed/(max(hypot(dx,dy),stick?22:1))
      const x=player.x+dx*step,y=player.y+dy*step
      if(streets.can(x,y)){player.x=x;player.y=y}
      else{
        const [a,b]=streets.nearest(x,y)
        if(hypot(a-player.x,b-player.y)<speed*dt+1){player.x=a;player.y=b}
      }
      player.face=dir(dx,dy)
    }else if(path.length){
      let left=speed*dt*(pending?1.17:1)
      while(left>0&&path.length){
        const [x,y]=path[0],dx=x-player.x,dy=y-player.y,len=hypot(dx,dy)
        if(len>1)player.face=dir(dx,dy)
        if(len<=left){player.x=x;player.y=y;left-=len;path.shift()}
        else{player.x+=dx*left/len;player.y+=dy*left/len;left=0}
      }
      if(!path.length)aim=null
    }
    const walked=hypot(player.x-oldX,player.y-oldY)
    player.walk=walked>.02
    const stride=player.stride
    player.stride+=walked
    if(!reduced&&Math.floor(stride/23)!==Math.floor(player.stride/23))dust.push([oldX,oldY,t])
    while(dust.length&&t-dust[0][2]>.4)dust.shift()
    const px=player.x-pet.x,py=player.y-pet.y,len=hypot(px,py)
    if(state.pet>=0&&len>62){
      const move=min(len-60,dt*(260+max(0,len-60)*5))
      pet.steps+=move;pet.face=dir(px,py)
      pet.x+=move*px/len;pet.y+=move*py/len
    }
    if(!path.length&&pending){
      timer+=dt;player.face=spots[pending][2]
      if(timer>.13){const n=pending;pending=null;note(72);note(76,.24,.03,.1);open(n)}
    }
    const n=nearest()
    if(n!==near||(n&&!talk.textContent.includes(caption(n)))){
      near=n
      if(n)talk.textContent=(matchMedia('(pointer:fine)').matches?'E  ·  ':'')+caption(n)
    }
    const hidden=!near||!!aim||!!pending||panel.open||!$('#toast').hidden
    if(prompt.hidden!==hidden)prompt.hidden=hidden
  }
  function oval(x,y,w,h,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fill()
  }
  function cast(id,x,y,face,size=70,walk=false,stride=0,shadow=true){
    drawGenesis(c,people,id,{x,y,face,walk,stride},t,size/40,reduced,shadow)
  }
  function buddy(){
    const frames=beasts[state.pet];if(!frames)return
    const x=round(pet.x),y=round(pet.y),float=[4,5,8,11,13,14].includes(state.pet)
    const rise=reduced?0:float?round(5+3*sin(t*3.3)):round(abs(5*sin(pet.steps*.092)))
    const side=pet.face==='left'||pet.face==='right'
    c.save();c.translate(x,y);if(pet.face==='left')c.scale(-1,1)
    oval(0,0,16,5,'#301d304d')
    c.drawImage(frames[side?1:pet.face==='back'?2:0],-23,-45-rise,46,46)
    c.restore()
  }
  function pin(x,y,gold){
    x=round(x);y=round(y+(reduced?0:sin(t*4)*3))
    for(const [w,h,dy,color] of [[24,5,-3,'#442335'],[18,5,2,'#442335'],[12,5,7,'#442335'],[6,3,12,'#442335'],[18,4,0,gold],[12,3,4,gold],[6,3,7,gold],[14,2,0,'#fff5b8']]){
      c.fillStyle=color;c.fillRect(x-w/2,y+dy,w,h)
    }
  }
  // A single pixel speech balloon identifies each host. No permanent labels.
  function speech({x,y,size},active){
    const k=clamp(1/view.z,.9,1.42)
    c.save()
    c.translate(x,round(y-size-4+(reduced?0:sin(t*2+x)*1.5)))
    c.scale(k,k)
    c.fillStyle='#372236'
    c.fillRect(-13,-18,26,13);c.fillRect(-11,-20,22,17)
    c.fillRect(-5,-3,8,2);c.fillRect(-5,-1,5,2)
    c.fillStyle=active?'#9ff0c3':'#ffedbf'
    c.fillRect(-11,-16,22,9);c.fillRect(-9,-18,18,13);c.fillRect(-3,-5,4,2)
    c.fillStyle='#532931'
    for(const d of [-7,-1,5])c.fillRect(d,-13,3,3)
    c.restore()
  }
  function draw(){
    const footY=(player.y-view.y)*view.z
    const low=footY>innerHeight-108
    if(ui.classList.contains('south')!==low)ui.classList.toggle('south',low)
    const sx=scene.width/view.w,sy=scene.height/view.h
    c.setTransform(sx,0,0,sy,-view.x*sx,-view.y*sy)
    c.imageSmoothingEnabled=sx<1.2
    c.drawImage(bg,0,0,W,H);c.imageSmoothingEnabled=false
    if(studio)applyHosts()
    paintLocals(c,t,cast,restore,state.hero,reduced,local,bg!==original,editing())
    for(const [x,y,time] of dust){
      const f=(t-time)/.4;c.globalAlpha=.56*(1-f);c.fillStyle='#f9cd86'
      c.fillRect(round(x-5-f*4),round(y-f*12),5,4);c.fillRect(round(x+6+f*3),round(y-f*8),3,3)
    }
    c.globalAlpha=1
    if(aim&&!ui.hidden){
      const [x,y]=aim
      c.lineWidth=2.6;c.strokeStyle='#fff9c9';c.beginPath();c.ellipse(x,y,16+sin(t*7)*1.5,7,0,0,Math.PI*2);c.stroke()
      oval(x,y,4,2,'#fffad0')
    }
    if(state.pet>=0&&pet.y<player.y)buddy()
    studio?.world({x:view.x,y:view.y,w:view.w,h:view.h,actor:{x:player.x,y:player.y,face:player.face},baseScale:2,props},c)
    const showHero=studio?.visible?.('hero')!==false
    if(showHero)cast(state.hero,player.x,player.y,player.face,80*heroScale,player.walk,player.stride,true)
    if(state.pet>=0&&pet.y>=player.y)buddy()
    if(player.y<345||(state.pet>=0&&pet.y<345)){
      c.save();c.beginPath();c.moveTo(804,199);c.lineTo(870,230);c.lineTo(906,230);c.lineTo(960,205);c.lineTo(966,252)
      c.lineTo(939,238);c.lineTo(927,260);c.lineTo(917,239);c.lineTo(902,259);c.lineTo(892,242);c.lineTo(882,263);c.lineTo(873,242);c.lineTo(858,260);c.lineTo(847,235);c.lineTo(838,254);c.lineTo(807,220)
      c.closePath();c.clip();restore(803,199,164,69);c.restore()
    }
    if(bg===original)drawPlazaAir(c,t,state.night,reduced)
    else if(state.night){c.fillStyle='#11184880';c.fillRect(0,0,W,H)}
    if(!ui.hidden){
      const active=pending||hover||near
      for(const [id,p] of hosts)if(id!=='inn'&&!p.hidden)speech(p,id===active)
      if(showHero&&player.y>80*heroScale+52)pin(player.x,player.y-80*heroScale-18,'#ffb831')
      if(hover==='river'&&!aim&&!panel.open)pin(points.river[0],points.river[1]-26,'#99ebbb')
    }
  }
  function project(e){return [e.clientX/view.z+view.x,e.clientY/view.z+view.y]}
  function unhover(){hover=null;hint.hidden=true;scene.style.cursor='default'}
  scene.addEventListener('pointermove',e=>{
    if(editing())return
    if(press&&e.pointerId===press.id){
      const dx=e.clientX-press.x,dy=e.clientY-press.y
      if(!stick&&hypot(dx,dy)<9)return
      if(!stick){aim=null;path=[];pending=null;unhover()}
      stick={dx,dy}
      stickUI.hidden=false;stickUI.style.left=(press.x-38)+'px';stickUI.style.top=(press.y-38)+'px'
      const q=28/max(28,hypot(dx,dy))
      stickUI.firstElementChild.style.transform='translate('+dx*q+'px,'+dy*q+'px)'
      return
    }
    if(e.pointerType!=='mouse'||panel.open)return
    const [x,y]=project(e),id=target(x,y)
    if(!player.walk&&!aim&&!pending&&hypot(x-player.x,y-player.y+36*heroScale)>12)player.face=dir(x-player.x,y-player.y+36*heroScale)
    if(!id||ui.hidden)return unhover()
    hover=id;hint.hidden=false;hint.textContent=caption(id);scene.style.cursor='pointer'
    hint.style.transform='translate('+clamp(e.clientX+15,5,innerWidth-hint.offsetWidth-6)+'px,'+max(6,e.clientY-hint.offsetHeight-9)+'px)'
  })
  scene.addEventListener('pointerleave',unhover)
  scene.addEventListener('pointerdown',e=>{
    if(editing()||e.button!==0||!e.isPrimary||panel.open)return
    scene.focus({preventScroll:true});scene.setPointerCapture(e.pointerId)
    press={x:e.clientX,y:e.clientY,id:e.pointerId}
  })
  scene.addEventListener('pointerup',e=>{
    if(!press||e.pointerId!==press.id)return
    const wasDrag=!!stick
    press=null;stick=null;stickUI.hidden=true;unhover()
    if(wasDrag)return
    const [x,y]=project(e),id=target(x,y)
    if(id)return go(id)
    if(studio?.visible?.('hero')!==false&&hypot(x-player.x,y-player.y+38*heroScale)<34*heroScale)return open('hero')
    start(x,y,null)
  })
  scene.addEventListener('pointercancel',()=>stop())
  scene.addEventListener('wheel',e=>{
    if(editing()||panel.open||e.ctrlKey||abs(e.deltaY)<1)return
    e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0012),1,1.65);unhover();resize()
  },{passive:false})
  addEventListener('keydown',e=>{
    if(editing()||panel.open||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact();return}
    if(e.code==='Digit0'){zoom=1;resize();return}
    if(e.code==='ShiftLeft'||e.code==='ShiftRight')held.add(e.code)
    if(!moves.has(e.code))return
    e.preventDefault();held.add(e.code);path=[];pending=null;aim=null;unhover()
  })
  addEventListener('keyup',e=>held.delete(e.code))
  addEventListener('blur',()=>{stop();unhover()})
  addEventListener('resize',resize)
  if(studio)await update()
  else resize()
  function frame(now){
    const dt=min(.42,max(0,(now-prev)/1000))
    if(!panel.open&&dt>(path.length||player.walk||stick||held.size ? .013 : .032)){
      prev=now;t+=dt
      if(!editing()){
        for(let remaining=dt;remaining>0&&!panel.open;remaining-=1/45)advance(min(remaining,1/45))
        camera(dt)
      }
      draw()
    }else if(panel.open)prev=now
    requestAnimationFrame(frame)
  }
  if(!studio)draw()
  requestAnimationFrame(frame)
  return {player,stop,go,swap,update,draw,valid:streets.can}
}
