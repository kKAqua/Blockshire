import {portraitURL} from './portraits.mjs'
import {roomSurface} from './layout.mjs'
import {homes,roomFor,roomCell,address,downstairs} from './rooms.mjs'
import {imageFor} from './scene.mjs'
import {createEstate} from './controller.mjs'
import {names,houses,actors} from './geometry.mjs'
import {newBeds,seedLists,grow,farmWork} from './demo-state.mjs'
import {drawProduce} from './field.mjs'

const $=s=>document.querySelector(s)
const canvas=$('#farm'),panel=$('dialog'),section=$('section'),notice=$('#notice'),tip=$('#tip')
const regions=names.map((_,i)=>newBeds(i)),bag=new Map()
const modes=['auto','seed','water','harvest']
const weather=['fair','rain','snow']
const weatherName=['Clear','Rain','Snow']
const labels={auto:'Tend',seed:'Plant',water:'Water',harvest:'Harvest',map:'Change homestead',bag:'Backpack',exit:'Leave house',door:'Enter house',mailbox:'Read mail',cart:'Backpack',sign:'Change homestead',well:'Water all seedlings',lantern:'Switch light',scarecrow:'Check crops',snowman:'Snowman',stump:'Songbird'}
const image=path=>'<img alt="" src="./art/items/'+path+'.png">'
const title=k=>k==='iceflower'?'Ice Flower':k==='sugarcane'?'Sugar Cane':k.charAt(0).toUpperCase()+k.slice(1)
const paths={
  sun:['#ffbc3a','M7 0h2v3H7zM7 13h2v3H7zM0 7h3v2H0zM13 7h3v2h-3zM2 2h2v2H2zM12 2h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z','#fff387','M6 5h4v1h1v2H9v2H6V9H5V6h1z'],
  moon:['#ffdc82','M6 1h3v2H7v4h1v2h2v1h5v2h-2v2h-2v1H5v-1H3v-2H2V9H1V6h1V4h2V2h2z','#fffbd5','M12 1h1v2h2v1h-2v2h-1V4h-2V3h2zM4 5h1v4H4z'],
  rain:['#a1cfee','M2 5h2V3h2V2h4v1h2v2h2v1h2v3H1V8H0V6h2z','#65bafb','M3 10h2v2H4v2H2v-2h1zM8 11h2v2H9v2H7v-2h1zM13 10h2v2h-1v2h-2v-2h1z'],
  snow:['#adf3ff','M7 0h2v16H7zM0 7h16v2H0zM2 2h2v2H2zM4 4h2v2H4zM6 6h4v4H6zM10 4h2v2h-2zM12 2h2v2h-2zM2 12h2v2H2zM4 10h2v2H4zM10 10h2v2h-2zM12 12h2v2h-2z'],
  help:['#ffe297','M4 1h8v1h2v6h-2v1h-2v2H7V8h2V7h2V4H5v2H2V3h2zM7 13h3v3H7z'],
  eye:['#ffe6a0','M5 3h6v1h2v1h1v1h2v4h-2v1h-1v1h-2v1H5v-1H3v-1H2v-1H0V6h2V5h1V4h2z','#562a2a','M6 5h4v1h1v4h-1v1H6v-1H5V6h1z'],
  close:['#fff3c7','M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z']
}
function svg(name){
  const [fill,d,accent,p]=paths[name]
  return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="'+fill+'" d="'+d+'"/>'+(p?'<path fill="'+accent+'" d="'+p+'"/>':'')+'</svg>'
}
$('#show').innerHTML=$('#hide').innerHTML=svg('eye')
$('dialog header button').innerHTML=svg('close')
let timer,tool='auto',seed='wheat',editing,current,loading=false
function say(message){
  if($('#hud').hidden)return
  clearTimeout(timer)
  notice.hidden=false;notice.textContent=message
  timer=setTimeout(()=>notice.hidden=true,1850)
}
function desc(hit){
  if(hit.destination)return hit.destination
  if(hit.kind==='stairs')return address(homes[s.house][hit.to])
  if(hit.kind==='exit'&&downstairs(s)>=0)return 'Down to '+address(homes[s.house][downstairs(s)])
  if(hit.kind!=='plot')return labels[hit.kind]
  const b=s.beds[hit.plot]
  if(!b.phase)return 'Plant '+title(seed)
  return title(b.kind)+' · '+(b.phase===3?'Harvest':b.wet?'Growing':'Water')
}
let roomTimer
function updateURL(){
  const query=new URLSearchParams({farm:s.region+2000,house:s.house+1000,character:s.character})
  if(s.indoor)query.set('room',s.room+1)
  try{history.replaceState(null,'',location.pathname+'?'+query)}catch{}
}
const game=createEstate(canvas,{
  onLoading(active){
    clearTimeout(roomTimer)
    if(active)roomTimer=setTimeout(()=>say('Opening room...'),240)
    else if(notice.textContent==='Opening room...')notice.hidden=true
  },
  onRoomError(){say('Room unavailable. Try again.')},
  onAction:act,
  onTick(dt){for(const beds of regions)grow(beds,dt)},
  onIndoor(inside){
    hud();updateURL()
    if(!s.reduced)canvas.animate([{opacity:.32},{opacity:1}],{duration:350})
    notice.hidden=true
  },
  onIdle:()=>say('Move closer to a crop or the door.'),
  onHover(hit,e){
    tip.hidden=!hit||!e||s.hideControls===true
    if(!tip.hidden){
      tip.textContent=desc(hit)
      tip.style.left=Math.max(5,Math.min(e.clientX+13,innerWidth-tip.offsetWidth-7))+'px'
      tip.style.top=Math.max(7,e.clientY-tip.offsetHeight-12)+'px'
    }
  },
  onStick(d){
    const stick=$('#stick')
    stick.hidden=!d
    if(!d)return
    stick.style.left=(d.x-39)+'px';stick.style.top=(d.y-39)+'px'
    const t=28/Math.max(Math.hypot(d.dx,d.dy),28)
    stick.firstElementChild.style.transform='translate('+d.dx*t+'px,'+d.dy*t+'px)'
  }
})
const s=game.state
function act(hit){
  const {kind,at}=hit
  if(kind==='plot'){
    const b=s.beds[hit.plot],result=farmWork(b,tool,seed)
    if(result.note)return say(result.note)
    if(result.kind)bag.set(result.kind,(bag.get(result.kind)||0)+1)
    s.fx.push({...at,time:s.time,kind:result.kind,wet:result.op==='water'})
    return say(result.kind?'+1 '+title(result.kind):title(b.kind)+(result.op==='seed'?' planted':' watered'))
  }
  if(kind==='well'){
    const growing=s.beds.filter(b=>b.phase>0&&b.phase<3&&!b.wet)
    for(const b of growing)farmWork(b,'water',seed)
    if(growing.length)s.fx.push({...at,time:s.time,wet:true})
    say(growing.length?'Seedlings watered':'No seedlings need water.')
  }
  if(kind==='mailbox')open('help')
  if(kind==='cart')open('bag')
  if(kind==='sign')open('map')
  if(kind==='lantern')night()
  if(kind==='scarecrow')say(s.beds.filter(b=>b.phase===3).length+' of 9 plots ready to harvest')
  if(kind==='snowman'||kind==='stump'){
    s.fx.push({...at,time:s.time,wet:kind==='snowman'})
    say(kind==='snowman'?'A frosty welcome!':'Chirp, chirp!')
  }
}
function control(op,label,content,extra=''){
  return '<button class="tip" data-act="'+op+'" aria-label="'+label+'" '+extra+'>'+content+'</button>'
}
function hud(){
  $('#region').textContent=s.indoor?houses[s.house]:names[s.region]
  $('#house').textContent=s.indoor?address(roomFor(s)):houses[s.house]
  $('#tools').classList.toggle('indoors',s.indoor)
  const climate=weather.indexOf(s.weather)
  $('#sky').innerHTML=(s.indoor?'':control('sky','Weather · '+weatherName[climate],svg(['sun','rain','snow'][climate]))+control('night',s.night?'Switch to day':'Switch to night',svg(s.night?'sun':'moon')))+control('help','Field guide',svg('help'))
  const tools=[['map','icons/map'],['auto','crops/sprout'],['seed','tools/seed-bag'],['water','tools/watering-can'],['harvest','tools/sickle'],['bag','icons/backpack']]
  const inside=(s.house?'<button class="out" data-act="rooms" title="Choose room (R)">'+image('icons/map')+'Rooms</button>':'')+'<button class="out" data-act="leave" title="Return to farm (Esc)">'+image('icons/cottage')+'Leave house</button>'
  $('#tools').innerHTML=s.indoor?inside:tools.map(([key,img],i)=>{
    const n=modes.indexOf(key),hint=n>=0?String(n+1):key==='map'?'M':'B'
    return control(key,key==='seed'?'Seeds · '+title(seed):labels[key],image(img)+'<small>'+hint+'</small>',n>=0?'aria-pressed="'+(key===tool)+'"':'')
  }).join('')
}
async function load(region,house,character){
  if(loading)return
  loading=true
  const next=region!==s.region||!s.art
  const prior=s.weather
  $('#loading').hidden=false
  try{
    const ok=await game.load(region,house,character,regions[region])
    if(!ok)return
    if(next){seed=seedLists[region][0];tool='auto'}
    else s.weather=prior
    s.hideControls=false
    current={region,house,character}
    updateURL()
    hud()
    $('#loading').hidden=true;$('#hud').hidden=false;$('#show').hidden=true
    canvas.focus({preventScroll:true})
  }catch(e){
    console.error(e)
    $('#loading').style.pointerEvents='auto'
    $('#loading span').innerHTML='The farm could not load. <button class="link gold" data-act="retry">Retry</button>'
  }finally{loading=false}
}
function night(){
  s.night=!s.night;hud();say(s.night?'Nightfall':'Daylight')
}
function close(){
  editing=null
  if(panel.open)panel.close()
  game.pause(false);canvas.focus({preventScroll:true})
}
panel.addEventListener('cancel',e=>{e.preventDefault();close()})
panel.addEventListener('click',e=>{
  if(e.target!==panel)return
  const b=panel.getBoundingClientRect()
  if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)close()
})
const link=(key,name,primary=false)=>'<button class="link'+(primary?' gold':'')+'" data-act="'+key+'">'+name+'</button>'
const picture=portraitURL
const assets=[1000,1001,1002,2000,2001,2002]
function gallery(list,group,base,selected){
  return '<div class="farms '+(base===1000?'homes':'')+'">'+list.map((name,i)=>'<button data-group="'+group+'" data-act="select" data-i="'+i+'" aria-pressed="'+(i===selected)+'"><img src="'+picture(base+i)+'" alt=""><small>'+name+'</small></button>').join('')+'</div>'
}
function products(keys,select){
  return '<div class="cells">'+keys.map(k=>{
    const id=select?'button':'div'
    return '<'+id+(select?' data-act="plant" data-seed="'+k+'" aria-pressed="'+(seed===k)+'"':'')+'><canvas data-kind="'+k+'" width="16" height="16"></canvas><small>'+title(k)+(select?'':' × '+bag.get(k))+'</small></'+id+'>'
  }).join('')+'</div>'
}
function open(which,id){
  game.pause(true);notice.hidden=true
  let html='',heading=''
  if(which==='rooms'){
    heading=houses[s.house]
    const rooms=homes[s.house]
    const floors=[...new Set(rooms.map(r=>r.floor))]
    html='<div class="floorplan">'+floors.map(f=>'<h2>'+f+'F</h2><div class="farms">'+rooms.map((r,i)=>r.floor!==f?'':'<button data-act="room" data-room="'+i+'" aria-pressed="'+(s.room===i)+'"><canvas data-room-index="'+i+'" width="384" height="216"></canvas><small>'+r.name+'</small></button>').join('')+'</div>').join('')+'</div>'
  }else if(which==='map'){
    editing??={...current}
    heading='Your homestead'
    html='<h2>Farm</h2>'+gallery(names,'region',2000,editing.region)+'<h2>Home</h2>'+gallery(houses,'house',1000,editing.house)
    html+='<h2 id="actor">Character · '+actors[editing.character]+'</h2><div class="chars">'+actors.map((name,i)=>'<button data-act="select" data-group="character" data-i="'+i+'" title="'+name+'" aria-label="'+name+'" aria-pressed="'+(editing.character===i)+'"><img src="./art/characters/'+name.toLowerCase()+'/front.png" alt=""></button>').join('')+'</div>'
    html+='<div class="links">'+link('art','NFT artwork')+link('apply','Visit farm',true)+'</div>'
  }else if(which==='art'){
    const index=assets.indexOf(id),n=index<0?editing?.house||0:index
    heading=(n<3?houses[n]:names[n-3])+' · #'+assets[n]
    html='<img class="art" src="'+picture(assets[n])+'" alt="Token artwork preview"><p>QA-002 artwork preview · '+(n+1)+' / 6</p><div class="links">'+link('map','Homestead')+link('art'+assets[(n+5)%6],'Previous')+link('art'+assets[(n+1)%6],'Next',true)+'</div>'
  }else if(which==='seed'){
    heading='Choose seeds';html=products(seedLists[s.region],true)
  }else if(which==='bag'){
    heading='Backpack'
    html=bag.size?products([...bag.keys()],false):'<p>Your backpack is empty. Tap a ripe crop to harvest it.</p>'
    html+='<p>Produce stays here until you reload the preview.</p><div class="links">'+link('close','Back to farm',true)+'</div>'
  }else{
    heading='Field guide'
    html='<dl><dt>Walk</dt><dd>Tap, drag, WASD or arrows</dd><dt>Run</dt><dd>Hold Shift while walking</dd><dt>Tend a plot</dt><dd>Tap a crop or press E nearby</dd><dt>Enter or leave</dt><dd>Walk to the door or tap the steps</dd><dt>Rooms</dt><dd>Walk to a gold marker, or use R or 1–5</dd><dt>Face a direction</dt><dd>Move the mouse</dd><dt>Tools</dt><dd>1–4 · Tend, seed, water, harvest</dd><dt>Map / Backpack</dt><dd>M / B</dd><dt>Hide controls</dt><dd>H</dd></dl><p>Tend picks the right tool for each plot. Choose a seed in the seed bag, then tap bare soil. Water seedlings to speed up growth.</p><p>QA-002 · Local preview. Weather is cosmetic. No wallet or transactions. Crops and produce reset on reload.</p><div class="links"><a class="link" href="./draw.html">Genesis packs</a>'+link('art','NFT artwork')+link('close','Resume',true)+'</div>'
  }
  $('#title').textContent=heading;section.innerHTML=html
  for(const c of section.querySelectorAll('[data-room-index]')){
    const r=homes[s.house][+c.dataset.roomIndex]
    imageFor('estate/'+r.sheet+'.webp').then(pic=>{
      if(c.isConnected)c.getContext('2d').drawImage(roomSurface(pic,r,roomCell(r)),0,0,c.width,c.height)
    }).catch(()=>{c.hidden=true})
  }
  for(const c of section.querySelectorAll('canvas[data-kind]'))drawProduce(c.getContext('2d'),8,8,c.dataset.kind)
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
function run(op,b){
  if(op==='retry'){location.reload();return}
  if(loading)return
  if(op==='close'){editing=null;return close()}
  if(op==='rooms')return open('rooms')
  if(op==='room'){close();return game.enterHouse(+b.dataset.room)}
  if(op==='select'){
    const {group,i}=b.dataset
    editing[group]=Number(i)
    for(const el of section.querySelectorAll('[data-group="'+group+'"]'))el.setAttribute('aria-pressed',String(el===b))
    $('#actor').textContent='Character · '+actors[editing.character]
    return
  }
  if(op==='apply'){
    const {region,house,character}=editing
    editing=null;close()
    return load(region,house,character)
  }
  if(op==='plant'){
    seed=b.dataset.seed;close();tool='seed';hud();say('Plant '+title(seed))
  }else if(op==='leave')game.exitHouse()
  else if(op.startsWith('art'))open('art',Number(op.slice(3)))
  else if(op==='seed'||op==='map'||op==='help'||op==='bag')open(op)
  else if(modes.includes(op)){
    tool=op;hud();say(op==='auto'?'Tend · Auto tool':labels[op])
  }else if(op==='night')night()
  else if(op==='sky'){
    const n=(weather.indexOf(s.weather)+1)%3
    s.weather=weather[n];hud();say(weatherName[n])
  }else if(op==='hide'){
    const hide=!$('#hud').hidden
    s.hideControls=hide;tip.hidden=true
    $('#hud').hidden=hide;$('#show').hidden=!hide;notice.hidden=true
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(b)run(b.dataset.act,b)
})
window.addEventListener('keydown',e=>{
  if(panel.open||e.repeat||e.metaKey||e.altKey||e.ctrlKey||loading)return
  if(s.indoor&&e.code==='KeyR'&&s.house>0){e.preventDefault();return open('rooms')}
  if(s.indoor&&/^Digit[1-5]$/.test(e.code)){
    const i=+e.code.slice(-1)-1
    if(homes[s.house][i])game.enterHouse(i)
    return
  }
  const op={KeyH:'hide',KeyM:'map',KeyB:'bag',Slash:'help',Digit1:'auto',Digit2:'seed',Digit3:'water',Digit4:'harvest'}[e.code]
  if(op&&(!s.indoor||!modes.includes(op))){e.preventDefault();run(op)}
})
const args=new URLSearchParams(location.search)
function index(key,min,count){
  const n=Number(args.get(key))-min
  return Number.isInteger(n)&&n>=0&&n<count?n:0
}
load(index('farm',2000,3),index('house',1000,3),index('character',0,13)).then(async()=>{
  if(!s.art)return
  const room=Number(args.get('room'))-1
  if(Number.isInteger(room)&&homes[s.house][room])await game.enterHouse(room)
  else if(args.get('view')==='shore'&&s.region===1)game.previewAt({x:600,y:250})
  if(args.get('hud')==='0')run('hide')
  if(['1001','1002'].includes(args.get('art')))open('art',+args.get('art'))
})
