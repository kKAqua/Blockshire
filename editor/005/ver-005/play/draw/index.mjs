import {manualDraws} from '../first-equip.mjs?v=d04b8ba9a86d74f4'
import {packHoldings,drawToken,tokenTraits,caption,suffix} from '../token-display.mjs?v=d04b8ba9a86d74f4'
import {albumTraits} from '../album.mjs?v=d04b8ba9a86d74f4'
import { paint } from './foil.mjs?v=d04b8ba9a86d74f4'
import { wheel } from './wheel.mjs?v=d04b8ba9a86d74f4'
import {pools, cardFor, view, drawOp, equipOp, batchFor, starterFor, revealKey} from './pools.mjs?v=d04b8ba9a86d74f4'
import {shell, sleeve, heading, booster, deal, front, icon, action, escapeText} from './markup.mjs?v=d04b8ba9a86d74f4'
import { soundBank, sparkles, tilt, flatten } from './effects.mjs?v=d04b8ba9a86d74f4'

const prefs='blockshire:ver-005-dev:pack-ui:v1:'
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(prefs+key))??fallback}catch{return fallback}
}
function write(key,value){
  try{localStorage.setItem(prefs+key,JSON.stringify(value))}catch{ /* storage is optional */ }
}
const css=new URL('./pack.css?v=delivery1',import.meta.url).href

// Only a verified mint for this wallet can create an unopened pack.
export function unopenedBundle(account,draws=[],ownerTrio=false){
  return draws.some(e=>(e.bundled||ownerTrio)&&e.state===4&&!e.transferred&&e.held.includes(e.tokenId)&&read(revealKey(account,e),false)!==true)
}
const active = new WeakMap()

// Reconcile the same mounted gallery on each verified snapshot, including
// pending callbacks. Never reconstruct an award from local preferences.
export function renderDraw(host, options) {
  if(!options.account)options={...options,account:options.state.account}
  const current=active.get(host)
  if(current && current.account===options.account && current.mount.parentNode===host){
    current.sync(options)
    return current.dispose
  }
  current?.dispose()
  const instance=gallery(host,options)
  active.set(host,instance)
  return instance.dispose
}

