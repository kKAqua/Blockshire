import { paint } from './foil.mjs'
import { wheel } from './wheel.mjs'
import { createDemoRound, singleId } from './round.mjs'
import { pools } from './pools.mjs'
import { catalog } from './catalog.mjs'
import { resolveCard } from './resolve.mjs'
import { shell, lobby, heading, booster, deal, front, icon, action } from './markup.mjs'
import { soundBank, sparkles, tilt, flatten } from './effects.mjs'

const prefs='blockshire:pack-ui:v1:'
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(prefs+key))??fallback}catch{return fallback}
}
function write(key,value){
  try{localStorage.setItem(prefs+key,JSON.stringify(value))}catch{ /* storage is optional */ }
}
const css=new URL('./pack.css',import.meta.url).href
// Only the standalone demo supplies nextDemo. Neither interface can change a mint.
export function openPack({ids,onReveal,onExit,nextDemo,loadMetadata,review=false}){
  const demo=typeof nextDemo==='function'
  const restore=()=>createDemoRound({
    read:()=>read('demo-round',null),write:data=>write('demo-round',data),draw:nextDemo
  })
  let progress=demo?restore():null
  let tokenId=demo?null:singleId(ids),card
  let pool=demo?null:catalog.get(tokenId).kind,stopWheel
  const host=document.createElement('div'), root=host.attachShadow({mode:'open'})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const controller=new AbortController(), timeouts=new Set()
  let disposed=false, round=0, phase, flipped=false, drag
  let audio=read('audio',true), day=read('day-v3',false)
  const sounds=soundBank(audio)
  const albumIds=new Set()
  const $=s=>root.querySelector(s)
  const op=name=>$('[data-op="'+name+'"]')
  const later=(ms,fn)=>{
    const token=round
    const handle=setTimeout(()=>{
      timeouts.delete(handle)
      if(!disposed && token===round)fn()
    },reduced?0:ms)
    timeouts.add(handle)
  }
  const wrap=demo?'div':'dialog'
  root.innerHTML='<link rel="stylesheet" href="'+css+'"><'+wrap+' class="stage" lang="en" aria-label="Genesis packs" style="visibility:hidden">'+shell(demo)+'</'+wrap+'>'
  const stage=$('.stage'), scene=$('.scene'), main=$('main'), album=$('.album'), zoom=$('.zoom')
  const hint=$('.hint'), actions=$('.actions'), spoken=$('.spoken')
  const fx=sparkles($('.fx'),reduced)
  function dispose(){
    if(disposed)return
    disposed=true
    controller.abort()
    stopWheel?.()
    for(const id of timeouts)clearTimeout(id)
    fx.stop();sounds.close()
    for(const d of [zoom,album,stage])if(d.open)d.close()
    host.remove()
  }
  function exit(){
    if(disposed)return
    dispose()
    onExit?.()
  }
  function on(el,event,fn){el.addEventListener(event,fn,{signal:controller.signal})}
  on($('link'),'load',()=>{
    if(disposed)return
    stage.style.removeProperty('visibility')
    if(!demo)stage.showModal()
  })
  on($('link'),'error',()=>{
    if(!demo)return exit()
    root.textContent='Could not load packs. Refresh the page to try again.'
  })
  if(!demo)on(stage,'cancel',e=>{e.preventDefault();exit()})
  function updatePrefs(){
    scene.classList.toggle('day',day)
    for(const [el,symbol,text] of [[op('light'),day?'moon':'sun',day?'Switch to night':'Switch to day'],[op('audio'),audio?'sound':'mute',audio?'Mute sound':'Enable sound']]){
      el.innerHTML=icon(symbol)
      el.title=text;el.setAttribute('aria-label',text)
    }
  }
  function count(){
    if(!demo)return
    const label=albumIds.size+' / '+catalog.size
    $('.album-btn b').textContent=label
    op('album').setAttribute('aria-label','Album '+label)
  }
  function mergeAlbum(){
    const records=read('demo-album',[])
    if(Array.isArray(records))for(const id of records)if(catalog.has(id))albumIds.add(id)
    count()
  }
  if(demo)on(window,'storage',e=>{
    if(e.key===prefs+'demo-album')mergeAlbum()
    if(e.key===prefs+'demo-round'){
      progress=restore()
      if(zoom.open)zoom.close()
      choosePool()
    }
  })
  function showAlbum(){
    mergeAlbum()
    album.innerHTML='<div class="album-head">'+icon('book')+'<h2>Genesis album</h2><b>'+albumIds.size+' / '+catalog.size+'</b>'+
      '<button class="control" data-op="dismiss" aria-label="Close album">'+icon('close')+'</button></div>'+
      '<p>Demo cards are saved on this device. Wallet holdings are separate.</p><div class="collection">'+
      Array.from(catalog.values(),c=>{
        const found=albumIds.has(c.id)
        return '<button data-op="view" data-id="'+c.id+'" '+(found?'':'disabled')+'>'+
          (found?'<img src="'+c.url+'" alt="">':'<span>?</span>')+'<small>'+(found?c.name:c.category+' #'+c.id)+'</small></button>'
      }).join('')+'</div>'
    album.showModal()
  }
  // One request per revealed token in this session, isolated from the album,
  // wallet, and other rounds. NFT strings are never inserted as HTML.
  const metadata=new Map()
  function cardFor(id){
    if(!metadata.has(id)){
      const request=Promise.resolve()
        .then(()=>loadMetadata(id,{signal:controller.signal}))
        .then(data=>{
          if(disposed)return null
          const card=resolveCard(id,data)
          const img=new Image()
          img.src=card.url
          return card
        }).catch(()=>null)
      metadata.set(id,request)
    }
    return metadata.get(id)
  }
  function showTags(el,traits,detail=false){
    if(!traits.length){
      el.textContent='No traits listed'
      return
    }
    el.replaceChildren()
    const limit=detail?traits.length:Math.min(traits.length,5)
    for(const [label,value] of traits.slice(0,limit)){
      const chip=document.createElement('span'),key=document.createElement('small'),val=document.createElement('b')
      key.textContent=label
      val.textContent=value
      chip.className='tag'
      chip.title=label+' · '+value
      chip.append(key,val)
      el.append(chip)
    }
    if(limit<traits.length){
      const more=document.createElement('span')
      more.className='tag'
      more.textContent='+'+(traits.length-limit)
      el.append(more)
    }
  }
  function enlarge(card){
    zoom.innerHTML='<button class="control" data-op="dismiss" aria-label="Close card">'+icon('close')+'</button>'+
      '<div class="bigcard k'+card.kind+'"><div class="tiltable">'+front(card)+'</div></div>'+
      '<div class="tags k'+card.kind+'" aria-live="polite"></div><p>Move or drag to tilt the card</p>'
    zoom.showModal()
    showTags(zoom.querySelector('.tags'),card.traits,true)
  }
  function setPhase(name){
    phase=scene.dataset.phase=name
    $('.return').innerHTML=demo&&name!=='lobby'&&name!=='opening'?
      '<button class="go-back" data-op="back">'+icon('return')+(progress.count()===pools.length?'View Results':'Collections')+'</button>':''
  }
  function reset(name){
    stopWheel?.()
    stopWheel=null
    round++;drag=null;flipped=false;card=null
    for(const id of timeouts)clearTimeout(id)
    timeouts.clear()
    spoken.textContent=''
    actions.replaceChildren()
    hint.replaceChildren()
    $('.heading').replaceChildren()
    setPhase(name)
  }
  function choosePool(){
    reset('lobby')
    const opened=progress.count(),complete=opened===pools.length
    scene.classList.toggle('complete',complete)
    $('.heading').innerHTML=heading(complete?'Round Complete':'Choose a Collection',opened)
    main.innerHTML=lobby(progress)
    paint(main)
    if(complete){
      actions.innerHTML=action('visit','Visit Farm')+'<button class="go-back" style="margin-left:14px;max-width:26vw" data-op="restart">New Demo Round</button>'
    }
    else hint.innerHTML=icon('hand')+'<span>'+(opened?'Choose a remaining collection':'Open one pack from each collection')+'</span>'
    if(pool!==null){
      const next=main.querySelector('[data-op="pool"][data-kind="'+pool+'"]')||op('pool')||op('visit')
      next?.focus({preventScroll:true})
    }
    spoken.textContent=complete?'Round complete. All three cards revealed.':opened+' of '+pools.length+' collections opened.'
  }
  function enter(kind){
    if(!demo||phase!=='lobby')return
    const saved=progress.get(kind)
    if(saved?.revealed){
      cardFor(saved.id).then(c=>{if(c&&!disposed&&phase==='lobby'&&!zoom.open)enlarge(c)})
      return
    }
    sounds.tick(5)
    if(!saved)return spin(kind)
    pool=kind
    tokenId=saved.id
    main.replaceChildren()
    pack()
  }
  function spin(kind){
    pool=kind
    reset('wheel')
    $('.heading').innerHTML=heading(pools[kind].name,progress?.count())
    hint.innerHTML=icon('swipe')+'<span>Swipe to rotate. Tap a pack to select it.</span>'
    spoken.textContent=pools[kind].name+'. Use the left and right arrow keys to pick a pack, then press Enter.'
    stopWheel=wheel({main,pool,actions,reduced,tick:sounds.tick,blocked:()=>album.open||zoom.open,
      select:from=>{
        if(phase!=='wheel')return
        if(demo)tokenId=progress.pick(pool)
        sounds.ready();sounds.pick()
        pack(from)
      }})
  }
  function back(){
    if(!demo||phase==='opening'||phase==='lobby')return
    choosePool()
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
    hint.innerHTML=icon('hand')+'<span>Swipe along the seam to tear it open</span>'
    actions.innerHTML=action('open','Open Pack')
    cardFor(tokenId)
    const body=$('.booster')
    let suppress=false
    body.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||phase!=='sealed')return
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
      if(value>=1)tear()
    }
    function release(e){
      if(!drag||e.pointerId!==drag.id)return
      const finished=drag.amount>=.68 && e.type==='pointerup'
      drag=null
      body.classList.remove('held')
      flatten(body)
      if(finished)tear()
      else if(phase==='sealed'){
        body.classList.remove('reverse')
        body.style.removeProperty('--cut');body.style.removeProperty('--lift')
      }
    }
    body.onpointerup=body.onpointercancel=body.onlostpointercapture=release
    body.onpointerleave=()=>{if(!drag)flatten(body)}
    body.onclick=e=>{if(suppress&&e.detail!==0)e.stopPropagation()}
  }
  function tear(){
    if(phase!=='sealed')return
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
    later(450,displayMint)
  }
  async function displayMint(){
    const token=round
    main.querySelector('.unavailable')?.remove()
    setPhase('resolving')
    hint.textContent='Reading NFT metadata…'
    actions.replaceChildren()
    const matched=await cardFor(tokenId)
    if(disposed||token!==round||phase!=='resolving')return
    if(!matched){
      setPhase('unavailable')
      main.replaceChildren()
      metadata.delete(tokenId)
      main.innerHTML='<div class="unavailable">'+icon('book')+'<h2>Card details unavailable</h2><p>Token #'+tokenId+'</p></div>'
      hint.textContent='Retry to load the same token.'
      actions.innerHTML=action('retry','Retry')
      return
    }
    card=matched
    setPhase('cards')
    main.insertAdjacentHTML('beforeend',deal(card))
    if(review&&!demo)flip(true)
    else{
      hint.innerHTML=icon('hand')+'<span>Tap the card to reveal it</span>'
      actions.innerHTML=action('reveal','Reveal Card')
    }
    if(!album.open)op('flip').focus({preventScroll:true})
    later(510,()=>{main.querySelector('.float')?.remove();main.querySelector('.lightpool')?.remove()})
  }
  function flip(viewOnly=false){
    if(phase!=='cards'||flipped||!card)return
    const slot=op('flip')
    if(demo)progress.reveal(pool,tokenId)
    flipped=true
    slot.querySelector('.result').innerHTML=front(card)
    slot.classList.add('shown')
    showTags(slot.querySelector('.tags'),card.traits)
    slot.setAttribute('aria-label','Inspect '+card.name)
    if(demo){
      mergeAlbum()
      if(!albumIds.has(card.id))slot.classList.add('new')
      albumIds.add(card.id)
      write('demo-album',[...albumIds]);count()
    }
    if(!viewOnly){
      sounds.flip(card.kind)
      later(245,()=>{
        const r=slot.getBoundingClientRect()
        fx.burst(r.left+r.width*.5,r.top+r.height*.45,36,.73)
      })
      onReveal?.()
    }
    const complete=demo&&progress.count()===pools.length
    hint.innerHTML=icon('zoom')+'<span>Tap the card for details</span>'
    actions.innerHTML=demo?action('next',complete?'View Results':'Next Collection'):action('exit','Back to Draw')
    if(demo){
      const status=progress.count()+' / '+pools.length+' opened'
      hint.insertAdjacentHTML('afterbegin','<span class="tally">'+status+'</span>')
      if(complete)$('.return').replaceChildren()
    }
    spoken.textContent=card.category+', '+card.name+(demo?'. '+progress.count()+' of '+pools.length+' collections opened.':'')
  }
  function interact(e){
    const b=e.target.closest('button')
    if(!b||b.disabled||disposed)return
    const {op:which,id}=b.dataset
    sounds.ready()
    switch(which){
      case 'audio':audio=sounds.toggle();write('audio',audio);updatePrefs();break
      case 'light':day=!day;write('day-v3',day);updatePrefs();break
      case 'open':tear();break
      case 'flip':if(flipped)enlarge(card);else flip();break
      case 'reveal':flip();break
      case 'inspect':
      case 'pool':enter(Number(b.dataset.kind));break
      case 'next':if(demo&&phase==='cards'&&flipped)choosePool();break
      case 'visit':
        if(demo&&phase==='lobby'&&progress.count()===pools.length){
          const [character,house,farm]=pools.map(p=>progress.get(p.kind).id)
          location.assign('./farm.html?'+new URLSearchParams({farm,house,character}))
        }
        break
      case 'restart':if(demo&&phase==='lobby'&&progress.count()===pools.length){
        progress.reset();pool=null;tokenId=null;choosePool()
      }break
      case 'back':back();break
      case 'exit':exit();break
      case 'album':showAlbum();break
      case 'view':if(demo&&albumIds.has(+id)){
        cardFor(+id).then(card=>{if(card&&!disposed&&album.open&&!zoom.open)enlarge(card)})
      }break
      case 'retry':if(phase==='unavailable')displayMint();break
      case 'dismiss':b.closest('dialog').close();break
    }
  }
  on(root,'click',interact)
  if(demo)on(window,'keydown',e=>{
    if(e.key==='Escape'&&!album.open&&!zoom.open&&!e.repeat)back()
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
  $('.sky').innerHTML=Array.from({length:52},(_,i)=>
    '<i class="spark" style="left:'+(i*37%99)+'%;top:'+(i*73%94)+'%;--n:'+(3+i%5*2)+'px;animation-delay:-'+(i%17)*.32+'s"></i>').join('')
  updatePrefs()
  if(demo){mergeAlbum();choosePool()}
  else if(review)displayMint()
  else {cardFor(tokenId);spin(pool)}
  document.body.append(host)
  return dispose
}
