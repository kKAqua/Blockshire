import {study,decodeMotion,drawPose,timing} from '../../toolbox/pet-motion.mjs?v=1'
import {rules} from './rules.mjs?v=1'
const $=id=>document.getElementById(id),bs=window.BS
const world=$('world'),ctx=world.getContext('2d'),W=965,H=536
const areas=['Firefly Forest','Tidal Cavern','Aurora Ruins']
const code=id=>'M'+String(id).padStart(3,'0')
const img=async src=>{const node=new Image();node.src=src;await node.decode();return node}
const key=id=>'Wildlife/1/'+id,heroKey=()=>'GenesisCharacters/1/'+Number($('hero').value)
const native=a=>a.revision===1&&!a.composition
const cache=new Map()
function art(a){
  if(!native(a))return a.assets
  if(!cache.has(a.id))cache.set(a.id,study(a.id))
  return cache.get(a.id)
}
const defaults={size:100,sx:617,sy:274}
let config,hero,pet,id=1,region=0,recipe,loaded=false,epoch=0,paused=false,visible=true
let stage,attempts,elapsed,stageTime,remaining,avatar,visitor,aim,approaching,keys=new Set()
let atlas,sheet,map,camX,camY,lastFrame
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v))
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const actor=(x,y,dir)=>({x,y,dir,walking:false,time:0})
const size=()=>[57,64,76,82,83,65,62,65,82,78,60,70,67,80,88][id-1]*config.size/100
const layoutKey=()=> 'blockshire:encounters:layout:v1:'+id
function layout(reset=false){
  config={...defaults}
  if(!reset)try{
    const v=JSON.parse(localStorage.getItem(layoutKey()))
    for(const k of Object.keys(defaults))if(Number.isFinite(v?.[k]))config[k]=clamp(v[k],+$(k).min,+$(k).max)
  }catch{}
  for(const k of Object.keys(defaults))$(k).value=config[k]
  $('percent').value=config.size+'%'
  $('layoutState').textContent=reset?'Defaults · Save to keep':'Per species · This browser only'
}
for(const k of Object.keys(defaults))$(k).oninput=()=>{
  config[k]=+$(k).value
  $('percent').value=config.size+'%'
  $('layoutState').textContent='Unsaved layout'
  if(loaded)restart()
}
$('initial').onclick=()=>{layout(true);if(loaded)restart()}
$('save').onclick=()=>{
  try{localStorage.setItem(layoutKey(),JSON.stringify(config));$('layoutState').textContent='Saved '+code(id)+' in this browser'}
  catch{$('layoutState').textContent='Storage unavailable'}
}
function pickers(){
  for(const [i,b] of [...$('regions').children].entries())b.setAttribute('aria-pressed',String(i===region))
  const group=[]
  for(let i=region*5+1;i<=region*5+5;i++){
    const a=bs.get(key(i)),b=document.createElement('button'),pic=new Image()
    pic.src=art(a).front;pic.alt='';b.title=code(i)+' · '+a.name
    b.append(pic,document.createTextNode(a.name));b.setAttribute('aria-pressed',String(i===id))
    b.onclick=()=>select(i)
    group.push(b)
  }
  $('species').replaceChildren(...group)
}
function conditions(){
  recipe=rules(bs,id,Number($('hero').value))
  $('odds').textContent=recipe.percent+'% per feed'
  $('rarity').textContent=code(id)+' · '+recipe.tier
  $('conditions').textContent=recipe.requirement+' · '+recipe.ticks+' blocks'
  $('food').replaceChildren(...recipe.food.map(({name,count,image})=>{
    const row=document.createElement('div'),im=new Image(),n=document.createElement('b')
    im.src=image;im.alt='';n.textContent='× '+count
    row.append(im,document.createTextNode(name),n)
    return row
  }))
}
async function select(next,keep=false){
  const n=++epoch
  loaded=false;keys.clear();id=next;region=Math.floor((id-1)/5)
  $('act').disabled=true;$('toast').textContent='Loading the trail…'
  $('clock').hidden=true;ctx.clearRect(0,0,W,H)
  try{
    bs.select(key(id));pet=bs.get(key(id));hero=bs.get(heroKey())
    if(!keep)layout()
    if(paused)toggle()
    pickers();conditions()
    $('map').textContent=areas[region];$('name').textContent=pet.name
    $('version').textContent=native(pet)?'Motion study':'Studio v'+pet.revision
    $('studio').href=bs.link('studio',key(id))
    const u=new URL(location.href);u.searchParams.set('asset',key(id));history.replaceState(null,'',u)
    if(parent!==window)parent.postMessage({type:'blockshire:encounter:selected',asset:key(id)},location.origin)
    const slug=areas[region].toLowerCase().replace(' ','-')
    const assets=await Promise.all([img('../art/encounters/'+slug+'.webp'),img(hero.sheet),decodeMotion(art(pet))])
    if(n!==epoch)return
    ;[map,sheet,atlas]=assets
    loaded=true;restart()
  }catch(err){
    if(n!==epoch)return
    $('toast').textContent='Could not load this scene. Restart to retry.'
    console.error(err)
  }
}
function restart(){
  elapsed=0;attempts=0;remaining=$('result').value==='timeout'?5:recipe.ticks*2
  avatar=actor(385,331,'right')
  visitor=actor(config.sx,config.sy,'front')
  camX=455;camY=290;aim=null;approaching=false;keys.clear()
  change($('result').value==='empty'?'empty':'wild')
  paint()
}
function change(value){
  stage=value;stageTime=0
  const [message,cta]={
    empty:['No tracks this time.','Find visitor'],
    wild:[pet.name+' appeared!','Approach & feed'],
    approach:['Approaching '+pet.name+'…','Cancel approach'],
    feeding:['Offering '+recipe.food[0].name+'…','Feeding…'],
    retry:['Still wary. Try another meal.','Feed again'],
    fled:['The visitor slipped away.','Try again'],
    tamed:['A new bond with '+pet.name+'!','Claim & follow'],
    follow:[pet.name+' is following you.','New encounter']
  }[value]
  $('toast').textContent=message
  $('act').textContent=cta
  $('act').disabled=value==='feeding'
  $('attempt').textContent=value==='empty'?'':attempts+' / 3 feeds'
  $('clock').hidden=!['wild','retry','approach','feeding'].includes(stage)
}
function approach(){
  if(!['wild','retry'].includes(stage))return
  approaching=true;aim=null;keys.clear();change('approach')
}
function cancel(){
  if(approaching){approaching=false;change(attempts?'retry':'wild')}
}
$('act').onclick=()=>{
  if(!loaded)return
  if(paused)toggle()
  if(stage==='approach'){cancel();return}
  if(stage==='tamed'){change('follow');world.focus({preventScroll:true});return}
  if(stage==='empty'){$('result').value='success';restart();return}
  if(stage==='fled'||stage==='follow'){restart();return}
  approach()
}
function toggle(){paused=!paused;$('pause').textContent=paused?'Resume':'Pause';keys.clear()}
$('pause').onclick=toggle
$('reset').onclick=()=>{if(paused)toggle();loaded?restart():select(id)}
$('hero').onchange=()=>select(id,true)
$('result').onchange=()=>{
  if(!loaded)return
  if(paused)toggle()
  if(stage==='retry'&&['random','success','fail'].includes($('result').value))return
  restart()
}
function inside(p){
  const dx=p.x-482,dy=p.y-297
  const r=Math.max(1,Math.hypot(dx/352,dy/133))
  return {x:482+dx/r,y:297+dy/r}
}
const zoom=1.18
world.onpointerdown=e=>{
  if(!loaded||e.button!==0||stage==='feeding')return
  world.focus({preventScroll:true})
  const rect=world.getBoundingClientRect()
  const p={x:camX+((e.clientX-rect.left)*W/rect.width-W/2)/zoom,y:camY+((e.clientY-rect.top)*H/rect.height-H/2)/zoom}
  if(paused)toggle()
  if(['wild','retry'].includes(stage)&&distance(p,{x:visitor.x,y:visitor.y-size()*.34})<size()*.52)return approach()
  cancel();aim=inside(p)
}
const keyMap={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]}
addEventListener('keydown',e=>{
  if(!loaded||paused||e.altKey||e.ctrlKey||e.metaKey||['INPUT','SELECT','BUTTON','SUMMARY'].includes(e.target.tagName))return
  const k=e.key.length===1?e.key.toLowerCase():e.key
  if(!Object.hasOwn(keyMap,k))return
  e.preventDefault();cancel();keys.add(k);aim=null
})
addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key))
addEventListener('blur',()=>keys.clear())
addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='blockshire:encounter:visible')return
  visible=!!e.data.visible;keys.clear()
})
function look(a,dx,dy){
  if(Math.abs(dx)+Math.abs(dy)>.1)a.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'front':'back'
}
function move(a,target,speed,dt,gap=0){
  const len=distance(a,target)
  if(len<=gap+.5)return true
  const dx=target.x-a.x,dy=target.y-a.y,r=Math.min(len-gap,speed*dt)/len
  const p=inside({x:a.x+dx*r,y:a.y+dy*r})
  look(a,dx,dy);a.walking=distance(a,p)>.02
  a.x=p.x;a.y=p.y
  return false
}
function update(dt){
  elapsed+=dt;stageTime+=dt
  avatar.walking=visitor.walking=false
  if(!$('clock').hidden){
    remaining=Math.max(0,remaining-dt)
    if(!remaining){approaching=false;change('fled')}
  }
  if(stage!=='feeding'){
    if(approaching){
      if(move(avatar,visitor,155,dt,65)){
        approaching=false;look(avatar,visitor.x-avatar.x,visitor.y-avatar.y)
        look(visitor,avatar.x-visitor.x,avatar.y-visitor.y)
        attempts++;change('feeding')
      }
    }else if(keys.size){
      let dx=0,dy=0
      for(const k of keys){dx+=keyMap[k][0];dy+=keyMap[k][1]}
      move(avatar,{x:avatar.x+dx*25,y:avatar.y+dy*25},160,dt)
    }else if(aim&&move(avatar,aim,160,dt))aim=null
  }
  if(stage==='wild'&&!$('position').open){
    const phase=stageTime%12
    if(phase>1.6&&phase<4.5)move(visitor,inside({x:config.sx-88,y:config.sy+20}),48,dt)
    if(phase>4.5&&phase<6)visitor.dir='front'
    if(phase>=6&&phase<10)move(visitor,{x:config.sx,y:config.sy},46,dt)
    if(phase>=10)visitor.dir='front'
  }
  if(stage==='feeding'&&stageTime>1.1){
    const mode=$('result').value,win=mode==='success'||(mode==='random'&&Math.random()*100<recipe.percent)
    change(win?'tamed':attempts>=3?'fled':'retry')
  }
  if(stage==='follow'){
    if(distance(visitor,avatar)>66)move(visitor,avatar,187,dt,55)
    else if(!avatar.walking)visitor.dir='front'
  }
  const blend=1-Math.exp(-dt*5)
  camX+=(clamp(avatar.x,W/(2*zoom),W-W/(2*zoom))-camX)*blend
  camY+=(clamp(avatar.y,H/(2*zoom),H-H/(2*zoom))-camY)*blend
  for(const a of [avatar,visitor]){if(a.walking!==a.prev)a.time=0;a.prev=a.walking;a.time+=dt*1000}
}
function paint(){
  ctx.imageSmoothingEnabled=false
  ctx.setTransform(zoom,0,0,zoom,Math.round(W/2-camX*zoom),Math.round(H/2-camY*zoom))
  ctx.drawImage(map,0,0,W,H)
  const t=elapsed
  for(let i=0;i<37;i++){
    const x=(127*i+Math.sin(i*21+t*.9)*15+20)%W
    const y=(i*73+(region===2?1:-1)*t*(8+i%9)%H+H)%H
    ctx.globalAlpha=.36+.28*Math.sin(i+t*2)
    ctx.fillStyle=['#fcff86','#8eeeff','#ffffff'][region]
    ctx.fillRect(Math.round(x),Math.round(y),i%3+1,i%3+1)
  }
  ctx.globalAlpha=1
  if(aim){
    ctx.strokeStyle='#ffeaae';ctx.lineWidth=2;ctx.beginPath()
    ctx.ellipse(aim.x,aim.y,9,4,0,0,Math.PI*2);ctx.stroke()
  }
  const visiblePet=!['empty','fled'].includes(stage)
  for(const a of (visiblePet?[avatar,visitor]:[avatar]).sort((a,b)=>a.y-b.y)){
    const player=a===avatar,action=a.walking?'walk':'idle',x=Math.round(a.x),y=Math.round(a.y)
    ctx.fillStyle='#1b193958'
    ctx.beginPath();ctx.ellipse(x,y,player?20:size()*.29,6,0,0,Math.PI*2);ctx.fill()
    if(player){
      const clip=hero.motion.clips[a.dir+'-'+action]
      const [sx,sy]=clip.stops.find(k=>a.time%clip.length<k[2])||clip.stops[0]
      ctx.drawImage(sheet,sx,sy,32,42,x-32,y-80,64,84)
    }else{
      const s=Math.round(size()),side=['left','right'].includes(a.dir)
      const frame=Math.floor(a.time/timing[action])%8
      ctx.save();ctx.translate(x,y)
      if(a.dir==='left')ctx.scale(-1,1)
      drawPose(ctx,atlas,side?'side':a.dir,action,frame,-s/2,-s*.9,s)
      ctx.restore()
      const top=y-s+Math.round(Math.sin(t*4)*3)
      if(stage==='tamed'||stage==='feeding'){
        ctx.fillStyle='#ff6a86'
        for(const [j,line] of ['0110110','1111111','1111111','0111110','0011100','0001000'].entries()){
          for(let i=0;i<7;i++)if(line[i]==='1')ctx.fillRect(x+3*i-10,top-12+j*3,3,3)
        }
      }else if(stage!=='follow'){
        ctx.fillStyle='#382039';ctx.fillRect(x-5,top-10,10,14);ctx.fillRect(x-4,top+4,8,7)
        ctx.fillStyle='#ffdc77';ctx.fillRect(x-3,top-8,6,10);ctx.fillRect(x-2,top+5,4,4)
      }
    }
  }
  ctx.resetTransform()
  const n=Math.ceil(remaining),clock=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  if($('clock').textContent!==clock)$('clock').textContent=clock
}
function loop(now){
  const dt=Math.min(.05,(now-(lastFrame||now))/1000)
  lastFrame=now
  if(loaded&&!paused&&visible&&!document.hidden){update(dt);paint()}
  requestAnimationFrame(loop)
}
await bs.ready
for(let i=0;i<3;i++){
  const btn=document.createElement('button')
  btn.textContent=bs.get('Farms/1/'+i).name
  btn.onclick=()=>select(i*5+1)
  $('regions').append(btn)
}
for(let i=0;i<13;i++)$('hero').add(new Option(bs.get('GenesisCharacters/1/'+i).name,i))
bs.on(e=>{
  if(e.topic==='admin'&&pet)conditions()
  if(e.topic!=='final')return
  if([key(id),heroKey()].includes(e.key))select(id,true)
  else if(e.key.startsWith('Wildlife/'))pickers()
  else if(e.key.startsWith('Farm/'))conditions()
})
const initial=bs.get(bs.selected)
select(initial?.collection==='Wildlife'?initial.id:1)
requestAnimationFrame(loop)
