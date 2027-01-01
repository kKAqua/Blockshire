import {inMarket} from '../market-weather.mjs?v=d04b8ba9a86d74f4'
import {HOMES,objects,background,order,sortObjects,footprint} from '../furniture.mjs?v=d04b8ba9a86d74f4'
import {OUTLINES} from '../room-outlines.mjs?v=d04b8ba9a86d74f4'
import {inside} from '../interior.mjs?v=d04b8ba9a86d74f4'
import {ROOM_PLANS} from '../room-plans.mjs?v=d04b8ba9a86d74f4'
import {roomId} from '../vitality.mjs?v=d04b8ba9a86d74f4'
import {spriteChange} from './look.mjs?v=d04b8ba9a86d74f4'
// The read-only renderer has an opaque origin, no RPC access and no transaction API.
// Only these interaction intents can open a panel in the wallet-owning shell.
const channel='blockshire:world:3'
const simple=new Set(['well','market','camp','mailbox','paidRename','bag','tasks','profile','help'])
const choices={npc:['npcId',1,3],plot:['plot',0,8],pen:['pen',0,2]}
const kinds=new Set(['farm','room','ranch','market','tavern','custom'])
const hands=new Set(['can','emptyCan','bucket','emptyBucket','seed','hoe','hammer','sickle','fertilizer','feed','crop','voucher','other','none'])
const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const title=s=>s.kind==='market'?'Market':s.name
const venueNames={tavern:'The Blue Lantern',forge:'Workshop',tailor:'Clothing Shop',furnisher:'Furniture Shop',fishery:'River Fishery'}

