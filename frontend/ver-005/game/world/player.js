// Runtime adapter inside the sandbox. The parent owns equipment, economy,
// persistent state and all transaction confirmations.
const $=selector=>document.querySelector(selector)
const canvas=$('#world'), channel='blockshire:world:3'
const send=detail=>parent.postMessage({channel,...detail},location.origin)
// Only a native arrival can carry the current trip into another scene or
// complete it. The parent decides which tab to show and owns all actions.
let trip,walkLeg,stopLeg
function endTrip(){
  const request=trip?.request
  trip=null
  if(request){
    stopLeg?.()
    clearTimeout(noticeTimer)
    $('#notice').hidden=true
  }
  return request
}
function cancelTrip(blocked=false){
  const request=endTrip()
  if(!request)return
  send({type:'walk-ended',request})
  if(blocked)notice('No clear path to this resident.')
}
function action(action,detail){
  if(action==='npc'&&trip){
    if(trip.npcId!==detail.npcId)return cancelTrip(true)
    return send({type:'action',action,detail,request:endTrip()})
  }
  send({type:'action',action,detail})
}
function startTrip({npcId,request}){
  if(!Number.isSafeInteger(request)||request<1||![1,2,3].includes(npcId))return
  cancelTrip()
  trip={npcId,request}
  if(!walkLeg||live.visiting||BS.arranging||BS.scene.interior?.sleeping)return cancelTrip(true)
  notice('Walking to '+['','Tavern Maid','Workshop','Produce Stall'][npcId]+' · Move to cancel')
  if(!walkLeg(npcId,()=>cancelTrip(true)))cancelTrip(true)
}
addEventListener('pointerdown',()=>cancelTrip(),true)
addEventListener('blur',()=>cancelTrip())
addEventListener('keydown',e=>{
  if(!trip||!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyT','KeyB','KeyE','KeyG','Escape'].includes(e.code))return
  cancelTrip()
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation()}
},true)
const report=error=>{console.error('World renderer',error);send({type:'error'})}
const noop=()=>{}
const clamp=(n,min,max)=>Math.min(max,Math.max(n,min))
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let BS,live,refresh,noticeTimer
const sunClock=createSunClock()
const sunlight=()=>sunAt(sunClock.at(performance.now()),live.weather)
function notice(message){
  const el=$('#notice')
  clearTimeout(noticeTimer)
  el.textContent=message
  el.hidden=false
  noticeTimer=setTimeout(()=>{el.hidden=true},2700)
}
const root=new URL('../../../editor/art/',location.href)
function allowed(path){
  if(typeof path!=='string')return ''
  if(/^data:image\/(?:png|webp|jpeg|gif);base64,[a-zA-Z0-9+/=]+$/.test(path))return path
  try{
    const img=new URL(path,root)
    if(img.origin===root.origin&&img.protocol===root.protocol&&!img.username&&!img.password)return img.href
  }catch{}
  return ''
}
function buildScene({scene,gear,cast,art,arrival,fromRoom,flags,seen,state,plazaDraft}){
  live=state
  const settings={...scene.settings}
  const viewing=!!state.visiting
  if(viewing)document.body.classList.add('visiting')
  if(scene.kind==='market')for(const n of scene.layers||[]){
    if(n.fixed)continue
    const [x,y]=plazaPosition(n.x,n.y)
    n.x=x;n.y=y
  }
  const layers=(scene.layers||[]).filter(n=>scene.kind!=='market'||n.type!=='npc'),links=(scene.links||[]).filter(l=>!viewing||l.trigger==='native'&&!l.write)
  const visited=new Set([...seen,scene.id])
  const byId=new Map(layers.map(n=>[n.id,n]))
  const image=path=>allowed(Object.hasOwn(art??{},path)?art[path]:path)
  async function raster(path){
    // Pixel projection benefits from CORS-clean sheets. Some static mirrors
    // omit CORS, in which case use the complete original board for display.
    let url=image(path)
    if(path==='plaza/plaza.png'&&url.startsWith(root.href))url+=(url.includes('?')?'&':'?')+'tiles=1844a77'
    const load=async(src,cors)=>{
      const img=new Image()
      if(cors)img.crossOrigin='anonymous'
      img.src=src
      await img.decode()
      return img
    }
    // Interior images are display-only. These paths are outside editor/art
    // and a sandboxed frame has an opaque origin on static file servers.
    // Keep the same-origin URL allowlist; never request pixel read access.
    const play=new URL('../',location.href).href
    if(url.startsWith(play+'interiors/')||url.startsWith(play+'furniture-items/'))return load(url,false)
    try{return await load(url,true)}
    catch(error){
      if(!url.startsWith(root.href))throw error
      try{return await load(url,false)}
      catch(second){
        if(!url.endsWith('-bark.png'))throw second
        const original=allowed(path)
        return load(original,true).catch(()=>load(original,false))
      }
    }
  }
  const memory=new Map()
  const conditions=key=>{
    if(!key||key==='always')return true
    const [type,arg]=String(key).split(':')
    if(type==='hero')return gear.hero===Number(arg)
    if(type==='day'||type==='night')return !!live.night===(type==='night')
    if(type==='seen')return visited.has(arg)
    return type==='not'?!flags[arg]:!!flags[arg]
  }
  function visible(key){
    const item=byId.get(key)||settings.props?.[key]||settings.ui?.[key]||{}
    return key!=='npc-home'&&!item.hidden&&!item.deleted&&conditions(item.when)
  }
  let ready=false
  // Genesis sprites share the same sole anchor. Ignore the extra transparent
  // rows in older sheets, and leave room to tap the ground next to the feet.
  function heroAt(x,y,ax,ay,pitch=1){
    if(!ready||BS.arranging||!visible('hero')||!(pitch>0))return false
    const rise=(ay-y)/pitch
    return rise>=-2&&rise<=40&&Math.abs(x-ax)<=(rise<16?10:14)*pitch
  }
  function inspectSelf(){
    if(!ready||BS.arranging)return
    hint(null)
    send({type:'plaza',cmd:'inspect',id:'self'})
  }
  // Transparent links (bed, wardrobe, gates) sit above the walk canvas.
  // Only a pointer over the visible actor supersedes one of these links.
  function overHero(e){
    if(!e?.detail||!view?.actor||scene.kind==='market')return false
    const {left,top,width,height}=canvas.getBoundingClientRect()
    const x=view.x+(e.clientX-left)*view.w/width,y=view.y+(e.clientY-top)*view.h/height
    const scale=clamp(settings.heroScale??1,.05,20)
    return heroAt(x,y,view.actor.x,view.actor.y,(view.baseScale??1)*scale)
  }
  const shown=new Set()
  const drawLayers=makeLayers({cast,image,layers,scene,visible,links,conditions,fire,inspectSelf,overHero})
  function roomLayers(patch){
    if(!scene.interior||viewing)return
    layers.splice(0,layers.length,...patch.layers)
    links.splice(0,links.length,...patch.links)
    byId.clear()
    for(const n of layers)byId.set(n.id,n)
    hint(null)
    drawLayers.rebuild()
  }
  let outfitRequest=0
  async function dress({hero,actor,sheet}){
    if(hero!==gear.hero||actor?.sheet!==cast[hero]?.sheet||!BS.sprites)return
    const request=++outfitRequest
    try{
      // Keep rendering the previous frame until both pixels and motion data
      // can switch together. A slower, older decode must never win.
      const sprite=await raster(sheet)
      if(request!==outfitRequest)return
      if(sprite.naturalWidth!==actor.width||sprite.naturalHeight!==actor.height)
        throw Error('Unexpected wardrobe sheet dimensions')
      cast[hero]=actor
      art[actor.sheet]=sheet
      BS.sprites[hero]=sprite
      if(layers.some(n=>n.type==='npc'&&n.actor===hero))drawLayers.rebuild()
    }catch(error){
      if(request!==outfitRequest)return
      console.warn('Could not display the new look.',error)
      notice('Could not load this look. Re-enter the scene to retry.')
    }
  }
  function fire(link){
    if(!ready||BS.arranging||!link||link.disabled)return
    if(!conditions(link.when)){
      if(link.blocked)notice(link.blocked)
      return
    }
    if(link.write){
      flags[link.write]=link.value==='toggle'?!flags[link.write]:link.value!=='false'
      drawLayers.rebuild()
    }
    if(link.message)notice(link.message)
    if(link.trigger==='native'&&trip)send({type:'link',id:link.id,request:endTrip()})
    else send({type:'link',id:link.id})
  }
  function go(key){
    const available=links.filter(l=>l.trigger==='native'&&l.key===key&&!l.disabled)
    const link=available.find(l=>conditions(l.when))
    if(trip&&!link)return cancelTrip(true)
    fire(link||available[0])
  }
  let view
  function world(v){
    view=v
    if(!ready||BS.arranging||!layers.length)return
    drawLayers.move(v)
    for(const l of links){
      if(l.trigger!=='enter'||l.disabled)continue
      const n=byId.get(l.source),p=v.actor
      if(!n||!p)continue
      const entered=visible(n.id)&&Math.abs(p.x-n.x)<=n.w/2&&p.y<=n.y&&p.y>=n.y-n.h
      if(entered&&!shown.has(l.id)){shown.add(l.id);queueMicrotask(()=>fire(l))}
      if(!entered)shown.delete(l.id)
    }
  }
  function environment(){
    document.body?.classList?.toggle?.('has-hotbar',!!live.hand)
    settings.night=live.night
    settings.weather=live.weather==='thunder'?'rain':['fair','rain','snow'].includes(live.weather)?live.weather:scene.settings.weather
    drawLayers.rebuild()
  }
  function done(){
    ready=true
    $('#cover').hidden=true
    canvas.focus({preventScroll:true})
    send({type:'ready'})
    BS.readyForPose=true
    if(view)world(view)
    for(const l of links)if(l.trigger==='after'&&!l.disabled)setTimeout(()=>fire(l),clamp(l.delay??1500,100,120000))
  }
  // Focus normally belongs to this sandbox. Forward only a slot selection.
  // The plaza and its interiors keep their existing wheel zoom.
  const canSelect=e=>ready&&live.hand&&!viewing&&!BS.arranging&&!e.defaultPrevented&&
    !e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&!$('#plaza-notices')?.open&&
    !e.target?.closest?.('input,textarea,select,[contenteditable=true],dialog')
  if(scene.kind==='farm'){
    let last=-Infinity,delta=0
    canvas.addEventListener?.('wheel',e=>{
      if(!canSelect(e)||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
      e.preventDefault()
      const now=performance.now()
      if(now-last<90)return
      delta+=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?innerHeight:1)
      if(Math.abs(delta)<24)return
      send({type:'slot',index:delta>0?'next':'prev'})
      last=now
      delta=0
    },{passive:false})
  }
  addEventListener('keydown',e=>{
    if(!ready||BS.arranging||e.repeat||e.ctrlKey||e.altKey||e.metaKey||$('#plaza-notices')?.open)return
    if(document.body.dataset?.interior&&['KeyE','Escape','KeyG'].includes(e.code))return
    if(viewing&&e.code==='Escape'){send({type:'end-visit'});return}
    if(/^(Digit|Numpad)[1-9]$/.test(e.code)&&canSelect(e)){
      send({type:'slot',index:Number(e.code.at(-1))-1})
    }else if(e.code==='KeyE'){
      const near=links.find(l=>{
        const n=byId.get(l.source),p=view?.actor
        const portal=n?.type==='hot'&&l.trigger==='click'&&l.to==='market'
        if((!portal&&l.trigger!=='interact')||l.disabled||!visible(l.source))return false
        const reach=portal?0:18
        return n&&p&&Math.abs(n.x-p.x)<=n.w/2+reach&&Math.abs(n.y-n.h/2-p.y)<=n.h/2+reach
      })
      if(!near)return
      fire(near)
    }else if(e.code==='KeyG')go(scene.kind==='market'?'home':'market')
    else if(e.code==='Escape'&&['tavern','market','workshop'].includes(scene.kind))go(scene.kind==='market'?'home':'market')
    else if(e.code==='KeyB')action('bag')
    else if(e.code==='KeyT')action('tasks')
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  const needed=new Set([gear.hero])
  const path='studio/Houses/1/'+gear.house+'/'+settings.houseLayer
  const hasFacade=scene.kind==='farm'&&typeof settings.houseLayer==='string'&&!!art?.[path]
  async function facade(bg,load){
    const {house:h,region}=gear
    const [terrain,home]=await Promise.all([load(bg||'estate/'+['plains','coast','highlands'][region]+'.webp'),load(path)])
    const map=document.createElement('canvas')
    map.width=1536;map.height=1024
    const c=map.getContext('2d')
    c.imageSmoothingEnabled=false
    c.drawImage(terrain,0,0,1536,1024)
    const w=(settings.houseWidth??[182,224,254][h])*2,hh=Math.round(w*home.naturalHeight/home.naturalWidth)
    const x=settings.houseX??[209,209,201][h],y=settings.houseY??[248,242,265][h]
    c.drawImage(home,Math.round(x*2-w/2),Math.round(y*2-hh),w,hh)
    return map
  }
  return {studio:true,active:true,visiting:viewing,cast,art:image,raster,loadout:gear,settings,scene,link:go,world,visible,needed,hasFacade,facade,
    season:()=>live.season??1,foliage:makeFoliage().foliage,
    heroAt,inspectSelf,plazaDraft:scene.kind==='market'?plazaDraft:null,
    fromRoom,query:'arrival='+arrival,environment,done,dress,roomLayers,follow:followCompanion(image),
    storage:{getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)}}
}
function makeLayers({cast,image,layers,scene,visible,links,conditions,fire,inspectSelf,overHero}){
  const parent=$('#placed')
  const nodes=new Map()
  const color=(x,fallback)=>/^#[a-f0-9]{3,8}$/i.test(x)?x:fallback
  let stamp=''
  function rebuild(){
    if(!layers.length&&!nodes.size)return
    nodes.clear();stamp=''
    for(const n of layers){
      if(!visible(n.id)||n.type==='wall')continue
      const el=document.createElement('div')
      el.className='layer'
      el.style.opacity=n.opacity??1
      if(n.type==='npc'){
        const a=cast[n.actor],clip=a?.clips?.[(n.facing||'front')+'-'+(n.motion||'idle')]
        if(!clip?.stops?.length)continue
        const tile=document.createElement('div'),[w,h]=a.cell
        const frames=clip.stops.map(([x,y],i)=>({
          backgroundPosition:(x/Math.max(1,a.width-w)*100)+'% '+(y/Math.max(1,a.height-h)*100)+'%',
          offset:i?clip.stops[i-1][2]/clip.length:0,easing:'steps(1,end)'
        }))
        Object.assign(tile.style,{position:'absolute',inset:0,backgroundImage:'url("'+image(a.sheet)+'")',
          backgroundSize:(a.width/w*100)+'% '+(a.height/h*100)+'%',backgroundPosition:frames[0].backgroundPosition,
          backgroundRepeat:'no-repeat',imageRendering:'pixelated',transform:'translateY('+((h-a.anchor[1])*100/h)+'%)'})
        if(!reduced&&tile.animate)tile.animate([...frames,{...frames.at(-1),offset:1}],{duration:clip.distance?680:clip.length,iterations:Infinity})
        el.append(tile)
      }else if(n.type==='image'){
        const img=document.createElement('img')
        img.src=image(n.path);img.alt=''
        img.style.objectFit=['contain','cover','fill'].includes(n.fit)?n.fit:'fill'
        el.append(img)
      }else if(n.type!=='hot'){
        el.textContent=n.text||''
        Object.assign(el.style,{color:color(n.color,'#fff1cc'),backgroundColor:n.type==='text'?'transparent':color(n.fill,'#62372b'),fontWeight:String(n.weight||600)})
        if(n.type==='button')el.style.border='2px solid '+color(n.outline,'#ffcf7f')
        if(n.type!=='rect')el.style.textShadow='0 2px 2px #18122288'
      }
      const active=links.filter(l=>l.source===n.id&&l.trigger==='click'&&!l.disabled)
      if(active.length){
        el.setAttribute('role','button')
        const selected=()=>active.find(l=>conditions(l.when))||active[0]
        const caption=()=>selected().to==='market'?'Market':selected().to==='$farm'?'Farm':n.text||n.name||'Interact'
        el.setAttribute('aria-label',caption())
        el.tabIndex=0
        if(n.type==='hot'){
          el.onpointerenter=el.onpointermove=e=>{if(e.pointerType!=='touch')hint(n,e,caption())}
          el.onpointerleave=el.onpointercancel=()=>hint(null)
        }
        el.onclick=e=>{
          hint(null);canvas.focus()
          if(scene.interior?.sleeping&&n.id==='game:rest-sprite')return inspectSelf()
          if(n.type==='hot'&&overHero(e))return inspectSelf()
          fire(selected())
        }
        el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()}}
      }
      if(['float','pulse','pop','fade'].includes(n.anim))el.style.animation=n.anim+' '+(n.speed||1.2)+'s ease-in-out '+(['float','pulse'].includes(n.anim)?'infinite':'both')
      nodes.set(n,el)
    }
    parent.replaceChildren(...nodes.values())
  }
  function move(v){
    const key=[innerWidth,innerHeight,v.x,v.y,v.w,v.h].join(',')
    if(stamp===key)return
    stamp=key
    for(const [n,el] of nodes){
      const c=n.fixed?{x:0,y:0,w:scene.w,h:scene.h}:v,f=innerWidth/c.w
      Object.assign(el.style,{left:100*(n.x-n.w/2-c.x)/c.w+'%',top:100*(n.y-n.h-c.y)/c.h+'%',width:n.w*100/c.w+'%',height:n.h*100/c.h+'%',
        fontSize:Math.max(6,(n.size||14)*f)+'px',borderRadius:(n.radius||0)*f+'px',transform:'rotate('+(n.rotation||0)+'deg)'})
    }
  }
  return {rebuild,move}
}
function followCompanion(image){
  const team=Array.from({length:5},()=>walkCompanion(image))
  return (c,actor,t,pitch)=>{
    let ahead=actor
    for(let i=0;i<team.length;i++)ahead=team[i](c,ahead,t,pitch,live.followers?.[i])||ahead
  }
}
function walkCompanion(image){
  let id,frames,flight,x,y,face,steps=0,prev=0,lift=0,clock=0
  return (c,actor,t,pitch,pet)=>{
    if(!Number.isInteger(pet?.species)||pet.species<0||pet.species>14){id=null;return}
    if(pet.species!==id){
      id=pet.species;flight=null;lift=clock=0
      x=actor.x-26*pitch;y=actor.y+6*pitch;face='side'
      frames={}
      for(const pose of ['front','back','side']){
        const url=image('studio/Wildlife/1/'+(id+1)+'/'+pose)||allowed(pet.image)
        if(!url)continue
        const img=new Image()
        img.src=url
        frames[pose]=img
      }
    }
    const dx=actor.x-x,dy=actor.y-y,dist=Math.hypot(dx,dy),dt=clamp(t-prev,0,.1)
    prev=t
    if(dist>29*pitch){
      const d=Math.min(dist-28*pitch,dt*(135*pitch+Math.max(0,dist-30*pitch)*4))
      x+=dx*d/dist;y+=dy*d/dist;steps+=d/pitch
      face=Math.abs(dx)>Math.abs(dy)?'side':dy<0?'back':'front'
    }
    const frame=frames[face]
    if(!frame?.naturalWidth)return
    const winged=[4,6,8,12,14].includes(id),moving=dist>29*pitch
    if(winged&&pet.flight&&!flight){
      flight={}
      for(const dir of ['front','side','back']){
        const img=new Image()
        img.src=allowed(pet.flight[dir])
        flight[dir]=img
      }
    }
    lift=winged?clamp(lift+dt*(moving?5:-3.8),0,1):0
    clock=lift?clock+dt:0
    const beat=clock*1000/(pet.flight?.ms||65)
    const bob=winged?lift*lift*(3-2*lift)*(8+(reduced?0:Math.cos(beat*Math.PI/4))):reduced||!moving?0:Math.abs(Math.sin(steps*.19)*2)
    c.save()
    c.translate(Math.round(x),Math.round(y))
    c.scale(face==='side'&&dx<0?-pitch:pitch,pitch)
    c.fillStyle='#301d304d'
    c.beginPath();c.ellipse(0,0,8,2.5,0,0,Math.PI*2);c.fill()
    c.imageSmoothingEnabled=false
    c.filter=pet.filter||'none'
    const strip=flight?.[face]
    if(lift>.08&&strip?.naturalWidth===512){
      c.drawImage(strip,(reduced?3:Math.floor(beat)%8)*64,0,64,64,-12,-24-Math.round(bob),24,24)
    }else c.drawImage(frame,-12,-24-Math.round(bob),24,24)
    if(pet.shimmer){
      c.filter='none'
      for(let i=0;i<4;i++){
        const phase=i*1.57+(reduced?0:t*.9)
        const sx=Math.round(Math.cos(phase)*10),sy=Math.round(Math.sin(phase)*10-12-bob)
        c.fillStyle='#ffc125';c.fillRect(sx-2,sy,5,1);c.fillRect(sx,sy-2,1,5)
        c.fillStyle='#fffaaa';c.fillRect(sx,sy,1,1)
      }
    }
    c.restore()
    return {x,y}
  }
}
let hoveredTarget
function hint(hit,event,text){
  const el=$('#hint')
  hoveredTarget=['plot','pen','well'].includes(hit?.kind)&&event?{hit,event}:null
  el.hidden=!hit||!event||!text
  if(el.hidden)return
  el.textContent=text
  el.style.transform='translate('+clamp(event.clientX+14,5,innerWidth-el.offsetWidth-6)+'px,'+clamp(event.clientY-el.offsetHeight-9,63,innerHeight-100)+'px)'
}
const farmLabels={hero:'Character',well:'Well',cart:'Buy seeds',market:'Market',mailbox:'Mailbox & requests',sign:'Homestead',door:'Enter house',
  ranch:'Ranch',farm:'Farm',scarecrow:'Bag',stump:'Bag',snowman:'Bag',lantern:'Homestead'}