function gallery(host,opts) {
  const {account,editor}=opts
  const mount=document.createElement('div'), root=mount.attachShadow({mode:'open'})
  if(opts.arrival)mount.setAttribute('data-arrival','')
  host.replaceChildren(mount)
  let pool=null,stopWheel,card,busy=false,waiting=false,lastLobby=''
  let openedRequest,checking=false
  const revealed=new Set(), tagJobs=new WeakMap()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const controller=new AbortController(), timeouts=new Set()
  let disposed=false, revision=0, phase, flipped=false, drag
  let audio=!editor&&read('audio',false), day=!editor&&read('day-v4',false)
  const sounds=soundBank(audio)
  const $=s=>root.querySelector(s)
  const op=name=>$('[data-op="'+name+'"]')
  const later=(ms,fn)=>{
    const token=revision
    const handle=setTimeout(()=>{
      timeouts.delete(handle)
      if(!disposed && token===revision)fn()
    },reduced?0:ms)
    timeouts.add(handle)
  }
  root.innerHTML='<link rel="stylesheet" href="'+css+'"><div class="stage" lang="en" aria-label="Genesis packs" style="visibility:hidden">'+shell()+'</div>'
  const stage=$('.stage'), scene=$('.scene'), main=$('main'), album=$('.album'), zoom=$('.zoom')
  const hint=$('.hint'), actions=$('.actions'), spoken=$('.spoken')
  if(editor){
    op('menu').title='Local practice · Exit to title'
    op('menu').setAttribute('aria-label','Practice menu')
    op('menu').querySelector('strong').textContent='Practice'
  }
  const fx=sparkles($('.fx'),reduced)
  function dispose(){
    if(disposed)return
    disposed=true
    controller.abort()
    stopWheel?.()
    for(const id of timeouts)clearTimeout(id)
    fx.stop();sounds.close()
    for(const d of [zoom,album,stage])if(d.open)d.close()
    if(active.get(host)?.mount===mount)active.delete(host)
    mount.remove()
  }
  function on(el,event,fn){el.addEventListener(event,fn,{signal:controller.signal})}
  on($('link'),'load',()=>{
    if(disposed)return
    stage.style.removeProperty('visibility')
  })
  on($('link'),'error',()=>{
    root.textContent='Could not load packs. Refresh the page to try again.'
  })
  function updatePrefs(){
    scene.classList.toggle('day',day)
    for(const [el,symbol,text] of [[op('light'),day?'moon':'sun',day?'Switch to night':'Switch to day'],[op('audio'),audio?'sound':'mute',audio?'Mute sound':'Enable sound']]){
      el.innerHTML=icon(symbol)
      el.title=text;el.setAttribute('aria-label',text)
    }
  }

  const entry=k=>opts.state.journey.draws.find(d=>d.pool===k)
  const getCard=(k,id,selected)=>{
    const c=cardFor(opts.rows,k,id)
    const name=k===0&&opts.state.journey.characterNames?.[id]
    if(c&&name)c.name=name
    if(c&&!editor&&selected!==null){
      c.tokenId=drawToken(entry(k),id,selected)
      c.selected=selected??c.tokenId
    }
    return c
  }
  const seen=e=>revealed.has(revealKey(account,e))||(editor?opts.wasRevealed?.(e.pool):read(revealKey(account,e),false)===true)
  const activeCopy=(e,id)=>e.equipped===id&&(e.tokenId!==id||e.mintedToken==null||e.transferred||e.equippedToken===e.mintedToken)
  const isAward=(e,c)=>e.tokenId===c.id&&(editor||e.pool===0||c.selected==null||e.mintedToken===c.selected)
  const isEquipped=(e,id,token)=>editor||e.pool===0?e.equipped===id:token!=null&&e.equippedToken===token
  const describe=e=>{
    const v=view(e,seen(e),opts.state.mint,!!opts.state.journey.adminSupply)
    if(v.status==='Equipped'&&!activeCopy(e,v.featured))v.status='New copy'
    return v
  }
  const all=()=>pools.map(({kind})=>{const e=entry(kind);return {e,v:describe(e)}})
  const manual=()=>manualDraws(opts.state.journey)
  const starter=()=>opts.bundle?starterFor(all()):null
  const batch=()=>{
    const bundle=starter()
    const choices=bundle?[bundle]:opts.performMany?batchFor(all()):[]
    return manual()&&choices[0]?.action==='equip'?[]:choices
  }
  const setup=()=>opts.starter&&all().every(({v})=>!v.pending&&!v.canOpen)?opts.starter:null
  const kitHint=kit=>kit.items+' · '+kit.notice
  const kitAction=kit=>action('setup',kit.label==='Claim packs'?kit.label:'Equip &amp; enter')+(canVisit()?'<button data-op="visit" class="go-back">Skip for now</button>':'')
  async function equipAll(){
    const kit=setup()
    if(!kit||busy)return
    busy=true
    main.inert=actions.inert=true
    hint.textContent='Checking your starter items…'
    let ok=false
    try{ok=await kit.run()}
    finally{
      busy=false
      if(!disposed){
        main.inert=actions.inert=false
        sync(opts,true)
        if(ok&&!opts.starter&&canVisit())await opts.onEnter()
      }
    }
  }
  const canVisit=()=>opts.state.playing&&opts.onEnter&&all().every(({e,v})=>!e.bundled||!v.canOpen&&!v.pending)
  const holdings=()=>packHoldings(all(),pools,editor)
  const count=()=>all().filter(({v})=>v.featured!=null).length
  const pendingText=e=>e.received?'Your pack is in the delivery queue.':
    e.relayReady?'Your result is ready for delivery.':
    e.stale?'Delivery is delayed. Your pack is saved.':'Drawing your card. You can choose another pack.'

  const total=pools.reduce((sum,p)=>sum+p.count,0)
  const albumCount=()=>new Set(holdings().map(d=>d.e.pool+':'+d.id)).size+' / '+total
  const settings=()=>opts.project?.scenes?.find(s=>s.kind==='draw')?.settings
  function applyDesign(){
    const cfg=settings()||{}, image=cfg.background&&opts.art?.[cfg.background]
    scene.classList.toggle('custom-land',!!image)
    stage.style.setProperty('--valley',image?'url("'+image+'")':'none')
    const sec=Number(cfg.reveal)
    stage.style.setProperty('--reveal',(Number.isFinite(sec)?Math.min(8,Math.max(0,sec)):.65)+'s')
    stopWheel?.update?.()
  }
  function menu(){
    album.dataset.page='menu'
    album.setAttribute('aria-label','BlockShire menu')
    album.innerHTML='<div class="album-head"><h2>BlockShire</h2>'+
      '<button class="control" data-op="dismiss" aria-label="Close menu">'+icon('close')+'</button></div>'+
      '<p>'+escapeText(account)+'</p><div class="menu-choices">'+
      (opts.onExit&&(editor||canVisit()||!opts.bundle)?'<button class="control" data-op="exit">'+(editor?'Exit practice':'Back to game')+'</button>':'')+
      (opts.openBag?'<button class="control" data-op="bag">Collection</button>':'')+
      (opts.openProfile?'<button class="control" data-op="profile">Account</button>':'')+
      (opts.openWish?'<button class="control" data-op="wish">Wishing Pool</button>':'')+
      (opts.openMarket?'<button class="control" data-op="market">Player market</button>':'')+
      (opts.refresh?'<button class="control" data-op="refresh">Refresh</button>':'')+'</div>'
    album.showModal()
  }
  function showAlbum(){
    const list=holdings()
    album.dataset.page='cards'
    album.setAttribute('aria-label','Genesis album')
    album.innerHTML='<div class="album-head">'+icon('book')+'<h2>Genesis album</h2><b>'+albumCount()+'</b>'+
      '<button class="control" data-op="dismiss" aria-label="Close album">'+icon('close')+'</button></div>'+
      '<p>'+(editor?'Practice cards last until you leave. No NFTs are issued.':'Pick a card to inspect it or open your pack.')+'</p><div class="collection">'+
      pools.flatMap(({kind,count})=>Array.from({length:count},(_,i)=>{
        const id=BigInt(i),c=getCard(kind,id,null)
        const copies=list.filter(item=>item.e.pool===kind&&item.id===id)
        return (copies.length?copies:[null]).map(held=>{
          const token=held?.token
          const state=!held?'Locked':held.wrapped?'Open pack':isEquipped(held.e,id,token)?'Equipped':editor?'Practice':'Owned'
          return '<button data-op="view" data-kind="'+kind+'" data-id="'+id+'" data-token="'+(token??'')+'" class="'+(held?'owned':'locked')+'">'+
            '<img src="'+escapeText(c.url)+'" alt=""><small>'+escapeText(c.name+suffix(token))+'</small><small>'+state+'</small></button>'
        }).join('')
      })).join('')+'</div>'
    if(!album.open)album.showModal()
  }

  // Use the same metadata loader as the in-game collection. Render Studio
  // attributes first and merge the deployment fields as soon as they arrive.
  async function tags(el,c){
    const job={}
    tagJobs.set(el,job)
    const key=document.createElement('div'),name=document.createElement('h2')
    key.className='asset-key'
    key.textContent=caption(c)
    name.textContent=c.name
    const rows=document.createElement('dl')
    el.replaceChildren(key,name,rows)
    function list(traits){
      rows.replaceChildren()
      for(const [label,value] of tokenTraits(c.tokenId,traits)){
        const dt=document.createElement('dt'),dd=document.createElement('dd')
        dt.textContent=label
        dd.textContent=String(value)
        if(/^#[0-9a-f]{6}$/i.test(String(value))){
          dd.className='color-value'
          dd.style.setProperty('--tint',value)
        }
        rows.append(dt,dd)
      }
    }
    if(!el.isConnected)return
    list(c.traits)
    el.scrollTop=0
    if(c.metadata||c.kind!==0||opts.c){
      let failed=false
      const data=await albumTraits(c,()=>{failed=true},opts)
      if(disposed||!el.isConnected||tagJobs.get(el)!==job)return
      list(data)
      if(failed){
        const warning=document.createElement('p')
        warning.textContent='Some attributes could not load. Reopen the card to retry.'
        el.append(warning)
      }
    }
  }
  let enlarged
  function enlarge(card){
    enlarged=card
    zoom.innerHTML='<button class="control" data-op="dismiss" aria-label="Close card">'+icon('close')+'</button>'+
      '<div class="bigcard k'+card.kind+'"><div class="tiltable">'+front(card)+'</div></div>'+
      '<section class="tags" aria-label="Card attributes" tabindex="0"></section>'
    zoom.showModal()
    tags(zoom.querySelector('.tags'),card)
  }
  function setPhase(name){
    phase=scene.dataset.phase=name
    $('.return').innerHTML=name!=='lobby'&&name!=='opening'?
      '<button class="go-back" data-op="back">'+icon('return')+'Collections</button>':''
  }
  function reset(name){
    stopWheel?.()
    stopWheel=null
    revision++;drag=null;waiting=false;flipped=false;card=null
    openedRequest=null;checking=false
    for(const id of timeouts)clearTimeout(id)
    timeouts.clear()
    spoken.textContent=''
    actions.replaceChildren()
    hint.replaceChildren()
    $('.heading').replaceChildren()
    setPhase(name)
  }

  function lobbyData(){
    return [1,0,2].map(kind=>{
      const e=entry(kind),v=describe(e)
      const c=v.featured!=null?getCard(kind,v.featured):null
      const name=pools[kind].name
      const status=v.operation?.action==='draw'?pools[kind].count+' designs':v.status
      const label=name+', '+v.status+(c?', '+c.name:'')
      const art=c?'<span class="collected k'+kind+'">'+front(c)+'</span>':sleeve(kind)
      return '<button class="pool'+(c?' opened':e.state>=2?' saved':'')+'" data-op="pool" data-kind="'+kind+
        '" aria-label="'+escapeText(label)+'"'+(v.disabled?' disabled':'')+'>'+
        '<span class="display">'+art+'</span><span class="pool-label">'+name+'</span>'+
        '<span class="varieties">'+status+'</span></button>'
    }).join('')
  }
  const entryActions=()=>action('visit','Enter Game')+
    (opts.openSession?'<button data-op="session" class="go-back">Game session</button>':'')
  function lobby(force=false){
    const data=lobbyData(),list=all(),many=batch()
    const complete=list.every(({v})=>v.featured!=null)
    const ready=canVisit()
    const pending=list.find(({v})=>v.pending)
    const missing=list.find(({v})=>v.disabled)
    const opened=count()
    const bundle=many[0]?.action==='bundle'?many[0]:null
    const kit=setup()
    const nextKey=data+many.length+!!ready+busy+!!opts.openWish+(kit?kitHint(kit):'')
    if(!force&&phase==='lobby'&&lastLobby===nextKey)return
    const focus=phase!=='lobby'?pool:root.activeElement?.dataset?.kind
    lastLobby=nextKey
    reset('lobby')
    scene.classList.toggle('complete',complete)
    $('.heading').innerHTML=heading(complete?'Your Homestead':bundle?'Genesis Collection':'Choose a Collection',opened)
    main.innerHTML='<div class="pools">'+data+'</div>'
    paint(main)
    let text=opened?'Choose a remaining collection':'Open one pack from each collection'
    if(missing)text=missing.e.state===1?'Draws are paused.':'Trade for missing cards in the player market.'
    else if(pending)text=pendingText(pending.e)
    else if(complete)text=ready?'Your homestead is ready.':'Select a card to inspect it.'
    else if(list.some(({v})=>v.canOpen&&v.operation?.action!=='draw'))text='Choose a pack to reveal your card.'
    if(kit){
      text=kitHint(kit)
      actions.innerHTML=kitAction(kit)
    }else if(bundle&&!ready){
      text=bundle.mask===7?(editor?'One draw · Three packs · Local practice':'One wallet confirmation · Three packs · Auto-equip'):
        'Available · '+bundle.names+'. Other collections excluded.'
      actions.innerHTML=action('batch',bundle.heading)
    }else if(ready&&!opts.starter)actions.innerHTML=entryActions()
    else if(many[0]?.action==='equip'&&opts.openBag)text='Open Collection to equip your cards.'
    else if(many.length)actions.innerHTML=action('batch',(many[0].action==='draw'?'Draw ':'Equip ')+many.length+(many[0].action==='draw'?' packs':' cards'))
    else if(pending&&opts.refresh)actions.innerHTML=action('refresh','Check delivery')
    if(opts.openBag&&(!ready||manual())&&!bundle&&!kit&&list.some(({e})=>e.held.length))actions.innerHTML+='<button class="go-back" data-op="bag">Collection</button>'
    if(missing&&opts.openMarket)actions.innerHTML+='<button class="go-back" data-op="market">Player market</button>'
    if(opts.openWish)actions.innerHTML+='<button class="go-back" data-op="wish" title="Genesis farm and house draws for active wallets">Wishing Pool</button>'
    hint.innerHTML=icon('hand')+'<span>'+escapeText(text)+'</span>'
    spoken.textContent=opened+' of '+pools.length+' collections opened. '+text
    if(focus!=null)main.querySelector('[data-kind="'+focus+'"]')?.focus({preventScroll:true})
  }
  function enter(kind){
    if(phase!=='lobby')return
    const e=entry(kind),v=describe(e)
    if(v.disabled)return
    const bundle=starter()
    if(bundle&&(bundle.mask&(1<<kind)))return submit([bundle])
    if(e.bundled&&v.pending&&!v.operation)return spin(kind)
    sounds.tick(5)
    if(v.featured!=null)return inspect(kind,v.featured)
    if(v.canOpen)return spin(kind)
    pool=kind
    main.replaceChildren()
    pack()
  }
  function inspect(kind,id,selected){
    pool=kind
    reset('cards')
    card=getCard(kind,id,selected)
    main.innerHTML=deal(card)
    flip(true)
  }
  function spin(kind){
    pool=kind
    reset('wheel')
    $('.heading').innerHTML=heading(pools[kind].name,count())
    hint.innerHTML=icon('swipe')+'<span>Swipe to rotate. Tap a pack to select it.</span>'
    spoken.textContent=pools[kind].name+'. Use the left and right arrow keys to pick a pack, then press Enter.'
    stopWheel=wheel({main,pool,actions,reduced,settings,tick:sounds.tick,blocked:()=>opts.isVisible?.()===false||album.open||zoom.open||!!document.querySelector?.('dialog[open]'),
      select:from=>{
        if(phase!=='wheel')return
        sounds.ready();sounds.pick()
        pack(from)
      }})
  }
  function back(){
    if(busy||phase==='opening'||phase==='lobby')return
    lobby(true)
  }
  function pack(from){
    const old=main.querySelector('.wheel')
    const track=old?.getBoundingClientRect()
    reset('sealed')
    main.insertAdjacentHTML('beforeend',booster(pool))
    const float=$('.float')
    paint(float)
    if(from&&!reduced){
      const to=float.getBoundingClientRect()
      const stageBox=main.getBoundingClientRect()
      const x=from.left+from.width/2-to.left-to.width/2
      const y=from.top+from.height/2-to.top-to.height/2
      const flight=520
      // Keep the side packs at the same screen coordinates when the heading disappears.
      Object.assign(old.style,{left:track.left-stageBox.left+'px',top:track.top-stageBox.top+'px',width:track.width+'px'})
      float.inert=true
      float.animate([
        {transform:'translate('+x+'px,'+y+'px) scale('+from.width/to.width+')'},
        {transform:'translateY(-1.5%) scale(1.032)',offset:.78},
        {transform:'none'}],{duration:flight,easing:'cubic-bezier(.22,.67,.29,1)'})
      old.animate([{opacity:1},{opacity:0,transform:'scale(.79)',filter:'blur(6px)'}],
        {duration:365,fill:'forwards',easing:'ease-out'})
      later(flight,()=>{old.remove();float.inert=false;if(phase==='sealed'&&!album.open)op('open').focus({preventScroll:true})})
    }else old?.remove()
    sealed()
    const body=$('.booster')
    let suppress=false
    body.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||phase!=='sealed'||busy||body.disabled)return
      sounds.ready()
      suppress=false
      const r=body.getBoundingClientRect()
      const onSeam=e.clientY<r.top+r.height*.29
      drag={x:e.clientX,y:e.clientY,width:r.width,amount:0,id:e.pointerId,onSeam,step:0}
      body.setPointerCapture(e.pointerId)
      body.classList.add('held')
    }
    body.onpointermove=e=>{
      if(phase!=='sealed')return
      if(!drag){
        if(!reduced&&e.pointerType==='mouse')tilt(body,e,8)
        return
      }
      if(e.pointerId!==drag.id)return
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y
      if(Math.hypot(dx,dy)>6)suppress=true
      if(!drag.onSeam){if(!reduced)tilt(body,e,24);return}
      const length=Math.abs(dx)/drag.width
      const value=Math.min(1,length/.66)
      if(value<.025 && !drag.amount)return
      body.classList.toggle('reverse',dx<0)
      drag.amount=value
      body.style.setProperty('--cut',value*100+'%')
      body.style.setProperty('--lift',value*18+'deg')
      if(Math.floor(value*14)>drag.step){
        sounds.tick(++drag.step)
        fx.burst(e.clientX,e.clientY,7,.5)
      }
      if(value>=1)openSelected()
    }
    function release(e){
      if(!drag||e.pointerId!==drag.id)return
      const finished=drag.amount>=.68 && e.type==='pointerup'
      drag=null
      body.classList.remove('held')
      flatten(body)
      if(finished)openSelected()
      else if(phase==='sealed'){
        body.classList.remove('reverse')
        body.style.removeProperty('--cut');body.style.removeProperty('--lift')
      }
    }
    body.onpointerup=body.onpointercancel=body.onlostpointercapture=release
    body.onpointerleave=()=>{if(!drag)flatten(body)}
    body.onclick=e=>{if(suppress&&e.detail!==0)e.stopPropagation()}
  }

  function sealed(){
    const e=entry(pool),v=describe(e),body=$('.booster')
    if(v.disabled)return lobby(true)
    if(e.state>=2&&waiting)return tear()
    body.disabled=busy
    if(v.operation?.action==='relay'){
      hint.textContent=pendingText(e)
      actions.innerHTML=action('deliver','Deliver result')
    }else{
      hint.textContent=e.state===1?(editor?'Open the pack to reveal your practice card.':'One free draw for this collection. Gas applies.'):'Swipe along the seam to tear it open.'
      actions.innerHTML=e.state===1?action('open','Draw '+pools[pool].label):action('open','Open pack')
    }
  }
  function openSelected(){
    if(phase!=='sealed'||busy)return
    const e=entry(pool)
    // Opening an existing request is visual only, even if a relay becomes
    // available between pointerdown and the end of the swipe.
    if(e.state>=2)return tear()
    const op=drawOp(e,opts.state.mint)
    if(!op)return lobby(true)
    const bundle=starter()
    if(op.action==='draw'&&bundle&&(bundle.mask&(1<<pool)))return submit([bundle])
    drag=null
    const body=$('.booster')
    body.classList.remove('held','reverse')
    body.style.removeProperty('--cut');body.style.removeProperty('--lift')
    flatten(body)
    waiting=true
    submit([op])
  }
  function tear(){
    if(phase!=='sealed')return
    const e=entry(pool)
    if(e.state<2||describe(e).disabled)return lobby(true)
    openedRequest={request:e.request,genesis:e.genesis}
    setPhase('opening')
    drag=null
    const body=$('.booster')
    body.classList.remove('held')
    flatten(body)
    const r=body.getBoundingClientRect()
    body.style.setProperty('--cut','100%')
    body.style.setProperty('--lift','22deg')
    hint.textContent=''
    actions.replaceChildren()
    sounds.tear()
    later(140,()=>fx.burst(r.left+r.width/2,r.top+r.height*.17,105,1.18))
    later(360,()=>{
      setPhase('cards')
      // The back only needs the collection. No ID, artwork or reveal is
      // inferred while the result is outstanding.
      main.insertAdjacentHTML('beforeend',deal({kind:pool,category:pools[pool].label}))
      updateDeal()
      later(560,()=>{main.querySelector('.float')?.remove();main.querySelector('.lightpool')?.remove()})
    })
    if(e.state===2&&!e.relayReady)void checkDelivery()
  }
  function updateDeal(){
    const e=entry(pool),slot=op('flip')
    if(e.request!==openedRequest.request||e.genesis!==openedRequest.genesis)return lobby(true)
    if(e.state===2){
      card=null
      slot.disabled=true
      slot.setAttribute('aria-busy','true')
      slot.setAttribute('aria-label','Waiting for '+pools[pool].label)
      const relay=drawOp(e)?.action==='relay'
      const status=relay?'Your result is ready for delivery.':checking?'Checking delivery…':
        e.received?'Your card is in the delivery queue.':e.stale?'Delivery is delayed. Your pack is saved.':'Waiting for your card…'
      hint.textContent=spoken.textContent=status
      actions.innerHTML=relay?action('deliver','Deliver result'):opts.refresh?action('check',checking?'Checking…':'Check delivery'):action('next','Other collections')
      if(!relay&&opts.refresh)op('check').disabled=checking
      return
    }
    // A different holding of the same design cannot replace a transferred mint.
    if(e.state!==3&&!(e.state===4&&!e.transferred&&e.held.includes(e.tokenId)))return lobby(true)
    const result=getCard(pool,e.tokenId)
    if(!result)return lobby(true)
    if(card?.id===result.id&&card.tokenId===result.tokenId)return
    card=result
    slot.disabled=false
    slot.setAttribute('aria-busy','false')
    slot.setAttribute('aria-label','Reveal '+card.category)
    hint.innerHTML=icon('hand')+'<span>Tap the card to reveal it</span>'
    spoken.textContent=card.category+' ready. Tap the card to reveal it.'
    actions.innerHTML=action('reveal','Reveal card')
    if(!album.open&&!zoom.open)slot.focus({preventScroll:true})
  }
  async function checkDelivery(){
    if(!opts.refresh||checking||busy||entry(pool).state!==2)return
    const token=revision
    checking=true
    if(phase==='cards')updateDeal()
    let failed=false
    try{await opts.refresh(false,undefined,{scope:'draws'})}catch{failed=true}
    if(disposed||revision!==token)return
    checking=false
    if(phase==='cards'&&!flipped&&!card){
      updateDeal()
      if(failed&&phase==='cards'&&!card)hint.textContent=spoken.textContent='Could not check delivery. Try again.'
    }
  }
  function flip(viewOnly=false){
    if(phase!=='cards'||flipped||!card)return
    const slot=op('flip')

    const e=entry(pool)
    card=getCard(pool,card.id,card.selected)
    if(e.state>=3&&isAward(e,card)){
      const key=revealKey(account,e)
      revealed.add(key)
      if(!editor)write(key,true)
      else opts.onReveal?.(e.pool)
      op('album').querySelector('b').textContent=albumCount()
    }
    flipped=true
    slot.querySelector('.result').innerHTML=front(card)
    slot.classList.add('shown')
    tags(main.querySelector('.tags'),card)
    slot.setAttribute('aria-label','Inspect '+card.name)
    if(!viewOnly){
      sounds.flip(card.kind)
      later(245,()=>{
        const r=slot.getBoundingClientRect()
        fx.burst(r.left+r.width*.5,r.top+r.height*.45,36,.73)
      })
    }
    cardActions()
    spoken.textContent=card.category+', '+card.name
  }

  function currentAction(){
    const e=entry(pool)
    if(e.state===3&&isAward(e,card))return drawOp(e)
    if(!editor&&card.selected!=null&&card.tokenId==null)return null
    return equipOp(e,card.id)
  }
  function cardActions(){
    const op=currentAction(),e=entry(pool),many=batch()
    const next=count()===pools.length?'Collections':'Next collection'
    let text='Tap the card for details.'
    if(op?.action==='claimDraw')text='Your card is reserved. Claim it to finish minting.'
    else if(isEquipped(e,card.id,card.tokenId))text='Equipped · Tap the card for details.'
    else if(!e.held.includes(card.id)||card.selected!=null&&card.tokenId==null)text='This card has left your wallet.'
    hint.textContent=text
    const morePacks=opts.performMany&&e.state===4&&isAward(e,card)&&
      all().some(({v})=>v.pending||v.canOpen)
    const kit=setup()
    if(kit){
      hint.textContent=kitHint(kit)
      actions.innerHTML=kitAction(kit)
    }else if(manual()&&op?.action!=='claimDraw'){
      hint.textContent=morePacks?'Open the remaining packs. Your equipment stays unchanged.':'Choose your equipment in Collection.'
      actions.innerHTML=(opts.openBag&&!morePacks?action('bag','Open Collection'):'')+action('next',next)
    }else if(morePacks&&opts.starter){
      hint.textContent='Open all three packs to equip everything together.'
      actions.innerHTML=action('next','Next collection')
    }else if(opts.openBag&&op?.action==='equip'){
      hint.textContent='Manage this card in Collection.'
      actions.innerHTML=action('bag','Open Collection')+'<button data-op="next" class="go-back">'+next+'</button>'
    }else if(op?.action==='equip'&&morePacks){
      hint.textContent='Open the remaining packs to equip your cards together.'
      actions.innerHTML=action('next','Next collection')+'<button data-op="equip" class="go-back">'+op.heading+'</button>'
    }else if(op?.action==='equip'&&many[0]?.action==='equip'&&many.some(x=>x.pool===pool)){
      actions.innerHTML=action('batch','Equip '+many.length+' cards')+'<button data-op="equip" class="go-back">Equip one</button>'
    }else if(op){
      actions.innerHTML=action('equip',op.heading)+'<button data-op="next" class="go-back">'+next+'</button>'
    }else if(opts.openBag&&e.managed&&!morePacks&&!canVisit()){
      hint.textContent='Open Collection to equip a farm and assign a house.'
      actions.innerHTML=action('bag','Open Collection')+'<button data-op="next" class="go-back">'+next+'</button>'
    }else actions.innerHTML=canVisit()&&!opts.starter?entryActions():action('next',next)
  }

  // A failed, rejected or delayed write is never retried here. Wait for a
  // verified snapshot before revealing anything or allowing a new action.
  async function submit(entries){
    if(busy||!entries.length||entries.some(x=>!x||manual()&&x.action==='equip'))return
    busy=true
    main.inert=true
    actions.inert=true
    hint.textContent=editor?'Preparing practice cards…':'Waiting for your wallet…'
    let failed=false
    try{
      if(entries.length===1)await opts.perform(entries[0])
      else await opts.performMany(entries)
    }catch{
      failed=true
    }finally{
      busy=false
      if(!disposed){
        main.inert=false
        actions.inert=false
        if(phase==='sealed'&&entry(pool).state===1)waiting=false
        sync(opts,true)
        if(failed)hint.textContent=editor?'Could not load practice cards. Try again.':'Check your wallet and refresh for the latest status.'
      }
    }
  }
  async function refresh(){
    if(!opts.refresh||busy)return
    try {await opts.refresh()}catch{if(!disposed)hint.textContent='Could not refresh. Try again shortly.'}
  }

  function sync(next,force=false){
    opts=next
    if(zoom.open&&enlarged?.tokenId!=null&&
       drawToken(entry(enlarged.kind),enlarged.id,enlarged.tokenId)==null)zoom.close()
    applyDesign()
    op('album').querySelector('b').textContent=albumCount()
    op('album').setAttribute('aria-label','Album '+albumCount())
    if(album.open&&album.dataset.page==='cards')showAlbum()
    if(busy)return
    if(!phase||phase==='lobby')lobby(force)
    else if(phase==='sealed')sealed()
    else if(phase==='wheel'&&describe(entry(pool)).disabled)lobby(true)
    else if(phase==='cards'&&!flipped)updateDeal()
    else if(phase==='cards'&&flipped){
      const updated=getCard(pool,card.id,card.selected)
      if(card.tokenId!==updated.tokenId||card.url!==updated.url||card.name!==updated.name||JSON.stringify(card.traits)!==JSON.stringify(updated.traits)){
        card=updated
        const slot=op('flip')
        slot.querySelector('.result').innerHTML=front(card)
        slot.setAttribute('aria-label','Inspect '+card.name)
        tags(main.querySelector('.tags'),card)
      }
      cardActions()
    }
  }
  function interact(e){
    const b=e.target.closest('button')
    if(!b||b.disabled||disposed||opts.isVisible?.()===false)return
    const {op:which,id}=b.dataset
    sounds.ready()
    if(busy&&!['light','audio','dismiss'].includes(which))return
    switch(which){
      case 'audio':audio=sounds.toggle();if(!editor)write('audio',audio);updatePrefs();break
      case 'light':day=!day;if(!editor)write('day-v4',day);updatePrefs();break
      case 'open':openSelected();break
      case 'check':void checkDelivery();break
      case 'deliver':{
        const delivery=drawOp(entry(pool))
        if(delivery?.action==='relay'){
          waiting=true
          submit([delivery])
        }
        break
      }
      case 'flip':if(flipped)enlarge(card);else flip();break
      case 'reveal':flip();break
      case 'pool':enter(Number(b.dataset.kind));break
      case 'next':
      case 'back':back();break
      case 'session':if(canVisit())opts.openSession?.();break
      case 'visit':if(canVisit())opts.onEnter?.();break
      case 'setup':void equipAll();break
      case 'batch':submit(batch());break
      case 'menu':menu();break
      case 'exit':album.close();opts.onExit?.();break
      case 'wish':album.close();opts.openWish?.();break
      case 'market':album.close();opts.openMarket?.();break
      case 'bag':album.close();opts.openBag?.();break
      case 'profile':album.close();opts.openProfile?.();break
      case 'refresh':album.close();refresh();break
      case 'equip':if(flipped&&card)submit([currentAction()]);break
      case 'album':showAlbum();break
      case 'view':{
        const kind=Number(b.dataset.kind)
        const owned=holdings().find(d=>d.e.pool===kind&&String(d.id)===id&&String(d.token??'')===(b.dataset.token??''))
        if(!owned||phase==='opening'){
          if(/^\d{1,2}$/.test(id)){
            const selected=getCard(kind,BigInt(id),owned?.token??null)
            if(selected)enlarge(selected)
          }
          break
        }
        album.close()
        if(owned.wrapped)spin(kind)
        else inspect(kind,owned.id,owned.token)
        break
      }
      case 'dismiss':b.closest('dialog').close();break
    }
  }
  on(root,'click',interact)
  on(window,'keydown',e=>{
    if(e.key==='Escape'&&!document.querySelector?.('dialog[open]')&&!album.open&&!zoom.open&&!e.repeat)back()
  })
  for(const d of [album,zoom])on(d,'click',e=>{
    if(e.target!==d)return
    const r=d.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
  })
  if(!reduced){
    on(root,'pointermove',e=>{
      const box=e.target.closest('.slot,.bigcard,.pool')
      if(box)tilt(box,e,box.classList.contains('bigcard')?21:box.classList.contains('pool')?8:11)
    })
    on(root,'pointerout',e=>{
      const box=e.target.closest('.slot,.bigcard,.pool')
      if(box&&!box.contains(e.relatedTarget))flatten(box)
    })
  }
  updatePrefs()
  sync(opts)
  return {account,mount,sync,dispose}
}
