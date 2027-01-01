// Only the bundled 005 directory can select an entry point. No project data,
// shared link parameters, preview layout or scene gates enter the player URL.
import {groups} from './plaza-directory.mjs?v=cdb7a574ace7'

const route=/^(?:plaza=1(?:&spot=(?:stalls|trade|camp|news|bridge|(?:inside|upper)-(?:tavern|forge|tailor|furnisher|fishery)))?|trail=[012]&(?:house=[012]|district=ranch)|interior=(?:0-0|1-[0-2]|2-[0-4])|(?:entry|draw)=1)$/
function node(parent,tag,text,id){
  const element=document.createElement(tag)
  if(id)element.id=id
  if(text)element.textContent=text
  if(tag==='button')element.type='button'
  parent.append(element)
  return element
}

export function installSceneAtlas({runtime,notify}){
  const opener=document.getElementById('openAtlas')
  if(!opener||document.getElementById('sceneAtlas'))return
  const player=new URL('ver-005/play/editor.html',runtime)
  if(!/^https?:$/.test(player.protocol)||player.origin!==location.origin||!player.pathname.endsWith('/ver-005/play/editor.html'))return
  const dialog=node(document.body,'dialog',null,'sceneAtlas')
  dialog.setAttribute('aria-labelledby','atlasTitle')
  const bar=node(dialog,'div',null,'atlasBar')
  node(bar,'strong','实景预览','atlasTitle')
  const choose=node(bar,'select',null,'atlasChoice')
  choose.setAttribute('aria-label','选择 005 实景')
  const prev=node(bar,'button','‹','atlasPrev'),next=node(bar,'button','›','atlasNext')
  prev.setAttribute('aria-label','上一个地点')
  next.setAttribute('aria-label','下一个地点')
  const close=node(bar,'button','返回编辑','atlasClose')
  const body=node(dialog,'div',null,'atlasBody')
  const list=node(body,'div',null,'atlasList')
  const view=node(body,'div',null,'atlasView')
  const footer=node(dialog,'div',null,'atlasFooter')
  node(footer,'span','005 · 无钱包')
  const status=node(footer,'span',null,'atlasStatus')
  status.setAttribute('role','status')

  const destinations=new Map(),buttons=new Map()
  for(const [group,items] of groups){
    const set=node(choose,'optgroup')
    set.label=group
    node(list,'h3',group)
    for(const [id,label,params] of items){
      if(id!=='layout'&&!route.test(params))continue
      const title=id==='layout'?'返回广场布置':id==='entry'?'入场欢迎页 · 模拟':id==='draw'?'创世抽卡 · 模拟':label
      destinations.set(id,{title,params})
      node(set,'option',title).value=id
      const button=node(list,'button',title)
      button.dataset.place=id
      button.onclick=()=>openPlace(id)
      buttons.set(id,button)
    }
  }
  const places=[...destinations.keys()].filter(id=>id!=='layout')
  let current='market',timer
  function clear(){
    clearTimeout(timer)
    // Destroy the old practice session on a switch or dismissal. Never reuse
    // the plaza's live #game or its messages.
    view.replaceChildren()
  }
  function dismiss(){
    clear()
    dialog.close()
  }
  function openPlace(id){
    const place=destinations.get(id)
    if(!place||!dialog.open)return
    if(id==='layout'){
      const select=document.getElementById('sceneChoice')
      dismiss()
      if(select&&!select.disabled){
        select.value=''
        select.dispatchEvent(new Event('change',{bubbles:true}))
      }else notify('请先退出试玩，再返回广场布置。')
      return
    }
    clear()
    current=id
    choose.value=id
    const number=places.indexOf(id)+1
    for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===id))
    buttons.get(id).scrollIntoView({block:'nearest'})
    const url=new URL(player)
    url.search=place.params
    url.searchParams.set('atlas','1')
    const frame=document.createElement('iframe')
    frame.id='atlasFrame'
    frame.title=place.title+' · 005 无钱包实景预览'
    frame.referrerPolicy='no-referrer'
    frame.setAttribute('credentialless','')
    status.textContent='正在载入 '+place.title+'…'
    frame.addEventListener('load',()=>{
      if(!frame.isConnected)return
      let tries=0
      function ready(){
        if(!frame.isConnected)return
        const doc=frame.contentDocument
        const readySelector=id==='entry'?'#splash:not([hidden]) #play:not([disabled])':
          id==='draw'?'#draw:not([hidden])':'#world iframe'
        if(doc?.getElementById('network')?.textContent.includes('No wallet')&&doc.querySelector(readySelector)){
          status.textContent=number+' / '+places.length+' · 试玩不改编辑草稿'
          return
        }
        if(++tries>150){
          status.textContent='未能确认载入，请重新选择此地点'
          return
        }
        timer=setTimeout(ready,200)
      }
      ready()
    },{once:true})
    frame.src=url.href
    view.append(frame)
  }
  const step=d=>openPlace(places[(places.indexOf(current)+d+places.length)%places.length])
  prev.onclick=()=>step(-1)
  next.onclick=()=>step(1)
  choose.onchange=()=>openPlace(choose.value)
  close.onclick=dismiss
  dialog.addEventListener('close',()=>{if(!dialog.open)clear()})
  opener.onclick=()=>{
    if(dialog.open)return
    dialog.showModal()
    openPlace(current)
    choose.focus()
  }
  opener.disabled=false
}