// The one parcel that can be opened next has a gold catch and a green
// expansion cross. Future parcels use smaller, unlit iron catches.
function drawLock(c,x,y,next,scale=1){
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.scale(scale,scale)
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const ink='#332331',metal=next?'#ffbd45':'#9f9386',shine=next?'#fff3b5':'#d6c7ae'
  rect('#281d3166',-9,5,18,3)
  if(!next)c.scale(.8,.8)
  rect(ink,-5,-7,10,7)
  rect(ink,-3,-9,6,2)
  rect(shine,-2,-8,4,2)
  for(const x of [-4,2])rect(metal,x,-6,2,4)
  rect(ink,-7,-3,14,10)
  rect(ink,-6,7,12,1)
  rect(next?'#bc5929':'#625357',-6,-2,12,8)
  rect(metal,-6,-2,12,6)
  rect(shine,-6,-2,12,1)
  rect(ink,-2,0,4,2)
  rect(ink,-1,2,2,2)
  if(next){
    rect(ink,5,-11,6,12)
    rect(ink,2,-8,12,6)
    rect('#4e933f',6,-10,4,10)
    rect('#4e933f',3,-7,10,4)
    rect('#ddff98',7,-10,2,9)
    rect('#ddff98',3,-7,10,2)
  }
  c.restore()
}
// A little enamel tag sits on the south edge of the soil, never over
// the next bed. This hook runs inside the editor's plot transform.
let pendingPlots=[]
const workLabels=['','Sowing','Watering','Harvest / clear','Fertilizing']
function drawPlotWork(c,x,y,op,t){
  const phase=reduced?-1:Math.floor(t*4)%3
  const ink='#271f2e',light='#ffecab'
  c.save()
  c.translate(Math.round(x),Math.round(y)+10)
  const dot=(color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  dot(ink,-11,-4,22,9)
  dot(ink,-10,-5,20,11)
  dot('#674452',-10,-3,20,7)
  dot('#ffc167',-9,-4,18)
  if(op===1){
    dot('#abef7b',-6,-1,1,5);dot('#abef7b',-9,-2,3,2);dot('#d8ff9a',-5,-3,3,2)
  }else if(op===2){
    dot('#69d7fb',-6,-3,1,6);dot('#69d7fb',-7,-1,3,5);dot('#69d7fb',-8,0,5,3);dot('#eaffff',-7,0,1,2)
  }else if(op===3){
    dot('#ffca82',-9,2,3,2);dot('#e3edf5',-6,1,3,1);dot('#e3edf5',-4,-2,2,3);dot('#fff6e1',-7,-3,4,1)
  }else{
    dot('#ffc37c',-9,0,7,3);dot('#ffe49d',-8,-2,2,1);dot('#ffe49d',-5,-3,1,2);dot(ink,-7,1);dot(ink,-5,1)
  }
  for(let k=0;k<3;k++)dot(phase<0||k===phase?light:'#ac8174',k*3,k===phase?-2:0,2,2)
  c.restore()
}
function drawBedTag(c,x,y,b,t,i){
  if(pendingPlots[i])return drawPlotWork(c,x,y,pendingPlots[i],t)
  if(!b.phase&&!b.dead)return
  c.save()
  c.translate(Math.round(x),Math.round(y)+10)
  const dot=(color,x,y,w=1,h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const ink='#271f2e'
  if(b.dead||b.phase===3){
    const color=b.dead?'#b73f37':'#ffb92a',light=b.dead?'#ff9b71':'#ffee9c'
    dot(ink,-6,-3,12,7)
    dot(ink,-4,-5,8,11)
    dot(color,-5,-2,10,5)
    dot(color,-3,-4,6,9)
    dot(light,-3,-4,6,1)
    if(b.dead){
      for(let i=-2;i<=2;i++){dot('#fff2d6',i-1,i,2);dot('#fff2d6',i-1,-i,2)}
    }else{
      for(let i=0;i<3;i++)dot(ink,i-4,i,2,2)
      for(let i=0;i<5;i++)dot(ink,i-1,2-i,2,2)
    }
  }else{
    // Centre the two rows and their badges inside the planting diamond.
    const soil=b.soil
    if(soil)c.translate((soil.safe?4:0)+(soil.damaged?2:0),-6)
    const grown=clamp(Math.floor(b.percent*18/100),0,17)
    dot(ink,-10,-2,20,5)
    dot('#69514d',-9,-1,18,3)
    dot('#539049',-9,-1,grown,3)
    dot('#d3ff78',-9,-1,grown,2)
    if(soil){
      const level=clamp(Math.ceil(soil.percent*18/100),0,18)
      const critical=soil.low&&soil.percent<=10
      dot(ink,-10,3,20,4)
      dot(critical?'#8b3930':'#314255',-9,3,18,3)
      dot(critical?'#dc4828':soil.low?'#db8426':'#197ac0',-9,3,level,3)
      dot(critical?'#ff8550':soil.low?'#ffda54':'#57dfff',-9,3,level,2)
      // Watering cannot undo previous damage. Show both marks when the
      // remaining growth is safe and leave the right side for the rain.
      if(soil.safe){
        dot(ink,-19,-2,9,9)
        for(let j=0;j<3;j++)dot('#97ffb2',-18+j,2+j,2,2)
        for(let j=0;j<5;j++)dot('#97ffb2',-16+j,4-j,2,2)
      }
      if(soil.damaged){
        const left=soil.safe?-23:-14
        dot(ink,left,-2,4,9)
        dot('#ff644c',left+1,-1,2,4)
        dot('#ff8c69',left+1,4,2,2)
      }
    }
    if(isRaining()){
      // No extra movement with reduced motion. A static droplet still
      // signals that hand watering is blocked during rain.
      const dy=reduced?0:Math.round(Math.sin(3*t+i))
      if(soil?.safe)droplet(c,6,dy-7)
      else droplet(c,13,dy)
    }
  }
  c.restore()
}
function droplet(c,x,y){
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.fillStyle='#203044'
  c.fillRect(-1,-5,3,9);c.fillRect(-2,-3,5,7);c.fillRect(-3,-1,7,4)
  c.fillStyle='#4cc8fb'
  c.fillRect(0,-4,1,7);c.fillRect(-1,-2,3,5);c.fillRect(-2,0,5,2)
  c.fillStyle='#deffff'
  c.fillRect(-1,0,1,2)
  c.restore()
}
// A three-window marker at each pen mirrors slot order, including holes.
// It only receives display values. No token amounts or wallet identifiers.
function penMarker(c,x,y,actual){
  if(!actual)return
  c.save()
  c.translate(Math.round(x),Math.round(y)+31)
  const ink='#301f29'
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  rect('#301d2f44',-19,6,38,3)
  for(const x of [-13,10]){rect(ink,x,-1,4,9);rect('#9f653a',x+1,0,2,7)}
  rect(ink,-18,-9,36,15)
  rect(ink,-19,-8,38,13)
  rect('#945230',-18,-8,36,12)
  rect('#e2a95a',-18,-8,36,1)
  rect(ink,-16,-6,32,10)
  for(let i=0;i<3;i++){
    const a=actual.animals?.[i],x=i*10-13
    rect('#70513c',x,-5,6,5)
    if(!a?.occupied)continue
    if(a.dead){
      for(let j=0;j<5;j++){
        rect('#ff835f',x+j,j-5,2,1)
        rect('#ff835f',x+j,-1-j,2,1)
      }
    }else if(a.hungry){
      rect('#ff9757',x+2,-5,2,3)
      rect('#ffeac5',x+2,-1,2,1)
    }else if(a.resolved){
      rect('#ffcc57',x+1,-5,4,5)
      rect('#ffe589',x,-4,6,3)
      rect('#fff9d8',x+2,-4,2,3)
    }else{
      rect('#87c66c',x,-5,6,5)
      rect('#d1f889',x,-5,6,1)
    }
  }
  const wet=isRaining()
  if(actual.fill!=null||wet){
    rect('#485066',-15,1,30,2)
    rect('#5bd5ff',-15,1,wet?30:Math.round(actual.fill*30),2)
    if(wet)droplet(c,18,-7)
  }
  c.restore()
}
// A small stone marks every occupied spot awaiting explicit removal.
function drawLossMarker(c,x,y,scale=1){
  c.save()
  c.translate(Math.round(x),Math.round(y))
  c.scale(scale,scale)
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const ink='#302939'
  rect('#281d3166',-10,0,20,3)
  rect(ink,-7,-12,14,13)
  rect(ink,-5,-14,10,3)
  rect(ink,-9,-2,18,4)
  rect('#7b7b89',-5,-12,10,11)
  rect('#bdbfc0',-5,-12,8,9)
  rect('#e5e1cb',-4,-12,6,1)
  rect(ink,-2,-10,2,5)
  rect(ink,-4,-9,6,2)
  rect('#bdbfc0',-7,-1,14,2)
  c.restore()
}
const isRaining=()=>['rain','thunder'].includes(live.weather)
function lockTip(list,index,tool){
  const next=list.findIndex(entry=>entry?.locked)
  return next===index?' · Expand with '+tool:' · Locked · Open #'+(next+1)+' first'
}
// Only the presence of unread mail enters the isolated scene. Details,
 // token ids and financial actions always remain in the parent.
function drawLetter(ctx,x,y,scale){
  if(!live?.mail||live.visiting)return
  ctx.save()
  ctx.translate(Math.round(x),Math.round(y-38*scale))
  ctx.fillStyle='#372234';ctx.fillRect(-9,-6,18,13)
  ctx.fillStyle='#f3b34c';ctx.fillRect(-8,-5,16,10)
  ctx.fillStyle='#fff5cb';ctx.fillRect(-7,-4,14,7)
  ctx.fillStyle='#a75535'
  for(let i=0;i<4;i++){
    ctx.fillRect(-8+i*2,-4+i,2,1)
    ctx.fillRect(6-i*2,-4+i,2,1)
  }
  ctx.fillStyle='#bd3a49';ctx.fillRect(-2,-1,4,4)
  ctx.fillStyle='#ff8272';ctx.fillRect(-1,-1,2,1)
  ctx.restore()
}
function label(hit){
  if(hit?.kind==='mailbox'&&live.mail)return 'New mail'

  if(!hit)return ''
  if(hit.kind==='well'){
    if(live.hand==='bucket'||live.hand==='emptyBucket')return 'Well · Bucket'
    if(live.hand==='can'||live.hand==='emptyCan')return 'Well · Watering can'
    return 'Well'
  }
  if(hit.kind==='pen'){
    const p=live.pens[hit.pen],prefix='Pen '+(hit.pen+1)
    if(p?.locked){
      if(live.hand!=='hammer'&&hit.pen===live.pens.findIndex(p=>p?.locked))return prefix+' · Locked · Select hammer'
      return prefix+lockTip(live.pens,hit.pen,'hammer')
    }
    const spots=p?.animals?.filter(a=>a.occupied)||[]
    const lost=spots.filter(a=>a.dead).length
    const hungry=spots.filter(a=>!a.dead&&a.hungry).length
    const products=spots.filter(a=>!a.dead&&a.resolved).length
    const status=lost?lost+' to clear':hungry?hungry+' hungry':products?products+' ready':(p?.count??spots.length)+'/3 occupied'
    const water=isRaining()?' · Rain-filled':p?.fill==null?'':' · Water '+Math.floor(p.fill*100)+'%'
    if(!isRaining()&&p?.fill!=null&&p.fill<1){
      if(live.hand==='bucket')return prefix+' · Fill trough'+water
      if(live.hand==='emptyBucket')return prefix+' · Refill at well'
    }
    return prefix+' · '+status+water
  }
  if(hit.kind==='plot'){
    const p=live.plots[hit.plot],prefix='Plot '+(hit.plot+1)
    if(pendingPlots[hit.plot])return prefix+' · '+workLabels[pendingPlots[hit.plot]]+' pending'
    const hand=live.hand,sickle=hand==='sickle'
    if(p?.locked){
      if(hand!=='hoe'&&hit.plot===live.plots.findIndex(p=>p?.locked))return prefix+' · Locked · Select hoe'
      return prefix+lockTip(live.plots,hit.plot,'hoe')
    }
    if(p?.dead)return prefix+(sickle?' · Clear plot':' · Withered · Sickle needed')
    if(p?.mature)return prefix+(sickle?' · Harvest':' · Ripe · Sickle needed')
    if(!p?.used)return prefix+(hand!=='seed'?' · Choose seeds':' · Plant seeds')
    // The one-time manual watering bonus does not measure moisture.
    const soil=live.visiting?undefined:p.soil
    let growth=prefix+' · '+p.percent+'% grown'
    if(soil){
      growth+=' · Water '+soil.percent+'%'
      if(soil.damaged)growth+=' · Yield reduced'
      if(soil.safe)growth+=' · No watering needed'
      else if(soil.low&&!isRaining())growth+=' · Low moisture'
    }
    if(hand==='fertilizer'&&!p.fertilized)return growth+' · Fertilize'
    if(isRaining())return growth+' · Rain-watered'
    if(soil?.safe)return growth
    if(hand==='emptyCan'||hand==='can'&&p.short)return growth+' · Refill at well'
    return hand==='can'?growth+' · Water plot':growth
  }
  return farmLabels[hit.kind]||hit.destination||''
}
// The floor uses the same 32 × 16 projection as room-grid.mjs. Draw the
// guide beneath every object and the player, clipped to the usable floor.
function polygon(c,poly){
  c.moveTo(...poly[0])
  for(let i=1;i<poly.length;i++)c.lineTo(...poly[i])
  c.closePath()
}
function floorGrid(c,plan,amount){
  c.save()
  c.globalAlpha*=amount
  c.beginPath()
  polygon(c,plan.walk)
  c.clip()
  if(plan.block.length){
    c.beginPath()
    c.rect(0,0,768,512)
    for(const block of plan.block)polygon(c,block)
    c.clip('evenodd')
  }
  c.beginPath()
  for(let i=-32;i<=24;i++){
    const centre=320+i*16
    c.moveTo(0,centre-192);c.lineTo(768,centre+192)
    c.moveTo(0,centre+192);c.lineTo(768,centre-192)
  }
  c.strokeStyle='#ffe6b94c'
  c.lineWidth=.9
  c.stroke()
  c.restore()
}
// Each iframe owns one transient room. Preserve the authored walls,
// passages and lights. Only a new footprint invalidates the route graph.
async function installFurniture(house){
  const {scene}=BS,{plan}=scene.interior
  const {homes}=use('estate/rooms.mjs')
  const {roomUnit:u,roomLeft:x0}=use('estate/layout.mjs')
  const room=homes[house][scene.room]
  const point=([x,y])=>[x0+x*u,y*u]
  room.walk=plan.walk.map(point)
  room.front=plan.front.map(([y,poly])=>[y*u,poly.map(point)])
  room.fixedLights=plan.lights.length
  const loading=new Map(),sprites=new Map()
  // Decoding can finish out of order. Cache by asset URL, never by item
  // index or pose. An older request cannot overwrite a newer layout.
  function load(path){
    if(!loading.has(path))loading.set(path,BS.raster(path)
      .then(image=>{sprites.set(path,image)})
      .catch(error=>{loading.delete(path);throw error}))
    return loading.get(path)
  }
  function layout(props){
    scene.interior.props=props
    room.block=plan.block.map(poly=>poly.map(point))
    room.lights=plan.lights.map(([x,y,r,k])=>[...point([x,y]),r*u,k])
    for(const p of props){
      if(p.base)room.block.push(p.base.map(point))
      if(p.glow)room.lights.push([...point([p.x,p.y-p.height*.68]),p.glow*u,'warm'])
    }
    return Promise.all(props.map(p=>load(p.art)))
  }
  await layout(scene.interior.props)
  BS.paintFurniture=(c,s,front)=>{
    if(s.customBG)return
    c.save()
    c.translate(x0,0);c.scale(u,u)
    c.imageSmoothingEnabled=false
    if(!front&&BS.grid)floorGrid(c,plan,BS.grid)
    for(const p of scene.interior.props){
      if((!s.heroHidden&&!!s.actor&&p.depth*u>s.actor.y)!==front)continue
      const sprite=sprites.get(p.art)
      if(!sprite)continue
      if(p.base){
        c.fillStyle='#1d0c2948'
        c.beginPath()
        polygon(c,p.base)
        c.fill()
      }
      const x=p.x-p.width/2,y=p.y-p.height
      if(p.crop)c.drawImage(sprite,...p.crop,x,y,p.width,p.height)
      else c.drawImage(sprite,x,y,p.width,p.height)
    }
    c.restore()
  }
  return layout
}

function furnishingControls(game,layout){
  const {roomUnit}=use('estate/layout.mjs')
  const {clearSpawn}=use('estate/studio.mjs')
  const {state}=game
  let grid=false,pendingLayers
  const camera=roomMotion(reduced,()=>{
    BS.arranging=state.hideControls=false
    $('#placed').hidden=false
  })
  BS.roomView=(frame,w,h)=>{
    const now=performance.now()
    BS.grid=grid?camera.amount(now):0
    return camera.view(frame,w,h,roomUnit,now)
  }
  BS.arrange=patch=>{
    if(live.visiting||BS.scene.interior.sleeping||!state.indoor)return
    const {rect,props}=patch
    if(rect&&!BS.arranging){
      game.stop()
      state.hover=null
      hint(null)
      $('#placed').hidden=$('#near').hidden=$('#notice').hidden=true
      BS.arranging=state.hideControls=true
    }
    if(rect)grid=!!patch.grid
    camera.target(rect,performance.now())
    if(props){
      pendingLayers=patch
      layout(props).catch(error=>{
        console.warn('Furniture unavailable',error)
        notice('Could not load a furniture sprite.')
      })
    }
    if(!rect&&pendingLayers){
      // Apply the final or cancelled draft in one tick. No hidden hotspot
      // remains clickable and the next route uses the current footprints.
      game.stop()
      game.rebuild()
      BS.roomLayers(pendingLayers)
      pendingLayers=null
      const actor=state.actor
      if(actor&&!BS.runtime.valid(actor.x,actor.y)){
        Object.assign(actor,clearSpawn(BS.runtime.valid,actor,actor))
      }
    }
  }
}
async function estate(){
  const {createEstate}=use('estate/controller.mjs')
  const {kinds}=use('estate/geometry.mjs')
  const {hero,region,house}=BS.loadout
  const beds=()=>Array.from({length:9},(_,i)=>{
    const plot=live.plots[i]
    return {locked:!!plot?.locked,next:i===live.plots.findIndex(p=>p?.locked),percent:Number(plot?.percent||0),
      soil:live.visiting?undefined:plot?.soil,
      wet:!!plot?.used&&!plot?.dead&&isRaining(),kind:kinds[plot?.crop]??null,dead:!!plot?.dead,
      phase:!plot?.used?0:plot.dead?0:plot.mature?3:Number(plot.percent)>=35?2:1}
  })
  const layout=BS.scene.interior&&await installFurniture(house)
  const visitPass=hit=>!live.visiting||BS.scene.kind==='room'||['hero','door','stairs','landing','ranch','farm'].includes(hit?.kind)
  const stick=$('#stick'),near=$('#near'),talk=$('#talk')
  let lastPose=''
  const game=createEstate(canvas,{
    onRanch:noop,
    roomView:(frame,w,h)=>BS.roomView?.(frame,w,h),
    onAction(hit){
      if(live.visiting)return
      if(hit.kind==='pen')return action('pen',{pen:hit.pen})
      if(hit.kind==='plot')return action('plot',{plot:hit.plot})
      if(hit.kind==='well')return action('well')
      if(hit.kind==='cart')return send({type:'seed-cart'})
      if(hit.kind==='market')return BS.link('market')
      if(hit.kind==='mailbox')return action('mailbox')
      if(hit.kind==='sign'||hit.kind==='lantern')return action('profile')
      action('bag')
    },
    onHover:(hit,event)=>hint(visitPass(hit)?hit:null,event,visitPass(hit)?label(hit):''),
    onStick(d){
      stick.hidden=!d
      if(!d)return
      const scale=28/Math.max(28,Math.hypot(d.dx,d.dy))
      stick.style.left=d.x-38+'px';stick.style.top=d.y-38+'px'
      stick.firstElementChild.style.transform='translate('+d.dx*scale+'px,'+d.dy*scale+'px)'
    },
    onTick(dt,state,hit){
      if(BS.readyForPose&&BS.scene.interior&&state.indoor&&state.actor&&!live.visiting){
        const x=Math.round((state.actor.x-65.5)*512/470),y=Math.round(state.actor.y*512/470)
        if(lastPose!==x+','+y){lastPose=x+','+y;send({type:'pose',x,y})}
      }
      const text=!state.route.length&&!state.actor?.walk&&visitPass(hit)&&label(hit)
      near.hidden=!text||!stick.hidden
      if(!near.hidden){
        const caption=(matchMedia('(pointer:fine)').matches?'E · ':'')+text
        if(talk.textContent!==caption)talk.textContent=caption
      }
    }
  })
  talk.onclick=()=>{canvas.focus();game.interact()}
  game.state.pens=live.pens
  if(!await game.load(region,house,hero,beds()))throw Error('Farm unavailable')
  if(BS.scene.kind==='room'&&!await game.enterHouse(BS.scene.room,BS.fromRoom))throw Error('Room unavailable')
  if(BS.scene.kind==='ranch'&&!await game.enterRanch())throw Error('Ranch unavailable')
  await game.attachStudio(BS,{refresh:noop,hero:noop})
  walkLeg=game.walkToMarket
  stopLeg=game.stop
  const saved=BS.scene.interior?.pose
  if(saved&&game.state.actor)Object.assign(game.state.actor,{x:65.5+saved.x*470/512,y:saved.y*470/512})
  if(layout&&!live.visiting&&!BS.scene.interior.sleeping)furnishingControls(game,layout)
  refresh=async()=>{
    // A number key or wheel event can change the tool under a still cursor.
    if(hoveredTarget)hint(hoveredTarget.hit,hoveredTarget.event,label(hoveredTarget.hit))
    game.state.beds=beds()
    game.state.pens=live.pens
    await BS.runtime.update()
  }
}
async function market(){
  const {createWalk}=use('walk.mjs')
  const state={hero:BS.loadout.hero,night:live.night,pet:-1}
  const board=createNoticeBoard(visible=>send({type:'bulletin',visible}),()=>action('paidRename'))
  const labels={news:'Game updates',home:'Farm',inn:'The Blue Lantern',seeds:'Produce Stall',smith:'Workshop counter',forge:'Workshop',camp:'Caravan Camp',trade:'Player Market',river:'River Landing',fishery:'River Fishery'}
  function open(id){
    if(id==='news'){game.stop();return board.open()}
    if(id==='home')return BS.link('home')
    if(id==='inn')return BS.link('tavern')
    if(id==='forge')return BS.link('workshop')
    if(id==='maid')return action('npc',{npcId:1})
    if(id==='smith')return action('npc',{npcId:2})
    if(id==='seeds')return action('npc',{npcId:3})
    if(id==='trade')return action('market')
    if(id==='camp')return action('camp')
    if(id==='hero')return BS.inspectSelf()
    if(id==='fishery')return notice('River Fishery · Follow the stone bridge back to the market.')
    if(id==='river')return notice('River Landing · Cross the stone bridge to reach the fishery.')
    notice('Walk up to a merchant or tap their stall.')
  }
  const game=await createWalk({scene:canvas,state,tip:id=>labels[id],open,
    actors:[],pets:[],note:noop,ui:document.body,panel:{get open(){return board.visible}},L:s=>s})
  walkLeg=game.walkToNpc
  stopLeg=game.stopGuide
  refresh=game.update
}
async function workshop(){
  const {loadCast,drawGenesis}=use('genesis.mjs')
  const people=await loadCast(BS.raster)
  const game=enterWorkshop({canvas,BS,people,drawGenesis,reduced,
    shade:(ctx,width,height)=>paintSky(ctx,sunlight(),0,0,width,height,'#160f3563',true),
    routePlanner:use('estate/geometry.mjs').routePlanner,
    leave:()=>BS.link('market')})
  walkLeg=game.walkToExit
  stopLeg=game.stop
  refresh=game.update
}
async function tavern(){
  const {createLantern}=use('lantern.mjs')
  const game=await createLantern(canvas,{hero:BS.loadout.hero,floor:BS.scene.floor,
    change:noop,chime:noop,night:live.night,interact:()=>action('npc',{npcId:1})})
  walkLeg=game.walkToNpc
  stopLeg=game.stop
  refresh=game.update
}
async function boot(data){
  sunClock.set(data.dayBlock??(data.state.night?675:225),performance.now(),data.lightStep)
  BS=globalThis.BS=buildScene(data)
  BS.environment()
  if(BS.scene.kind==='market')await market()
  else if(BS.scene.kind==='tavern')await tavern()
  else if(BS.scene.kind==='workshop')await workshop()
  else if(BS.scene.kind==='custom'){
    await use('custom.mjs')
    refresh=BS.runtime.update
  }else await estate()
  requestAnimationFrame(BS.done)
}
addEventListener('message',event=>{
  const data=event.data
  if(parent===window||event.source!==parent||event.origin!==location.origin||data?.channel!==channel)return
  if(data.type==='boot'&&!BS)boot(data).catch(report)
  else if(data.type==='walk-npc'&&BS?.readyForPose)startTrip(data)
  else if(data.type==='stop-walk'&&trip&&data.request===trip.request)cancelTrip()
  else if(data.type==='arrange')BS?.arrange?.(data)
  else if(data.type==='look'&&BS)void BS.dress(data)
  else if(data.type==='plotWork'&&BS&&BS.scene.kind==='farm'&&!live.visiting){
    pendingPlots=Array.from({length:9},(_,i)=>{
      const n=data.hints?.[i]
      return Number.isInteger(n)&&n>0&&n<workLabels.length?n:0
    })
  }
  else if(data.type==='light'&&BS)sunClock.set(data.dayBlock,performance.now(),data.lightStep)
  else if(data.type==='update'&&refresh){
    live=data.state
    BS.environment()
    Promise.resolve(refresh()).catch(report)
  }
})
