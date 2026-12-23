// The read-only renderer has an opaque origin, no RPC access and no transaction API.
// Only these interaction intents can open a panel in the wallet-owning shell.
const channel='blockshire:world:3'
const simple=new Set(['well','market','camp','mailbox','paidRename','bag','tasks','profile','help'])
const choices={npc:['npcId',1,3],plot:['plot',0,8],pen:['pen',0,2]}
const kinds=new Set(['farm','room','ranch','market','tavern','custom'])
const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const title=s=>s.kind==='market'?'Market':s.name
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
export function mountWorld(container,initial,interact) {
  let data={},frame,scene,loaded=false,closed=false,timer,stamp='',flags,seen=new Set()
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
  const focus=()=>{if(!closed&&loaded)frame?.contentWindow?.focus()}
  const send=payload=>frame?.contentWindow?.postMessage({channel,...payload},'*')
  // Pass only images into the isolated scene. Reuse Studio's original flight strips.
  const clips=new Map()
  function flight(n){
    if(![5,7,9,13,15].includes(n))return
    if(!clips.has(n)){
      clips.set(n,null)
      import('../../../toolbox/pet-motion.mjs?v=3c3ac77a2e9a5c35').then(({study,cadence})=>{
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
  let sentTick
  function lighting(){
    return {dayBlock:valid(data.dayBlock,0,899)?data.dayBlock:data.night?675:225,
      lightStep:data.lightStep===400?400:2000}
  }
  function snapshot(){
    const {night,weather,plots,pens,followers=[]}=data
    // Keep contract IDs, BigInt block times and balances in the parent.
    return {
      visiting:!!data.visiting,mail:!data.visiting&&!!data.mail,night:!!night,weather,hasSickle:!!data.hasSickle,
      plots:(plots||[]).slice(0,9).map(p=>({
        locked:!!p?.locked,used:!!p?.used,crop:Number(p?.crop),mature:!!p?.mature,dead:!!p?.dead,
        percent:Number(p?.percent||0),watered:!!p?.watered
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
    clearTimeout(timer)
    if(closed)return
    bulletin(false)
    const retry=document.createElement('button')
    retry.type='button'
    retry.textContent='Reload scene'
    retry.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border:2px solid #eebb77;color:#fff6de;background:#462938;padding:12px 20px;border-radius:8px;font:bold 15px system-ui;cursor:pointer'
    retry.onclick=()=>travel(scene?.id||'farm')
    container.replaceChildren(retry)
    frame=null;loaded=false
  }
  function travel(id,gate){
    if(closed)return false
    const dest=resolveScene(data.project,data,id)
    if(!dest||!data.cast?.length)return false
    if(data.visiting&&!['farm','ranch','room'].includes(dest.kind))return false
    bulletin(false)
    data.plaza?.leave()
    const prev=scene
    scene=dest;loaded=false
    clearTimeout(timer)
    frame=document.createElement('iframe')
    frame.title=title(scene)
    frame.setAttribute('sandbox','allow-scripts')
    frame.setAttribute('referrerpolicy','no-referrer')
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;display:block;touch-action:none;background:#172c32'
    frame.src=new URL('scene.html?v=names1',import.meta.url).href
    const target=frame
    frame.addEventListener('load',()=>{
      if(frame!==target||closed)return
      const {hero,house,region,art,cast}=data
      const arrival=scene.kind==='market'&&['counter','fishery','bridge','stalls'].includes(gate)?gate:
        scene.kind==='market'&&prev?.kind==='workshop'?'workshop':
        !prev&&scene.kind==='market'&&initial.plazaSpot?initial.plazaSpot:
        prev?.kind==='tavern'&&gate==='stairs'?'stairs':gate==='tavern'?'door':''
      const fromRoom=prev?.kind==='room'?prev.room:gate==='room-1'?-1:null
      const state=snapshot()
      stamp=JSON.stringify(state)
      sentTick=lighting().dayBlock
      send({type:'boot',...lighting(),scene,arrival,fromRoom,flags,seen:[...seen],cast,art,gear:{hero,house,region},state})
    },{once:true})
    frame.addEventListener('error',()=>{if(target===frame)fail()},{once:true})
    timer=setTimeout(fail,35000)
    container.replaceChildren(frame)
    return true
  }
  function receive(event){
    if(!frame||closed||event.source!==frame.contentWindow||event.origin!=='null'||event.data?.channel!==channel)return
    const m=event.data
    if(m.type==='error')return fail()
    if(m.type==='ready'&&!loaded){
      clearTimeout(timer)
      loaded=true;seen.add(scene.id)
      interact('scene',{id:scene.id,name:title(scene),kind:scene.kind})
      if(scene.kind==='market'&&!data.visiting)data.plaza?.join(payload=>send({...payload,type:'square'}))
      focus()
      update({})
      return
    }
    if(!loaded)return
    if(!data.visiting&&scene.kind==='market'&&m.type==='bulletin')return bulletin(m.visible===true)
    if(data.visiting&&m.type==='end-visit')return data.exitVisit?.()
    if(!data.visiting&&scene.kind==='market'&&m.type==='plaza')return data.plaza?.receive(m)
    if(m.type==='link'){
      const link=scene.links?.find(l=>l.id===m.id&&!l.disabled)
      if(!link||data.visiting&&(link.trigger!=='native'||link.write))return
      if(link.write)flags[link.write]=link.value==='toggle'?!flags[link.write]:link.value!=='false'
      if(link.to&&link.to!=='$stay')travel(link.to,link.key)
    }else if(!data.visiting&&m.type==='action'){
      const intent=readInteraction(m)
      if(intent?.[0]==='paidRename'&&scene.kind!=='market')return
      if(intent?.[0]==='mailbox'&&scene.kind!=='farm')return
      if(intent?.[0]==='npc'&&intent[1].npcId===2&&scene.kind!=='market')return
      if(intent)interact(...intent)
    }
  }
  function update(patch){
    if(closed)return
    const old=data
    data={...data,...patch}
    for(const key of ['hero','house','region'])if(typeof data[key]==='bigint')data[key]=Number(data[key])
    const sky=lighting()
    if(data.plaza&&(!old.plaza||old.dayBlock!==data.dayBlock||old.night!==data.night)){
      data.plaza.syncLight?.({...sky,night:!!data.night})
    }
    const equipped=['hero','house','region'].some(key=>old[key]!==data[key])
    const changed=['project','art','cast'].some(key=>old[key]!==data[key])
    if(!flags||old.project!==data.project||equipped){
      flags=Object.assign(Object.create(null),data.project?.flags)
      seen.clear()
    }
    if(equipped||changed||!scene){
      if(!travel(!scene&&initial.startWorkshop?'workshop':!scene&&initial.startPlaza?'market':equipped?'farm':scene?.id||'farm')&&!travel('farm')&&data.project&&data.cast)fail()
    }else if(loaded){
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
  return {update,travel,focus,destroy(){
    bulletin(false)
    closed=true;clearTimeout(timer);data.plaza?.destroy()
    removeEventListener('message',receive)
    frame?.remove()
    container.replaceChildren()
    frame=null
  }}
}
