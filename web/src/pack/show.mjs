import { lettering } from '../title.mjs'
import { catalog } from './catalog.mjs'
import { shell, booster, deal, front, icon, action } from './markup.mjs'
import { soundBank, sparkles, tilt, flatten } from './effects.mjs'

const prefs='blockshire:pack-ui:v1:'
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(prefs+key))??fallback}catch{return fallback}
}
function write(key,value){
  try{localStorage.setItem(prefs+key,JSON.stringify(value))}catch{ /* storage is optional */ }
}
const css=new URL('./pack.css',import.meta.url).href
const loadCards=ids=>{
  if(!Array.isArray(ids)||![1,3].includes(ids.length)||ids.some(id=>!catalog.has(id)))throw Error('无效卡包')
  return ids.map(id=>catalog.get(id))
}

// Single confirmed result in the game. Only the standalone demo supplies nextDemo.
export function openPack({ids,onReveal,onExit,nextDemo}){
  let cards=loadCards(ids)
  const demo=typeof nextDemo==='function'
  const host=document.createElement('div'), root=host.attachShadow({mode:'open'})
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const controller=new AbortController(), timeouts=new Set()
  let disposed=false, round=0, phase, flipped, drag, auto=false
  let audio=read('audio',true), day=read('day',false)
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
  root.innerHTML='<link rel="stylesheet" href="'+css+'"><'+wrap+' class="stage" aria-label="创世抽卡" style="visibility:hidden">'+shell(demo)+'</'+wrap+'>'
  const stage=$('.stage'), scene=$('.scene'), main=$('main'), album=$('.album'), zoom=$('.zoom')
  const hint=$('.hint'), actions=$('.actions'), spoken=$('.spoken')
  const fx=sparkles($('.fx'),reduced)
  function dispose(){
    if(disposed)return
    disposed=true
    controller.abort()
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
    root.textContent='卡包未能加载，请刷新后重试。'
  })
  if(!demo)on(stage,'cancel',e=>{e.preventDefault();exit()})
  function updatePrefs(){
    scene.classList.toggle('day',day)
    for(const [el,symbol,text] of [[op('light'),day?'moon':'sun',day?'切换夜景':'切换日景'],[op('audio'),audio?'sound':'mute',audio?'关闭音效':'开启音效']]){
      el.innerHTML=icon(symbol)
      el.title=text;el.setAttribute('aria-label',text)
    }
  }
  function count(){
    if(!demo)return
    const label=albumIds.size+' / '+catalog.size
    $('.album-btn b').textContent=label
    op('album').setAttribute('aria-label','图鉴 '+label)
  }
  function mergeAlbum(){
    const records=read('demo-album',[])
    if(Array.isArray(records))for(const id of records)if(catalog.has(id))albumIds.add(id)
    count()
  }
  if(demo)on(window,'storage',e=>{if(e.key===prefs+'demo-album')mergeAlbum()})
  function showAlbum(){
    mergeAlbum()
    album.innerHTML='<div class="album-head">'+icon('book')+'<h2>创世图鉴</h2><b>'+albumIds.size+' / '+catalog.size+'</b>'+
      '<button class="control" data-op="dismiss" aria-label="关闭图鉴">'+icon('close')+'</button></div>'+
      '<p>本机试玩记录，不代表钱包持有。</p><div class="collection">'+
      Array.from(catalog.values(),c=>{
        const found=albumIds.has(c.id)
        return '<button data-op="view" data-id="'+c.id+'" '+(found?'':'disabled')+'>'+
          (found?'<img src="'+c.url+'" alt="">':'<span>?</span>')+'<small>'+(found?c.name:c.category+' #'+c.id)+'</small></button>'
      }).join('')+'</div>'
    album.showModal()
  }
  function enlarge(card){
    zoom.innerHTML='<button class="control" data-op="dismiss" aria-label="关闭详情">'+icon('close')+'</button>'+
      '<div class="bigcard k'+card.kind+'"><div class="tiltable">'+front(card)+'</div></div>'+
      '<p>移动或拖动卡面查看闪光</p>'
    zoom.showModal()
  }
  function pack(){
    round++;phase='sealed';flipped=new Set();drag=null;auto=false
    spoken.textContent=''
    scene.dataset.phase=phase
    main.innerHTML=booster(cards.length)
    main.querySelectorAll('canvas').forEach(lettering)
    hint.innerHTML=icon('hand')+'<span>沿虚线横向滑动，撕开卡包</span>'
    actions.innerHTML=action('open','一键拆包')
    cards.forEach(c=>{const pic=new Image();pic.src=c.url})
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
    phase='opening'
    drag=null
    const body=$('.booster')
    body.classList.remove('held')
    flatten(body)
    const r=body.getBoundingClientRect()
    body.style.setProperty('--cut','100%')
    body.style.setProperty('--lift','22deg')
    scene.dataset.phase=phase
    hint.textContent=''
    actions.replaceChildren()
    sounds.tear()
    later(140,()=>fx.burst(r.left+r.width/2,r.top+r.height*.17,105,1.18))
    later(450,()=>{
      phase='cards'
      scene.dataset.phase=phase
      main.insertAdjacentHTML('beforeend',deal(cards))
      refresh()
      if(!album.open)op('flip').focus({preventScroll:true})
      later(510,()=>{main.querySelector('.float')?.remove();main.querySelector('.lightpool')?.remove()})
    })
  }
  function refresh(){
    const left=cards.length-flipped.size
    if(left){
      hint.innerHTML=icon('hand')+'<span>点击卡牌翻开'+(demo?'　'+flipped.size+' / '+cards.length:'')+'</span>'
      actions.innerHTML=action('all',demo?'一键全翻':'翻开卡牌')
      op('all').disabled=auto
    }else{
      hint.innerHTML=icon('zoom')+'<span>点击卡牌放大查看</span>'
      actions.innerHTML=demo?action('more','再拆一包'):action('exit','返回抽卡')
      spoken.textContent='卡牌已揭晓，'+cards.map(c=>c.name).join('、')
    }
  }
  function flip(index){
    if(phase!=='cards'||flipped.has(index))return
    const card=cards[index]
    const slot=main.querySelector('[data-index="'+index+'"]')
    flipped.add(index)
    slot.querySelector('.result').innerHTML=front(card)
    slot.classList.add('shown')
    slot.setAttribute('aria-label','放大查看 '+card.name)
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
    spoken.textContent=card.category+'，'+card.name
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
      case 'light':day=!day;write('day',day);updatePrefs();break
      case 'open':tear();break
      case 'flip':if(flipped.has(+index))enlarge(cards[+index]);else flip(+index);break
      case 'all':revealAll();break
      case 'more':if(demo){cards=loadCards(nextDemo());pack();op('open').focus({preventScroll:true})}break
      case 'exit':exit();break
      case 'album':showAlbum();break
      case 'view':if(albumIds.has(+id))enlarge(catalog.get(+id));break
      case 'dismiss':b.closest('dialog').close();break
    }
  }
  on(root,'click',interact)
  for(const d of [album,zoom])on(d,'click',e=>{
    if(e.target!==d)return
    const r=d.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
  })
  if(!reduced){
    on(root,'pointermove',e=>{
      const box=e.target.closest('.slot,.bigcard')
      if(box)tilt(box,e,box.classList.contains('bigcard')?21:11)
    })
    on(root,'pointerout',e=>{
      const box=e.target.closest('.slot,.bigcard')
      if(box&&!box.contains(e.relatedTarget))flatten(box)
    })
  }
  $('.sky').innerHTML=Array.from({length:52},(_,i)=>
    '<i class="spark" style="left:'+(i*37%99)+'%;top:'+(i*73%94)+'%;--n:'+(3+i%5*2)+'px;animation-delay:-'+(i%17)*.32+'s"></i>').join('')
  lettering($('.brand-area canvas'))
  updatePrefs()
  if(demo)mergeAlbum()
  pack()
  document.body.append(host)
  return dispose
}
