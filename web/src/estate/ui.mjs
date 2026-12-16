import {catalog,products as produceKeys,tools,animals,normalizePlayer,blockAt,produce,spend} from '../goods.mjs'
import {drawAnimal} from './ranch-animals.mjs'
import {ranches} from './ranch.mjs'
import {portraitURL} from './portraits.mjs'
import {homes,roomFor,address,downstairs} from './rooms.mjs'
import {imageFor} from './scene.mjs'
import {createEstate} from './controller.mjs'
import {names,houses,actors,kinds} from './geometry.mjs'
import {newBeds,seedLists,grow,farmWork} from './demo-state.mjs'
import {drawProduce} from './field.mjs'

const $=s=>document.querySelector(s)
const canvas=$('#farm'),panel=$('dialog'),section=$('section'),notice=$('#notice'),tip=$('#tip')
// Keep this preview in the current tab. Read the latest market state before
// applying each delta, including after a visit restored from browser history.
const playerKey='bs.plaza1',bedsKey='bs.beds1'
const memory=new Map()
let temporary=false
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const count=n=>Number.isSafeInteger(n)&&n>0?n:0
function read(key){
  if(!temporary){
    let raw
    try{raw=sessionStorage.getItem(key)}catch{temporary=true}
    if(!temporary){
      try{return JSON.parse(raw)}catch{return null}
    }
  }
  return memory.get(key)
}
function write(key,data){
  memory.set(key,data)
  if(!temporary)try{sessionStorage.setItem(key,JSON.stringify(data))}catch{temporary=true}
}
function player(){
  const data=read(playerKey)
  const p=record(data)?data:{}
  if(!record(p.bag))p.bag={}
  memory.set(playerKey,p)
  return p
}
function restoreBeds(){
  const saved=read(bedsKey)
  return names.map((_,i)=>{
    const beds=saved?.[i]
    if(!Array.isArray(beds)||beds.length!==9)return newBeds(i)
    return beds.map((b,j)=>{
      if(!record(b)||!Number.isInteger(b.phase)||b.phase<0||b.phase>3||
        !Number.isFinite(b.age)||b.age<0||typeof b.wet!=='boolean'||
        (b.phase?!seedLists[i].includes(b.kind):b.kind!==null))return newBeds(i)[j]
      return {kind:b.kind,phase:b.phase,age:b.age,wet:b.wet}
    })
  })
}
const regions=restoreBeds()
function saveBeds(){write(bedsKey,regions)}
function syncPlayer(){
  const p=player()
  Object.assign(p,{region:s.region,house:s.house,hero:s.character,night:s.night})
  write(playerKey,p)
}
function market(){
  syncPlayer()
  saveBeds()
  location.assign('./market.html')
}
function updateBag(result){
  const p=player()
  const k=result.kind||'seed-'+seed
  const n=count(p.bag[k])
  normalizePlayer(p)
  if(result.kind)produce(p,k,1,blockAt(p))
  else if(result.op==='seed'&&n)spend(p,k,1)
  else return
  write(playerKey,p)
}
const modes=['auto','seed','water','harvest']
const weather=['fair','rain','snow']
const weatherName=['Clear','Rain','Snow']
const labels={auto:'Tend',seed:'Plant',water:'Water',harvest:'Harvest',map:'Change homestead',bag:'Backpack',exit:'Leave house',door:'Enter house',mailbox:'Read mail',cart:'Visit the market (G)',sign:'Change homestead',well:'Water all seedlings',lantern:'Switch light',scarecrow:'Check crops',snowman:'Snowman',stump:'Songbird'}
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
  if(s.ranch)query.set('view','ranch')
  try{history.replaceState(null,'',location.pathname+'?'+query)}catch{}
}
function changeScene(){
  hud();updateURL()
  if(!s.reduced)canvas.animate([{opacity:.32},{opacity:1}],{duration:350})
  notice.hidden=true
}
const game=createEstate(canvas,{
  onLoading(active,destination='room'){
    clearTimeout(roomTimer)
    if(active)roomTimer=setTimeout(()=>say('Opening '+destination+'...'),240)
    else if(notice.textContent.startsWith('Opening '))notice.hidden=true
  },
  onRoomError(){say('Room unavailable. Try again.')},
  onAction:act,
  onTick(dt){for(const beds of regions)grow(beds,dt)},
  onIndoor:changeScene,
  onRanch:changeScene,
  onRanchError:()=>say('The ranch could not load. Walk back to try again.'),
  onIdle:()=>say(s.ranch?'Walk closer to a gate or tap an animal.':'Move closer to a crop or the door.'),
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
const initial=player()
s.night=initial.night===true
window.addEventListener('pagehide',saveBeds)
window.addEventListener('pageshow',e=>{
  if(!e.persisted)return
  // The controller retains a reference to its region's array.
  restoreBeds().forEach((beds,i)=>regions[i].splice(0,regions[i].length,...beds))
  if(panel.open)close()
  s.night=player().night===true
  if(s.art)hud()
})
function act(hit){
  const {kind,at}=hit
  if(kind==='pen'){
    const pen=ranches[s.region].pens[hit.pen]
    return say(pen.label+' · '+pen.product)
  }
  if(kind==='plot'){
    const b=s.beds[hit.plot],result=farmWork(b,tool,seed)
    if(result.note)return say(result.note)
    updateBag(result)
    saveBeds()
    s.fx.push({...at,time:s.time,kind:result.kind,wet:result.op==='water'})
    return say(result.kind?'+1 '+title(result.kind):title(b.kind)+(result.op==='seed'?' planted':' watered'))
  }
  if(kind==='well'){
    const growing=s.beds.filter(b=>b.phase>0&&b.phase<3&&!b.wet)
    for(const b of growing)farmWork(b,'water',seed)
    if(growing.length){
      saveBeds()
      s.fx.push({...at,time:s.time,wet:true})
    }
    say(growing.length?'Seedlings watered':'No seedlings need water.')
  }
  if(kind==='mailbox')open('help')
  if(kind==='cart')return market()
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
  const ranch=s.ranch?ranches[s.region]:null
  $('#region').textContent=ranch?ranch.name:s.indoor?houses[s.house]:names[s.region]
  $('#house').textContent=ranch?names[s.region]:s.indoor?address(roomFor(s)):houses[s.house]
  $('#tools').classList.toggle('indoors',s.indoor||s.ranch)
  $('#tools').setAttribute('aria-label',ranch?'Ranch controls':s.indoor?'Room controls':'Farm tools')
  canvas.setAttribute('aria-label',ranch?ranch.name+'. Tap a pen to visit. Walk south or press Escape to return.':
    s.indoor?address(roomFor(s))+'. Walk to a door or press Escape to leave.':
    'Farm. Tap to walk, use WASD or the arrow keys. Walk through the gate by the water in the upper right to visit the ranch.')
  const climate=weather.indexOf(s.weather)
  $('#sky').innerHTML=(s.indoor?'':control('sky','Weather · '+weatherName[climate],svg(['sun','rain','snow'][climate]))+control('night',s.night?'Switch to day':'Switch to night',svg(s.night?'sun':'moon')))+control('help','Field guide',svg('help'))
  if(ranch){
    $('#tools').innerHTML='<button class="out" data-act="pens" title="Visit a pen (1–3)">'+image('icons/map')+'Pens</button><button class="out" data-act="return" title="Back to farm (Esc)">'+image('icons/cottage')+'Back to farm</button>'
    return
  }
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
    syncPlayer()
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
  s.night=!s.night;syncPlayer();hud();say(s.night?'Nightfall':'Daylight')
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
function products(keys,bag,seeds=false,select=false){
  return '<div class="cells">'+keys.map(k=>{
    const id=select?'button':'div'
    const n=count(bag[seeds?'seed-'+k:k])
    return '<'+id+(select?' data-act="plant" data-seed="'+k+'" aria-pressed="'+(seed===k)+'"':'')+'><canvas data-kind="'+k+'" width="16" height="16"></canvas><small>'+title(k)+(n?' × '+n:'')+'</small></'+id+'>'
  }).join('')+'</div>'
}
const seedNote='<p>Planting uses purchased seeds first. Once they run out, you can keep planting for free in this preview.</p>'
function backpack(){
  const bag=player().bag
  const crops=kinds.filter(k=>count(bag[k]))
  const seeds=kinds.filter(k=>count(bag['seed-'+k]))
  const goods=[...produceKeys,...tools,...animals].filter(k=>count(bag[k]))
  let html=''
  if(crops.length)html+='<h2>Harvest</h2>'+products(crops,bag)
  if(seeds.length)html+='<h2>Seeds</h2>'+products(seeds,bag,true)
  if(goods.length)html+='<h2>Supplies</h2><div class="cells">'+goods.map(k=>{
    const art=tools.includes(k)?image('tools/'+k):'<img alt="" src="./art/nft/items/'+catalog[k].id+'.png">'
    return '<div>'+art+'<small>'+catalog[k].en+' × '+count(bag[k])+'</small></div>'
  }).join('')+'</div>'
  if(!html)html='<p>Tap a ripe crop to start filling your backpack.</p>'
  return html+(temporary?'<p>Storage is unavailable. Items stay on this page only.</p>':
    '<p>Your farm and the market share this backpack in the current tab.</p>')+seedNote
}
function open(which,id){
  game.pause(true);notice.hidden=true
  let html='',heading=''
  if(which==='pens'){
    const ranch=ranches[s.region]
    heading=ranch.name
    html='<div class="farms">'+ranch.pens.map((p,i)=>'<button data-act="visit" data-i="'+i+'"><canvas data-animal="'+i+'" width="168" height="98"></canvas><small>'+(i+1)+' · '+p.label+'</small></button>').join('')+'</div><p>Choose an animal to walk to its gate. Return along the southern path.</p>'
  }else if(which==='rooms'){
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
    heading='Choose seeds';html=products(seedLists[s.region],player().bag,true,true)+seedNote
  }else if(which==='bag'){
    heading='Backpack'
    html=backpack()+'<div class="links">'+link('market','Market')+link('close',s.ranch?'Back to ranch':s.indoor?'Back to room':'Back to farm',true)+'</div>'
  }else{
    heading='Field guide'
    html='<dl><dt>Walk</dt><dd>Tap, drag, WASD or arrows</dd><dt>Run</dt><dd>Hold Shift while walking</dd><dt>Tend a plot</dt><dd>Tap a crop or press E nearby</dd><dt>Enter or leave</dt><dd>Walk to the door or tap the steps</dd><dt>Ranch</dt><dd>Walk through the gate by the water in the upper right, or tap the woodland path. Tap a pen or press 1–3 to visit. Walk south or press Esc to return.</dd><dt>Rooms</dt><dd>Walk to a gold marker, or use R or 1–5</dd><dt>Face a direction</dt><dd>Move the mouse</dd><dt>Tools</dt><dd>1–4 · Tend, seed, water, harvest</dd><dt>Map / Backpack</dt><dd>M / B</dd><dt>Market</dt><dd>Tap the striped cart or press G</dd><dt>Hide controls</dt><dd>H</dd></dl><p>Tend picks the right tool for each plot. Choose a seed in the seed bag, then tap bare soil. Water seedlings to speed up growth.</p><p>QA-002 · Local preview. Weather is cosmetic. No wallet or transactions. Harvests and market purchases share one backpack in this tab.</p>'+seedNote+'<div class="links"><a class="link" href="./draw.html">Genesis packs</a>'+link('art','NFT artwork')+link('close','Resume',true)+'</div>'
  }
  $('#title').textContent=heading;section.innerHTML=html
  for(const c of section.querySelectorAll('[data-animal]')){
    const pen=ranches[s.region].pens[+c.dataset.animal]
    const ctx=c.getContext('2d')
    ctx.imageSmoothingEnabled=false
    ctx.scale(2,2)
    drawAnimal(ctx,pen.species,42,41,0,{left:true})
  }
  for(const c of section.querySelectorAll('[data-room-index]')){
    const r=homes[s.house][+c.dataset.roomIndex]
    imageFor('estate/'+r.sheet+'.webp').then(pic=>{
      if(c.isConnected)c.getContext('2d').drawImage(pic,0,0,c.width,c.height)
    }).catch(()=>{c.hidden=true})
  }
  for(const c of section.querySelectorAll('canvas[data-kind]'))drawProduce(c.getContext('2d'),8,8,c.dataset.kind)
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
function run(op,b){
  if(op==='retry'){location.reload();return}
  if(loading)return
  if(op==='market')return market()
  if(op==='close'){editing=null;return close()}
  if(op==='return')return game.exitRanch()
  if(op==='pens')return open('pens')
  if(op==='visit'){close();return game.approachPen(+b.dataset.i)}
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
  if(s.ranch&&/^Digit[1-3]$/.test(e.code)){
    e.preventDefault();game.approachPen(+e.code.slice(-1)-1);return
  }
  if(s.indoor&&e.code==='KeyR'&&s.house>0){e.preventDefault();return open('rooms')}
  if(s.indoor&&/^Digit[1-5]$/.test(e.code)){
    const i=+e.code.slice(-1)-1
    if(homes[s.house][i])game.enterHouse(i)
    return
  }
  const op={KeyH:'hide',KeyM:'map',KeyB:'bag',KeyG:'market',Slash:'help',Digit1:'auto',Digit2:'seed',Digit3:'water',Digit4:'harvest'}[e.code]
  if(op&&(!(s.indoor||s.ranch)||!modes.includes(op))){e.preventDefault();run(op)}
})
const args=new URLSearchParams(location.search)
function index(key,min,count,saved){
  if(!args.has(key)&&Number.isInteger(saved)&&saved>=0&&saved<count)return saved
  const n=Number(args.get(key))-min
  return Number.isInteger(n)&&n>=0&&n<count?n:0
}
load(index('farm',2000,3,initial.region),index('house',1000,3,initial.house),index('character',0,13,initial.hero)).then(async()=>{
  if(!s.art)return
  const room=Number(args.get('room'))-1
  if(Number.isInteger(room)&&homes[s.house][room])await game.enterHouse(room)
  else if(args.get('view')==='ranch')await game.enterRanch()
  else if(args.get('view')==='shore'&&s.region===1)game.previewAt({x:600,y:250})
  if(args.get('hud')==='0')run('hide')
  if(['1001','1002'].includes(args.get('art')))open('art',+args.get('art'))
})
