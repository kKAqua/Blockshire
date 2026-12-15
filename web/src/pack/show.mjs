import { paint } from './foil.mjs'
import { wheel } from './wheel.mjs'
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
function validateIds(ids,count){
  if(!Array.isArray(ids)||ids.length!==count||ids.some(id=>!catalog.has(id)))throw Error('Invalid pack')
  return ids.slice()
}

// Only the standalone demo supplies nextDemo. Neither interface can change a mint.
export function openPack({ids,onReveal,onExit,nextDemo,loadMetadata}){
  const demo=typeof nextDemo==='function'
  let tokens=demo?[]:validateIds(ids,1),cards=[]
  let pool=demo?null:catalog.get(tokens[0]).kind,stopWheel
  const host=document.createElement('div'), root=host.attachShadow({mode:'open'})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const controller=new AbortController(), timeouts=new Set()
  let disposed=false, round=0, phase, flipped, drag, auto=false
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
  if(demo)on(window,'storage',e=>{if(e.key===prefs+'demo-album')mergeAlbum()})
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
    if(!detail&&traits.length>2){
      const compact=document.createElement('span')
      compact.className='tag compact-count'
      compact.textContent='+'+(traits.length-2)
      el.append(compact)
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
      '<button class="go-back" data-op="back">'+icon('return')+(name==='sealed'?'Back to packs':'Change collection')+'</button>':''
  }
  function reset(name){
    stopWheel?.()
    stopWheel=null
    round++;drag=null;auto=false;flipped=new Set()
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
    $('.heading').innerHTML=heading('Choose a Collection')
    main.innerHTML=lobby()
    paint(main)
    if(pool!==null)main.querySelector('[data-kind="'+pool+'"]').focus({preventScroll:true})
    hint.innerHTML=icon('hand')+'<span>Select a pack to enter</span>'
    cards=[]
  }
  function spin(kind){
    pool=kind
    reset('wheel')
    $('.heading').innerHTML=heading(pools[kind].name)
    hint.innerHTML=icon('swipe')+'<span>Swipe to rotate. Tap a pack to select it.</span>'
    spoken.textContent=pools[kind].name+'. Use the left and right arrow keys to pick a pack, then press Enter.'
    stopWheel=wheel({main,pool,actions,reduced,tick:sounds.tick,blocked:()=>album.open||zoom.open,
      select:from=>{
        if(phase!=='wheel')return
        if(demo){
          tokens=validateIds(nextDemo(pool),3)
          if(tokens.some(id=>catalog.get(id).kind!==pool))throw Error('Wrong collection')
        }
        sounds.ready();sounds.pick()
        pack(from)
      }})
  }
  function back(){
    if(!demo||phase==='opening'||phase==='lobby')return
    if(phase==='sealed')spin(pool)
    else choosePool()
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
    tokens.forEach(cardFor)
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
    const matched=await Promise.all(tokens.map(cardFor))
    if(disposed||token!==round||phase!=='resolving')return
    if(matched.some(c=>!c)){
      setPhase('unavailable')
      main.replaceChildren()
      for(const id of tokens)metadata.delete(id)
      main.innerHTML='<div class="unavailable">'+icon('book')+'<h2>Card details unavailable</h2><p>Token #'+tokens.join(', #')+'</p></div>'
      hint.textContent='Retry to load the same token.'
      actions.innerHTML=action('retry','Retry')
      return
    }
    cards=matched
    setPhase('cards')
    main.insertAdjacentHTML('beforeend',deal(cards))
    refresh()
    if(!album.open)op('flip').focus({preventScroll:true})
    later(510,()=>{main.querySelector('.float')?.remove();main.querySelector('.lightpool')?.remove()})
  }
  function refresh(){
    const left=cards.length-flipped.size
    if(left){
      hint.innerHTML=icon('hand')+'<span>Tap a card to reveal it'+(demo?'  '+flipped.size+' / '+cards.length:'')+'</span>'
      actions.innerHTML=action('all',demo?'Reveal All':'Reveal Card')
      op('all').disabled=auto
    }else{
      hint.innerHTML=icon('zoom')+'<span>Tap a card for details</span>'
      actions.innerHTML=demo?action('more','Pick Another Pack'):action('exit','Back to Draw')
      spoken.textContent='Cards revealed. '+cards.map(c=>c.name).join(', ')
    }
  }
  function flip(index){
    if(phase!=='cards'||flipped.has(index))return
    const card=cards[index]
    const slot=main.querySelector('[data-index="'+index+'"]')
    flipped.add(index)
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
    sounds.flip(card.kind)
    later(245,()=>{
      const r=slot.getBoundingClientRect()
      fx.burst(r.left+r.width*.5,r.top+r.height*.45,36,.73)
    })
    spoken.textContent=card.category+', '+card.name
    if(flipped.size===cards.length){
      onReveal?.()
      auto=false
    }
    refresh()
  }
  function revealAll(){
    if(auto||phase!=='cards')return
    auto=true
    let offset=0
    cards.forEach((_,i)=>{if(!flipped.has(i))later(215*offset++,()=>flip(i))})
  }
  function interact(e){
    const b=e.target.closest('button')
    if(!b||b.disabled||disposed)return
    const {op:which,index,id}=b.dataset
    sounds.ready()
    switch(which){
      case 'audio':audio=sounds.toggle();write('audio',audio);updatePrefs();break
      case 'light':day=!day;write('day-v3',day);updatePrefs();break
      case 'open':tear();break
      case 'flip':if(flipped.has(+index))enlarge(cards[+index]);else flip(+index);break
      case 'all':revealAll();break
      case 'pool':if(demo&&phase==='lobby'){sounds.tick(5);spin(Number(b.dataset.kind))}break
      case 'more':if(demo)spin(pool);break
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
  else {tokens.forEach(cardFor);spin(pool)}
  document.body.append(host)
  return dispose
}