// Drafts live only in this browser's authoring preview. The isolated renderer
// validates coordinates, catalogue IDs, entry paths and footprints a second time.
export function previewPlaza(){
  try{
    if(typeof location==='undefined'||!location.pathname?.endsWith('/editor.html'))return
    if(new URLSearchParams(location.search).get('previewLayout')!=='1')return
    const raw=localStorage.getItem('blockshire.studio.plaza.005.1')
    if(!raw||raw.length>120000)return {}
    const doc=JSON.parse(raw)
    if(doc?.version===2&&doc.buildings?.length===10&&doc.scenery?.length<=180&&Array.isArray(doc.paving))
      return {version:2,buildings:doc.buildings,scenery:doc.scenery,paving:doc.paving}
    return {}
  }catch{return {}}
}
export function resolveScene(project,gear,id) {
  let {region,house}=gear
  if(!valid(house,0,2)||!valid(region,0,2)||!valid(gear.hero,0,12))return null
  const farm='farm-'+region+'-'+house,ranch='ranch-'+region,room='room-'+house+'-0'
  // Authored links cannot silently equip a house or a farm from another slot.
  if(['farm','$farm'].includes(id)||/^farm-\d+-\d+$/.test(id))id=farm
  if(['ranch','$ranch'].includes(id)||/^ranch-\d+$/.test(id))id=ranch
  if(['room','$room'].includes(id)||(/^room-\d+-\d+$/.test(id)&&!id.startsWith('room-'+house+'-')))id=room
  if(id==='tavern')id='tavern-0'
  // Provide the two doors to existing saves without rewriting the Editor project.
  const scene=project?.scenes?.find(s=>s.id===(id==='workshop'?'market':id)&&kinds.has(s.kind))
  if(scene?.kind!=='market')return id==='workshop'?null:scene||null
  if(id==='workshop')return {
    id,kind:id,name:'Workshop',layers:[],
    settings:{},
    links:[{id:'workshop-exit',trigger:'native',key:'market',to:'market'}]
  }
  const links=scene.links||[]
  if(links.some(l=>l.trigger==='native'&&l.key==='workshop'))return scene
  return {...scene,links:[...links,{id:'workshop-enter',trigger:'native',key:'workshop',to:'workshop'}]}
}
export function readInteraction(message) {
  const k=message?.action
  if(simple.has(k))return [k,{}]
  if(!Object.hasOwn(choices,k))return
  const [key,min,max]=choices[k],v=message?.detail?.[key]
  if(valid(v,min,max))return [k,{[key]:v}]
}
// Coordinates in the original 768 × 512 room paintings. The player and
// bed are transient layers. Never write them into the author's project.
const beds=[
  {bed:[251,245,86,67],pillow:[258,201,66],stand:[289,272]},
  {bed:[198,297,120,84],pillow:[176,244,-64],stand:[215,330]},
  {bed:[569,253,92,65],pillow:[561,215,-64],stand:[539,289]}
]
const bedLink='game:rest'
const isBedroom=(scene,data)=>data.restAvailable&&!data.visiting&&scene.kind==='room'&&scene.id===roomId(data.house)
function contents(scene,data){
  return objects(data.decor,data.house).filter(p=>p.room===(scene.room??Number(scene.id.split('-').at(-1))))
}
const closetLink='game:closet'
export function roomScene(scene,data){
  if(scene.kind!=='room')return scene
  const room=scene.room??Number(scene.id.split('-').at(-1)), sheet=HOMES[data.house]?.[room]
  if(!sheet)return scene
  const props=sortObjects(contents(scene,data)).map(p=>({...p,base:footprint(p),depth:p.depth??order(p),
    glow:({3:25,6:41,7:38,8:22,19:24,35:33,39:36,44:45,54:18,60:30})[p.id]}))
  const layers=[...(scene.layers||[])],links=[...(scene.links||[])]
  if(!data.visiting&&!data.sleeping)for(const p of props.filter(p=>p.kind==='wardrobe')){
    const id=closetLink+p.index
    layers.push({id,type:'hot',name:'Dressing Room',x:65.5+p.x*470/512,y:p.y*470/512,
      w:p.width*470/512,h:p.height*470/512})
    links.push({id,source:id,trigger:'click',to:'$stay'})
  }
  return bedroomScene({...scene,room,layers,links,interior:{plan:ROOM_PLANS[sheet],props,sheet,outline:OUTLINES[sheet],
    sleeping:!!data.sleeping}},data)
}
export function bedroomScene(scene,data){
  if(!isBedroom(scene,data))return scene
  const bed=contents(scene,data).find(p=>p.kind==='bed')
  if(!bed&&!data.sleeping)return scene
  const {bed:original,pillow,stand}=beds[data.house]
  const [x,y,w,h]=bed?[bed.x,bed.y,bed.width,bed.height*.76]:original
  // The pillows are 13 units from the headboard on the 64-unit bed. The
  // cropped hero's head sits three units above the sprite's rotation pivot.
  const turn=bed?.turn??0,dx=[-1,1,1,-1][turn],dy=turn<2?-1:1
  const px=bed?x+dx*16:pillow[0]
  const py=bed?y-4*(bed.span+bed.deep)-(bed.sku===33?27:22)+dy*8:pillow[1]
  const rotation=bed?Math.atan2(dx,-dy*.5)*180/Math.PI:pillow[2]
  const [sx,sy]=bed?[x,y]:stand
  const unit=470/512,place=(x,y)=>({x:65.5+x*unit,y:y*unit})
  const layers=[...(scene.layers||[])],links=[...(scene.links||[])]
  const settings={...scene.settings}
  if(data.sleeping){
    const [cw,ch]=data.cast[data.hero].cell
    const scale=52/ch
    settings.spawn={...place(sx,sy),face:'front'}
    settings.props={...settings.props,hero:{hidden:true}}
    layers.push({id:bedLink+'-sprite',type:'npc',actor:data.hero,facing:'front',motion:'idle',
      name:'Resting hero',...place(px,py+ch*scale/2),w:cw*scale*unit,h:ch*scale*unit,rotation,anim:'float',speed:3.8})
    links.push({id:bedLink,source:bedLink+'-sprite',trigger:'click',to:'$stay'})
  }
  layers.push({id:bedLink+'-cue',type:'text',text:data.sleeping?'Z z z':'Zz',...place(px,py-20),w:42,h:16,
    weight:800,color:'#ffedb1',size:11,anim:'float',speed:2.4})
  layers.push({id:bedLink,type:'hot',name:data.sleeping?'Wake up':'Use bed',...place(x,y),w:w*unit,h:h*unit})
  links.push({id:bedLink,source:bedLink,trigger:'click',to:'$stay'})
  return {...scene,layers,links,settings}
}
export function mountWorld(container,initial,interact,onStageError) {
  let data={},frame,scene,pose,loaded=false,closed=false,timer,stamp='',flags,seen=new Set()
  let editing=false,button,decorStamp,venue='',retry
  let trip=null,serial=0,counter=null
  function cancelWalk(){
    if(trip&&loaded)send({type:'stop-walk',request:trip.request})
    trip=null
  }
  function nextLeg(){
    if(trip)send({type:'walk-npc',npcId:trip.npcId,request:trip.request})
  }
  function walkToNpc(npcId,npcPage='tasks'){
    if(!valid(npcId,1,3)||closed||!loaded||editing||data.visiting||data.sleeping||
        priorLayer!==undefined||scene.kind==='custom'||container.closest?.('[inert]'))return false
    cancelWalk()
    counter=null
    trip={npcId,npcPage,request:++serial,visited:new Set([scene.id])}
    nextLeg()
    return true
  }
  function serves(id){
    if(id===1)return venue==='tavern'||scene.kind==='tavern'&&!scene.floor
    if(scene.kind!=='market')return false
    return id===2?(!venue||venue==='forge'):id===3&&!venue
  }
  function atNpc(id){
    return loaded&&!closed&&!data.visiting&&!editing&&counter===id&&serves(id)
  }
  function reportScene(){
    const tavern=venue==='tavern'
    interact('scene',{id:tavern?'tavern-0':scene.id,name:venueNames[venue]||title(scene),
      kind:tavern?'tavern':scene.kind})
  }
  // The in-scene reading panel sits above the shell's HUD until dismissal.
  let priorLayer
  function bulletin(visible){
    if(visible&&priorLayer===undefined){
      priorLayer=container.style.zIndex
      container.style.zIndex='150'
    }else if(!visible&&priorLayer!==undefined){
      container.style.zIndex=priorLayer
      priorLayer=undefined
    }
  }
  const focus=()=>{if(!closed&&loaded&&!editing&&!container.closest?.('[inert]'))frame?.contentWindow?.focus()}
  const send=payload=>frame?.contentWindow?.postMessage({channel,...payload},'*')
  // Editor practice gates 005
  function checkedGates(rows){
  if(!Array.isArray(rows)||rows.length<1||rows.length>24)return null
  const ids=new Set(),out=[]
  for(const r of rows){
    if(!r||typeof r.id!=='string'||!/^[-a-z0-9]{1,36}$/.test(r.id)||ids.has(r.id)||
       typeof r.title!=='string'||r.title.length>36||/[\x00-\x1f\x7f]/.test(r.title)||
       !Number.isInteger(r.x)||r.x<0||r.x>3470||!Number.isInteger(r.y)||r.y<0||r.y>1707)return null
    ids.add(r.id)
    out.push({id:r.id,title:r.title,x:r.x,y:r.y})
  }
  return out
}
  const sandboxDoors=typeof window!=='undefined'&&parent!==window&&location.pathname.endsWith('/editor.html')&&
    new URLSearchParams(location.search).get('plaza')==='1'&&new URLSearchParams(location.search).get('sceneGates')==='1'
  let portalList=[]
  function portalMessage(e){
    if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='blockshire:005:gates'||
       closed||!loaded||scene.kind!=='market'||data.visiting)return
    const rows=checkedGates(e.data.gates)
    if(rows){
      portalList=rows
      send({type:'gate-list',gates:rows})
    }
  }
  if(sandboxDoors)addEventListener('message',portalMessage)
  // Only the shell sees the packed layout or NFT inventory. Keep the same
  // projection and layer builder for boot, temporary edits, save and cancel.
  const layoutKey=words=>JSON.stringify([data.restAvailable,words])
  function arrange(options){
    if(closed||!loaded||scene.kind!=='room'||data.sleeping||data.visiting)return false
    const rect=options?.rect??null,words=options?options.words:data.decor
    if(options&&(!rect||![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)||
        rect.width<=0||rect.height<=0||!Array.isArray(words)||words.length>64||
        !words.every(n=>valid(n,0,0xffffffff))))return false
    const next=layoutKey(words),patch={}
    if(next!==decorStamp){
      const view=roomScene(scene,{...data,decor:words})
      if(!view.interior)return false
      patch.props=view.interior.props
      patch.layers=view.layers
      patch.links=view.links
      decorStamp=next
    }else if(!options&&!editing)return true
    editing=!!rect
    frame.inert=editing
    if(button)button.hidden=editing
    send({type:'arrange',rect,grid:editing&&options.grid!==false,...patch})
    return true
  }
  // Pass only images into the isolated scene. Reuse Studio's original flight strips.
  const clips=new Map()
  function flight(n){
    if(![5,7,9,13,15].includes(n))return
    if(!clips.has(n)){
      clips.set(n,null)
      import('../../../toolbox/pet-motion.mjs?v=d04b8ba9a86d74f4').then(({study,cadence})=>{
        if(closed)return
        const art=study(n),data={ms:cadence(n,'walk')}
        for(const face of ['front','back','side'])data[face]=art[face+'-walk']
        clips.set(n,data)
        update({})
      }).catch(()=>clips.delete(n))
    }
    return clips.get(n)
  }
  // The clock has its own small message. A lighting tick must not rebuild
  // the scene's edited layers or reset a walk, speech bubble or animation.
  let sentTick,pendingLook
  function lighting(){
    return {dayBlock:valid(data.dayBlock,0,899)?data.dayBlock:data.night?675:225,
      lightStep:data.lightStep===400?400:2000}
  }
  // Keep the original green trees before a calendar is available.
  const treeSeason=()=>valid(data.season,0,3)?data.season:1
  const hand=()=>!data.visiting&&!data.sleeping&&hands.has(data.hand)?data.hand:undefined
  function snapshot(){
    const {night,weather,plots,pens,followers=[]}=data
    // A pending Plains read must not carry a coastal storm or highland
    // snow into the plaza. Soil indicators still belong to the farm.
    const local=inMarket(scene.kind)&&data.region!==0?data.marketWeather:weather
    const rain=weather==='rain'||weather==='thunder'
    const selected=hand()
    // Keep contract IDs, BigInt block times and balances in the parent.
    return {
      season:treeSeason(),
      hand:selected,
      visiting:!!data.visiting,mail:!data.visiting&&!!data.mail,night:!!night,weather:local,hasSickle:!!data.hasSickle,
      plots:(plots||[]).slice(0,9).map(p=>({
        locked:!!p?.locked,used:!!p?.used,crop:Number(p?.crop),mature:!!p?.mature,dead:!!p?.dead,
        percent:Number(p?.percent||0),watered:!!p?.watered,
        soil:!data.visiting&&p?.used&&!p.locked&&!p.dead&&!p.mature&&valid(p.soil?.percent,0,100)?
          {percent:rain?100:p.soil.percent,low:!rain&&p.soil.low===true,damaged:p.soil.damaged===true,safe:p.soil.safe===true}:undefined,
        short:selected==='can'&&Number(data.canUses)<Number(p?.waterCost??1),
        fertilized:!!p?.fertilized
      })),
      pens:(pens||[]).slice(0,3).map(p=>({
        locked:!!p?.locked,species:p?.species,count:Number(p?.count||0),
        fill:p?.capacity>0 && Number.isFinite(Number(p.level)) ? Math.min(1,Math.max(0,Number(p.level)/Number(p.capacity))) : null,
        animals:p?.animals?.slice(0,3).map(a=>({occupied:!!a.occupied,dead:!!a.dead,hungry:!!a.hungry,resolved:!!a.resolved}))
      })),
      followers:followers.slice(0,5).map(p=>({species:Number(p.species),flight:flight(Number(p.species)+1),image:p.image,filter:p.filter,shimmer:p.shimmer}))
    }
  }
  function fail(){
    cancelWalk()
    clearTimeout(timer)
    if(closed)return
    if(onStageError){
      queueMicrotask(()=>{if(!closed)onStageError?.()})
      return
    }
    bulletin(false)
    retry=document.createElement('button')
    retry.type='button'
    retry.textContent='Reload scene'
    retry.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:2px solid #eebb77;color:#fff6de;background:#462938;padding:12px 20px;border-radius:8px;font:bold 15px var(--pixel);cursor:pointer'
    retry.onclick=()=>travel(scene?.id||'farm')
    // Initial loading can fail while a verified farm is being prepared.
    // A retry belongs only to its own frame, never to a newer sibling.
    if(frame?.parentNode===container)frame.replaceWith(retry)
    else container.replaceChildren(retry)
    frame=null;loaded=false
  }
  function travel(id,gate,continuing=false){
    if(closed)return false
    // Map shortcuts and Editor entry points use the same two-storey rooms
    // as street doors. Native legacy links retain their standalone renderer.
    const shortcut=!gate&&(id==='workshop'?'forge':id==='tavern'||id==='tavern-0'?'tavern':'')
    const square=shortcut&&resolveScene(data.project,data,'market')
    const useRoom=square&&square.kind==='market'&&!square.settings?.background
    const dest=useRoom?square:resolveScene(data.project,data,id)
    if(!dest||!data.cast?.length)return false
    if(data.visiting&&!['farm','ranch','room'].includes(dest.kind))return false
    if(!continuing)cancelWalk()
    else if(!trip||trip.visited.has(dest.id))return false
    else trip.visited.add(dest.id)
    counter=null
    bulletin(false)
    data.plaza?.leave()
    const prev=scene
    if(prev?.id!==dest.id||data.sleeping||data.visiting)pose=null
    scene=dest;loaded=false;pendingLook=null;editing=false;button=null;venue=''
    clearTimeout(timer)
    frame=document.createElement('iframe')
    frame.title=title(scene)
    frame.setAttribute('sandbox','allow-scripts')
    frame.setAttribute('referrerpolicy','no-referrer')
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;display:block;touch-action:none;background:#172c32'
    frame.src=new URL('scene.html?v=573f136ef2b638ed'+(sandboxDoors&&scene.kind==='market'?'&sceneGates=1':''),import.meta.url).href
    const target=frame
    frame.addEventListener('load',()=>{
      if(frame!==target||closed)return
      const {hero,house,region,art,cast}=data
      pendingLook=null
      const arrival=useRoom?'inside-'+shortcut:scene.kind==='market'&&['counter','fishery','bridge','stalls','forge','tailor','furnisher'].includes(gate)?gate:
        scene.kind==='market'&&prev?.kind==='workshop'?'workshop':
        !prev&&scene.kind==='market'&&initial.plazaSpot?initial.plazaSpot:
        prev?.kind==='tavern'&&gate==='stairs'?'stairs':gate==='tavern'?'door':''
      const fromRoom=prev?.kind==='room'?prev.room:gate==='room-1'?-1:null
      const state=snapshot()
      stamp=JSON.stringify(state)
      sentTick=lighting().dayBlock
      const view=roomScene(scene,data)
      if(view.interior)decorStamp=layoutKey(data.decor)
      if(view.interior&&pose&&inside(view.interior.plan.walk,pose.x,pose.y)&&
          !view.interior.props.some(p=>p.base&&inside(p.base,pose.x,pose.y)))view.interior.pose=pose
      const board=view.interior?.sheet
      const assets=board?{...art,['estate/'+board+'.webp']:background(board)}:art
      const plazaDraft=scene.kind==='market'&&!data.visiting?previewPlaza():undefined
      send({type:'boot',...lighting(),scene:view,arrival,plazaDraft,fromRoom,flags,seen:[...seen],cast,art:assets,gear:{hero,house,region},state})
    },{once:true})
    frame.addEventListener('error',()=>{if(target===frame)fail()},{once:true})
    timer=setTimeout(fail,35000)
    if(onStageError){
      // Keep the old picture visible until the new renderer has painted.
      frame.style.opacity='0'
      container.append(frame)
    }else container.replaceChildren(frame)
    return true
  }
  function receive(event){
    if(!frame||closed||event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!==channel)return
    const m=event.data
    if(m.type==='error')return fail()
    if(m.type==='venue'&&scene.kind==='market'&&!data.visiting){
      if(typeof m.id!=='string'||(m.id&&!Object.hasOwn(venueNames,m.id))||venue===m.id)return
      counter=null
      venue=m.id
      if(loaded){
        data.plaza?.setVenue?.(venue)
        reportScene()
      }
      return
    }
    if(m.type==='ready'&&!loaded){
      clearTimeout(timer)
      const continuation=trip
      loaded=true;seen.add(scene.id)
      if(sandboxDoors&&scene.kind==='market'&&!data.visiting){
        portalList=[]
        parent.postMessage({type:'blockshire:005:gates-ready'},location.origin)
      }
      if(onStageError){onStageError=null;frame.style.opacity='1'}
      if(pendingLook){send(pendingLook);pendingLook=null}
      reportScene()
      // Keep layout controls with the shell HUD and the existing room alive.
      if(scene.kind==='room'&&!data.visiting&&!data.sleeping&&container.append){
        button=document.createElement('button')
        button.type='button'
        button.className='wood'
        button.id='decorate-room'
        button.textContent='Decorate'
        button.title='Arrange furniture'
        button.onclick=()=>{
          if(loaded&&!closed&&!editing&&button?.isConnected&&!container.closest?.('[inert]')&&scene.kind==='room'&&!data.visiting&&!data.sleeping)interact('decorate',{room:scene.room,pose})
        }
        container.append(button)
      }
      if(scene.kind==='market'&&!data.visiting)data.plaza?.join(payload=>send({...payload,type:'square'}),venue)
      focus()
      update({})
      if(loaded&&continuation===trip)nextLeg()
      return
    }
    if(!loaded||container.closest?.('[inert]'))return
    if(m.request!=null&&m.request!==trip?.request)return
    if(m.type==='gate-enter'){
      if(sandboxDoors&&scene.kind==='market'&&!venue&&!editing&&!data.visiting&&!trip&&
         portalList.some(g=>g.id===m.id)&&!document.querySelector('dialog[open]')){
        parent.postMessage({type:'blockshire:005:enter',id:m.id},location.origin)
      }
      return
    }
    if(m.type==='walk-ended'){
      if(m.request===trip?.request)trip=null
      return
    }
    if(m.type==='pose'&&scene.kind==='room'&&!data.visiting&&valid(m.x,0,767)&&valid(m.y,0,511)){
      pose={x:m.x,y:m.y}
      return
    }
    if(editing)return
    // Local selection only. Neither a token nor a use action comes from the scene.
    if(m.type==='slot'){
      if(hand()&&priorLayer===undefined&&(valid(m.index,0,8)||m.index==='next'||m.index==='prev'))
        data.onSlot?.(m.index)
      return
    }
    if(!data.visiting&&scene.kind==='market'&&m.type==='bulletin')return bulletin(m.visible===true)
    if(data.visiting&&m.type==='end-visit')return data.exitVisit?.()
    // The avatar belongs to the player in every scene. Only this narrow
    // request can leave a view-only tour. The frame never selects an account.
    if(m.type==='plaza'&&m.cmd==='inspect'&&m.id==='self'){
      if(data.visiting)return data.inspectSelf?.()
      return data.plaza?.inspectSelf?.()
    }
    if(!data.visiting&&scene.kind==='market'&&m.type==='plaza')return data.plaza?.receive(m)
    // Walking up to the cart opens a catalogue. No price, account, token
    // or transaction parameters are accepted from the scene.
    if(m.type==='seed-cart'&&scene.kind==='farm'&&!data.visiting)return interact('seeds',{})
    if(m.type==='link'){
      if(!data.visiting&&scene.kind==='room'&&!data.sleeping){
        if(contents(scene,data).some(p=>p.kind==='wardrobe'&&m.id===closetLink+p.index))return interact('wardrobe',{fromCloset:true})
      }
      if(m.id===bedLink&&isBedroom(scene,data))return interact('vitals',{})
      const link=scene.links?.find(l=>l.id===m.id&&!l.disabled)
      if(!link||data.visiting&&(link.trigger!=='native'||link.write))return
      if(link.write)flags[link.write]=link.value==='toggle'?!flags[link.write]:link.value!=='false'
      if(m.request!=null){
        if(link.trigger!=='native'||!link.to||link.to==='$stay'||!travel(link.to,link.key,true))cancelWalk()
      }else if(link.to&&link.to!=='$stay')travel(link.to,link.key)
    }else if(!data.visiting&&m.type==='action'){
      const intent=readInteraction(m)
      if(intent?.[0]==='paidRename'&&scene.kind!=='market')return
      if(intent?.[0]==='mailbox'&&scene.kind!=='farm')return
      if(intent?.[0]==='npc'){
        const npc=intent[1].npcId
        if(!serves(npc))return
        if(trip){
          if(npc!==trip.npcId||m.request!==trip.request)return
          intent[1].npcPage=trip.npcPage
          trip=null
        }
        counter=npc
      }
      if(intent)interact(...intent)
    }
  }
  function update(patch){
    if(closed)return
    const old=data
    data={...data,...patch}
    for(const key of ['hero','house','region'])if(typeof data[key]==='bigint')data[key]=Number(data[key])
    const sky=lighting()
    if(data.plaza&&(old.plaza!==data.plaza||old.dayBlock!==data.dayBlock||old.night!==data.night||old.season!==data.season)){
      data.plaza.syncLight?.({...sky,night:!!data.night,...('season' in data?{season:treeSeason()}:{})})
    }
    const equipped=['hero','house','region'].some(key=>old[key]!==data[key])
    const changed=['project','art','cast'].some(key=>old[key]!==data[key])
    if(!flags||old.project!==data.project||equipped){
      flags=Object.assign(Object.create(null),data.project?.flags)
      seen.clear()
    }
    const bedChanged=scene?.kind==='room'&&old.sleeping!==data.sleeping
    const look=changed&&frame&&spriteChange(old,data)
    if(data.visiting||data.sleeping)cancelWalk()
    if(equipped||changed&&!look||!scene||bedChanged){
      if(!travel(!scene&&initial.startWorkshop?'workshop':!scene&&initial.startPlaza?'market':!scene&&initial.startRoom?initial.startRoom:equipped?'farm':scene?.id||'farm')&&!travel('farm')&&data.project&&data.cast)fail()
    }else if(!loaded){
      if(look)pendingLook=look
    }else{
      if(look)send(look)
      if(scene.kind==='room'&&!editing&&decorStamp!==layoutKey(data.decor))arrange(null)
      if(sentTick!==sky.dayBlock){
        sentTick=sky.dayBlock
        send({type:'light',...sky})
      }
      const state=snapshot(),next=JSON.stringify(state)
      if(next!==stamp){stamp=next;send({type:'update',state})}
    }
  }
  addEventListener('message',receive)
  update(initial)
  // Transfer the already loaded welcome farm to the active controller.
  // update() retains the same iframe unless the loadout or design changed.
  function adopt(options,handler){
    interact=handler
    update(options)
    if(!loaded)return
    const current=frame
    queueMicrotask(()=>{
      if(!closed&&loaded&&frame===current)reportScene()
    })
  }
  // Do not rebuild the world or disturb a walking route to animate a pending click.
  function plotWork(hints){
    if(!closed&&loaded&&scene.kind==='farm'&&!data.visiting)
      send({type:'plotWork',hints:Array.from({length:9},(_,i)=>valid(hints[i],1,4)?hints[i]:0)})
  }
  return {update,travel,focus,adopt,arrange,plotWork,walkToNpc,cancelWalk,atNpc,leaveNpc(){counter=null},destroy(keepSiblings=false){
    bulletin(false)
    closed=true;clearTimeout(timer);data.plaza?.destroy()
    removeEventListener('message',receive)
    if(sandboxDoors)removeEventListener('message',portalMessage)
    frame?.remove()
    retry?.remove()
    if(!keepSiblings)container.replaceChildren()
    frame=null
  }}
}
