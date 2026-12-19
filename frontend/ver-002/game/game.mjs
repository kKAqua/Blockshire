import {title} from './title.mjs?v=market2'
import {discover} from './connect.mjs'
import {resources,connect} from './session.mjs'
import {capability} from './batch.mjs'
import {publishedDesign,watchDesign} from './design.mjs?v=2f4fe60e'
import {renderDraw} from './draw/index.mjs'
import {mountWorld} from './world/index.mjs'
import {node,button,units,heading,renderPanel} from './panels.mjs'
import {checkout,message,renderAdmission} from './checkout.mjs'
import {prepareStart} from '../onboarding.mjs'

const $=id=>document.getElementById(id)
const weather=['Clear','Rain','Thunderstorm','Snow']
const seasons=['Spring','Summer','Autumn','Winter']
const playText=$('play').querySelector('span')
const panel=$('panel')
const review=$('review')
let entries=[],assets,design,session,world,dispose,dialog,connecting=false,submitting=false,revision=0
let toastTimer,refreshing,clockBusy=false,waiting=0,lastClock=0,selectedWallet
function toast(text){
  clearTimeout(toastTimer)
  const el=$('toast')
  el.textContent=text
  el.hidden=false
  toastTimer=setTimeout(()=>el.hidden=true,5600)
}
function close(){
  dialog=null
  if(panel.open)panel.close()
  $('body').replaceChildren()
  if(!review.open)world?.focus()
}
function sheet(name){
  $('heading').textContent=name
  $('body').replaceChildren()
  const host=node($('body'),'div',null,'stack')
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  return host
}
function travel(id){
  if(world?.travel(id))close()
  else toast('This path is closed.')
}
function open(section,detail={}){
  if(!design||!session&&!['album','help'].includes(section))return
  const current=session
  const host=sheet(heading(section,detail,current?.state))
  dialog={section,detail}
  const valid=()=>current===session&&host.isConnected
  const ctx={...current,rows:design.rows,section,detail,open,close,travel,refresh,disconnect,
    send:plan=>valid()&&send(plan),perform,performMany}
  renderPanel(host,ctx).catch(error=>{
    if(!valid())return
    host.replaceChildren()
    node(host,'p',message(error),'warn')
    button(host,'Refresh',()=>current?refresh():open(section,detail))
  })
}
function disconnect(){
  revision++
  const old=session
  selectedWallet=session=null
  submitting=false
  refreshing=null
  $('sync').disabled=false
  old?.close()
  dispose?.()
  dispose=null
  world?.destroy()
  world=null
  close()
  if(review.open)review.close()
  for(const id of ['draw','admission','world'])$(id).replaceChildren()
  $('game').hidden=true
  $('splash').hidden=false
  $('play').disabled=false
  playText.textContent='Connect Wallet'
  $('user').textContent=''
  $('money').textContent=''
  $('toast').hidden=true
  lastClock=waiting=0
}
function showClock(s){
  const clock=$('clock').querySelector('span')
  if(!s.playing){clock.textContent=s.active?'Genesis':'BlockShire';return}
  const c=s.calendar,minute=Number(c.minuteOfDay),pad=x=>String(x).padStart(2,'0')
  clock.textContent=seasons[Number(c.season)]+' '+c.dayOfSeason+' · '+pad(Math.floor(minute/60))+':'+pad(minute%60)
  node(clock,'span',' · '+weather[s.weather],'subtime')
  $('clock').title='Year '+c.year+' · '+weather[s.weather]
}
function renderWorld(s){
  const [hero,house,region]=s.journey.draws.map(e=>Number(e.equipped))
  const options={hero,house,region,night:s.calendar.night,weather:['fair','rain','thunder','snow'][s.weather],
    plots:s.journey.garden.plots,pens:s.ranch.pens,follower:s.ranch.follower,
    project:design.project,cast:design.cast,art:design.art}
  if(world)world.update(options)
  else world=mountWorld($('world'),options,(action,detail)=>{
    if(action==='scene'){
      $('world').setAttribute('aria-label',detail.name)
      if(panel.open||review.open)(review.open?review:panel).focus()
    }else if(!panel.open&&!review.open&&session?.state.playing)open(action,detail)
  })
}
function render(){
  if(!session)return
  const {state:s,account}=session
  $('splash').hidden=true
  $('game').hidden=false
  $('money').textContent=units(s.balance)+' SEED'
  $('user').textContent=account.slice(0,5)+'…'+account.slice(-4)
  $('user').title='Account · '+account
  $('world').hidden=$('dock').hidden=!s.playing
  $('draw').hidden=!s.active||s.playing
  $('admission').hidden=s.active
  showClock(s)
  if($('draw').hidden&&dispose){dispose();dispose=null}
  if(!s.playing&&world){world.destroy();world=null}
  if(!s.active)renderAdmission($('admission'),session,design.rows,send,refresh)
  else if(!s.playing)dispose=renderDraw($('draw'),{account,state:s,rows:design.rows,perform,performMany,refresh})
  else renderWorld(s)
}
async function refresh(force=false){
  const c=session
  if(!c||(!force&&submitting))return
  if(refreshing&&!force)return refreshing
  const ticket=++revision
  $('sync').disabled=true
  refreshing=(async()=>{
    try{
      const next=await c.reload()
      if(c!==session||ticket!==revision)return
      const entering=next.playing&&!c.state.playing
      c.state=next
      render()
      if(entering)close()
      else if(dialog&&panel.open)open(dialog.section,dialog.detail)
      lastClock=waiting=Date.now()
    }catch(e){
      if(c===session&&ticket===revision)toast(message(e))
    }finally{
      if(ticket===revision){refreshing=null;$('sync').disabled=false}
    }
  })()
  return refreshing
}
async function send(plan){
  if(submitting||!session)return false
  submitting=true
  const c=session
  try{
    const ok=await checkout(c,plan,()=>refresh(true),()=>session===c)
    if(ok&&c===session&&c.mode==='ready'&&selectedWallet)c.mode=await capability(selectedWallet,c.account)
    return ok
  }catch(e){
    if(session===c){if(review.open)review.close();toast(message(e))}
    return false
  }finally{
    if(session===c){
      submitting=false
      if(!panel.open)world?.focus()
    }
  }
}
async function performMany(entries){
  const c=session
  if(!c||submitting||!entries.length)return
  const solo=entries.length===1,draw=entries[0].action==='draw'
  try{
    await c.identity()
    const steps=await Promise.all(entries.map(e=>prepareStart(e,c.c,c.a,c.account)))
    if(c!==session)return
    return await send({title:solo?entries[0].heading:draw?'Draw together':'Equip together',
      summary:solo?entries[0].summary:draw?'Use one free draw in each selected collection. Open the packs after your cards arrive.':'Equip these cards on your homestead. They stay in your wallet.',steps})
  }catch(e){if(c===session)toast(message(e))}
}
const perform=e=>performMany([e])
async function start(entry){
  if(connecting||session||!assets)return
  connecting=true
  close()
  $('play').disabled=true
  const report=value=>{playText.textContent=value}
  report('Check your wallet…')
  try{
    const connected=await connect(entry.provider,assets,report,()=>{
      disconnect()
      toast('Wallet changed. Connect again to load your account.')
    })
    session=connected
    selectedWallet=entry.provider
    lastClock=waiting=Date.now()
    render()
    if(session.pending())await send()
  }catch(error){
    disconnect()
    const host=sheet('Connect wallet')
    node(host,'p',message(error),'warn')
    button(host,'Try again',()=>start(entry))
    button(host,'Back',close,'secondary')
  }finally{connecting=false}
}
const scan=discover(window,list=>{entries=list})
function select(){
  if(connecting||session)return
  scan()
  if(entries.length===1)return start(entries[0])
  const host=sheet('Connect wallet')
  if(entries.length){
    node(host,'p','Choose your Base Sepolia wallet.','muted')
    for(const e of entries)button(host,e.name,()=>start(e))
  }else{
    const url=new URL('./',location.href).href
    node(host,'p','Open this page in Chrome with a wallet extension, or paste the link into the browser inside your wallet.')
    node(host,'code',url)
    button(host,'Copy game link',async e=>{
      const el=e.currentTarget
      try{await navigator.clipboard.writeText(url);el.textContent='Copied'}catch{el.textContent='Select the link above to copy it'}
    })
    button(host,'Check again',select,'secondary')
  }
}
async function tick(){
  const c=session
  if(!c||document.hidden||panel.open||review.open||refreshing||clockBusy||submitting)return
  const s=c.state,now=Date.now()
  if(!s.playing){
    if(s.journey.draws?.some(e=>e.state===2)&&now-waiting>=9000){
      waiting=now
      await refresh()
    }
    return
  }
  if(now-lastClock<14000)return
  lastClock=now
  clockBusy=true
  try{
    const farm=s.journey.draws[2].equipped
    const [cal,w]=await c.c.Homestead.worldAt(farm,await c.c.Homestead.gameTick())
    if(c!==session||s!==c.state||submitting||refreshing||panel.open)return
    if(cal.dayIndex!==s.calendar.dayIndex)return await refresh()
    s.calendar=cal
    s.weather=Number(w)
    showClock(s)
    world?.update({night:cal.night,weather:['fair','rain','thunder','snow'][s.weather]})
  }catch{if(c===session)toast('Time sync paused. Refresh to reconnect.')}
  finally{clockBusy=false}
}
$('sync').onclick=()=>refresh()
$('dismiss').onclick=close
panel.oncancel=e=>{e.preventDefault();close()}
for(const el of document.querySelectorAll('[data-open]'))el.onclick=()=>{if(!review.open&&!connecting)open(el.dataset.open)}
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Full screen is unavailable in this browser.')}
}
title()
async function boot(){
  $('play').disabled=true
  try{
    assets=await resources()
    design=publishedDesign(assets.data.rows)
    watchDesign(assets.data.rows,next=>{
      design=next
      if(!submitting)render()
      if(dialog?.section==='album'&&panel.open)open('album',dialog.detail)
    })
    playText.textContent='Connect Wallet'
    $('play').onclick=select
    setInterval(tick,3000)
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void tick()})
  }catch(e){
    playText.textContent='Reload game'
    $('play').onclick=()=>location.reload()
    toast(message(e))
  }
  $('play').disabled=false
}
void boot()
