import * as talents from '../../ver-004/talents.mjs?v=2275c372c082cc6d'
import {formatEther} from '../../ver-004/ethers.min.js'
import {clockLabels,readClock} from '../../ver-004/play/clock.mjs?v=2275c372c082cc6d'
import {title} from '../../ver-004/play/title.mjs?v=2275c372c082cc6d'
import {discover} from '../../ver-004/play/connect.mjs?v=2275c372c082cc6d'
import {readFailure} from '../../ver-004/play/wallet-reads.mjs?v=2275c372c082cc6d'
import {activity,renderJournal} from '../../ver-004/play/journal.mjs?v=2275c372c082cc6d'
import {resources,connect,practiceOnly,editorMode} from '../../ver-004/play/editor-session.mjs?v=4234c61ac85e172a'
import {capability} from '../../ver-004/play/batch.mjs?v=2275c372c082cc6d'
import {publishedDesign,watchDesign,readDesign} from '../../ver-004/play/design.mjs?v=2275c372c082cc6d'
import {renderDraw,unopenedBundle} from '../../ver-004/play/draw/starter-index.mjs?v=bundle1'
import {weatherIcon} from '../../ver-004/play/forecast.mjs?v=2275c372c082cc6d'
import {mountWorld} from '../../ver-004/play/world/index.mjs?v=2275c372c082cc6d'
import {node,button,units,heading,renderPanel} from '../../ver-004/play/editor-panels.mjs?v=petguide1'
import {checkout,message,renderAdmission} from '../../ver-004/play/checkout.mjs?v=2275c372c082cc6d'
import {rehearseOffer} from '../../ver-004/play/admission.mjs?v=2275c372c082cc6d'
import {prepareStart} from '../../ver-004/onboarding.mjs?v=2275c372c082cc6d'
import {repeatOperation} from '../../ver-004/play/repeat.mjs?v=2275c372c082cc6d'

const $=id=>document.getElementById(id)
const weather=['Clear','Rain','Thunderstorm','Snow']
const seasons=['Spring','Summer','Autumn','Winter']
const playText=$('play').querySelector('span')
const panel=$('panel')
const review=$('review')
let packs=false,lesson,editorVisible=true
if(editorMode)window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||parent===window)return
  if(e.data?.type==='blockshire:editor:visibility'&&typeof e.data.visible==='boolean'){
    editorVisible=e.data.visible
    lesson?.visible(editorVisible)
  }
})
let entries=[],assets,design,session,world,dispose,dialog,connecting=false,submitting=false,revision=0
let sceneKind,toastTimer,refreshing,clockBusy=false,waiting=0,lastClock=0,selectedWallet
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
  lesson?.focus()
}
function sheet(name,section=""){
  panel.dataset.section=section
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
  if(lesson)return lesson.open(section,detail)
  if(!design||!session&&!['album','help'].includes(section))return
  if(['well','plot'].includes(section)&&(detail.site!=='farm'||sceneKind!=='farm'))return
  const current=session
  const host=sheet(section==='journal'?'Farm journal':heading(section,detail,current?.state),section)
  if(section==='journal'){
    if(!current?.state.playing)return close()
    dialog={section,detail}
    const s=current.state
    return renderJournal(host,{plots:s.journey.garden.plots,pens:s.ranch.pens,site:sceneKind,
      rain:[1,2].includes((s.live||s).weather),rows:design.rows,open,travel,refresh:()=>refresh()})
  }
  const page=dialog={section,detail}
  const valid=()=>current===session&&dialog===page&&host.isConnected
  const ctx={...current,practice:practiceOnly,editorMode,talents,formatEther,rows:design.rows,sceneKind,art:design.art,section,detail,open,close,travel,refresh,disconnect,
    onBack:fn=>{if(valid())page.onBack=fn},
    onClock:fn=>{if(valid())page.onClock=fn},
    openPacks:()=>valid()&&setPacks(true),repeatPack:pool=>valid()&&repeatPack(pool),
    send:plan=>valid()&&send(plan),perform,performMany}
  renderPanel(host,ctx).catch(error=>{
    if(!valid())return
    host.replaceChildren()
    node(host,'p',message(error),'warn')
    button(host,'Refresh',()=>current?refresh():open(section,detail))
  })
}
function setPacks(value){
  if(submitting||!session?.state.active)return
  close()
  packs=value
  dispose?.()
  dispose=null
  render()
}

async function repeatPack(pool){
  const current=session
  if(submitting||!current?.state.active)return
  const op=repeatOperation(current.state,pool)
  if(!op)return
  const validate=()=>prepareStart(op,current.c,current.a,current.account)
  try{
    const step=await validate()
    if(session!==current||submitting||dialog?.section!=='profile')return
    const ok=await send({title:op.heading,summary:op.summary,steps:[step],validate})
    if(ok&&session===current)setPacks(true)
  }catch(e){if(current===session)toast(message(e))}
}
function disconnect(){
  packs=false
  revision++
  const old=session
  sceneKind=selectedWallet=session=null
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
  const control=$('clock'),pic=control.querySelector('img')
  control.disabled=!s.playing
  if(!s.playing){
    clock.textContent=s.active?'Genesis':'BlockShire'
    control.title=''
    pic.src='../../art/items/crops/sprout.png'
    return
  }
  const frame=s.live||s
  const src=weatherIcon(frame.weather,frame.calendar.night)
  if(pic.src!==src)pic.src=src
  const c=frame.calendar,minute=Number(c.minuteOfDay),pad=x=>String(x).padStart(2,'0')
  clock.textContent=seasons[Number(c.season)]+' '+c.dayOfSeason+' · '+pad(Math.floor(minute/60))+':'+pad(minute%60)
  node(clock,'span',' · '+weather[frame.weather],'subtime')
  const labels=clockLabels(frame)
  const line=node(clock,'span',null,'clock-progress')
  node(line,'span',labels.day,'day-ticks')
  node(line,'span',labels.chain,'base-height')
  control.title='Weather forecast · Year '+c.year+' · '+weather[frame.weather]+' · '+s.speed+'× speed · 900 ticks per day · '+labels.chain
}
function renderWorld(s){
  const stats=activity(s.journey.garden.plots,s.ranch.pens)
  journalBadge(stats)
  const [hero,house,region]=s.journey.draws.map(e=>Number(e.equipped))
  const frame=s.live||s
  const options={hero,house,region,night:frame.calendar.night,weather:['fair','rain','thunder','snow'][frame.weather],
    plots:s.journey.garden.plots,hasSickle:s.items[6]>0n,pens:s.ranch.pens,follower:s.ranch.follower,
    project:design.project,cast:design.cast,art:design.art}
  if(world)world.update(options)
  else world=mountWorld($('world'),options,(action,detail)=>{
    if(action==='scene'){
      sceneKind=detail.kind
      $('world').setAttribute('aria-label',detail.name)
      if(panel.open||review.open)(review.open?review:panel).focus()
    }else if(!panel.open&&!review.open&&session?.state.playing)open(action,{...detail,site:sceneKind})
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
  if(!s.playing)packs=false
  $('world').hidden=$('dock').hidden=!s.playing||packs
  $('draw').hidden=!s.active||s.playing&&!packs
  $('admission').hidden=s.active
  showClock(s)
  if($('draw').hidden&&dispose){dispose();dispose=null}
  if((!s.playing||packs)&&world){world.destroy();world=null;sceneKind=null}
  if(!s.active)renderAdmission($('admission'),session,send,refresh)
  else if(!s.playing||packs)dispose=renderDraw($('draw'),{
    bundle:session.c.Genesis.interface?.hasFunction('drawGenesisBundle(uint8)'),
    onEnter:()=>setPacks(false),
    account,state:s,c:session.c,a:session.a,talents,formatEther,rows:design.rows,perform,performMany,refresh,project:design.project,art:design.art,
    openMarket:()=>open('market'),openProfile:()=>open('profile'),
    onExit:s.playing?()=>setPacks(false):undefined
  })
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
      if(entering&&unopenedBundle(c.account,next.journey.draws))packs=true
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
    if(solo&&entries[0].action==='bundle'){
      const intent=entries[0]
      const validate=()=>prepareStart(intent,c.c,c.a,c.account)
      const step=await validate()
      if(session!==c)return
      return await send({title:intent.heading,summary:intent.summary,steps:[step],validate})
    }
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
    packs=connected.state.playing&&unopenedBundle(connected.account,connected.state.journey.draws)
    selectedWallet=entry.provider
    lastClock=waiting=Date.now()
    render()
    if(session.pending())await send()
  }catch(error){
    disconnect()
    const host=sheet('Connect wallet')
    const busy=readFailure(error)==='temporary'
    node(host,'p',busy?'Base Sepolia is slow to respond. No new transaction was sent. Wait a moment and reconnect.':message(error),'warn')
    if(![4001,4902,-32002].includes(Number(error?.code)))button(host,'Reconnect',()=>start(entry))
    button(host,'Back',close,'secondary')
  }finally{connecting=false}
}
const scan=practiceOnly?null:discover(window,list=>{entries=list})
function journalBadge(stats){
  const link=document.querySelector('[data-open="journal"]')
  const count=stats.harvested+stats.produce+stats.lost+stats.feeding
  if(count)link.dataset.work=count
  else delete link.dataset.work
  link.title='Farm journal · '+stats.open+(stats.open===1?' plot':' plots')+' · '+stats.built+(stats.built===1?' pen':' pens')
}
function menuArt(){
  if(editorMode)playText.textContent=({draw:'Genesis Draw',entry:'Try activation'})[design.selection.scene]||'Play scene'
  for(const el of document.querySelectorAll('img[data-art]')){
    const pic=design.rows.find(r=>Number(r.id)===Number(el.dataset.art))
    if(pic?.image)el.src=pic.image
  }
}
function tryActivation(){
  if(!editorMode||lesson||!design||connecting)return
  const ids=['splash','game','admission','hud','dock','world','draw']
  const previous=ids.map(id=>$(id).hidden)
  const leave=()=>{
    ids.forEach((id,i)=>$(id).hidden=previous[i])
    $('admission').replaceChildren()
    lesson=null
    $('play').focus()
  }
  rehearseOffer($('admission'),()=>{
    if(!editorVisible)return
    leave()
    void enterPractice(true)
  },leave)
  for(const id of ids)$(id).hidden=id!=='game'&&id!=='admission'
  lesson={visible(){},art(){},open(section){if(section==='exit')leave()}}
}
async function enterPractice(afterOffer=false){
  if(!practiceOnly||lesson||!design||connecting)return
  connecting=true
  $('play').disabled=true
  try{
    const {startPractice}=await import('./training.mjs?v=trail1')
    const leave=()=>{lesson=null;close();$('play').focus()}
    const enter=selection=>{
      lesson=startPractice({design:selection?{...design,selection}:design,editorMode,editorVisible,
        sheet,close,toast,journalBadge,back:fn=>{dialog={onBack:fn}},leave})
    }
    if(editorMode&&(afterOffer||design.selection.scene==='draw')){
      const {startEditorDraw}=await import('../../ver-004/play/editor-draw.mjs?v=bundle1')
      lesson=startEditorDraw({design,enter,leave,editorVisible})
    }else enter()
  }catch(e){toast('Could not open the practice farm. Reload the game and try again.')}
  finally{connecting=false;$('play').disabled=false}
}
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
  if(!c||document.hidden||review.open||refreshing||clockBusy||submitting)return
  const s=c.state,now=Date.now()
  if(!s.playing||packs){
    if(!panel.open&&s.journey.draws?.some(e=>e.state===2)&&now-waiting>=(s.journey.draws.some(e=>e.bundled&&e.state===2)?3500:9000)){
      waiting=now
      await refresh()
    }
    return
  }
  if(now-lastClock<1750)return
  lastClock=now
  clockBusy=true
  try{
    const frame=await readClock(c,s)
    if(c!==session||s!==c.state||submitting||refreshing)return
    if(frame?.changed){await refresh();return}
    if(frame){
      s.live=frame
      showClock(s)
      world?.update({night:frame.calendar.night,weather:['fair','rain','thunder','snow'][frame.weather]})
    }
    const live=s.live||s
    if(live.calendar.dayIndex!==s.calendar.dayIndex&&
      (!panel.open||['pen','tasks','npc','journal'].includes(dialog?.section)||dialog?.section==='plot'&&s.journey.garden.plots[dialog.detail.plot]?.used)){
      await refresh()
    }else if(frame)dialog?.onClock?.(frame)
  }catch{
    if(c===session){
      lastClock=Date.now()+10000
      toast('Time sync paused. Refresh to reconnect.')
    }
  }
  finally{clockBusy=false}
}
$('sync').onclick=()=>refresh()
$('dismiss').onclick=close
panel.oncancel=e=>{e.preventDefault();if(dialog?.onBack)dialog.onBack();else close()}
for(const el of document.querySelectorAll('[data-open]'))el.onclick=()=>{if(!review.open&&!connecting)open(el.dataset.open)}
$('full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{toast('Full screen is unavailable in this browser.')}
}
title()
const visit=new URLSearchParams(location.search).get('trail')
function trailDesign(d){
  if(!/^[012]$/.test(visit))return d
  const region=Number(visit)
  return {...d,selection:{...d.selection,scene:'farm',region}}
}
async function boot(){
  $('play').disabled=true
  try{
    assets=await resources()
    design=editorMode?await readDesign(assets.data.rows):publishedDesign(assets.data.rows)
    design=trailDesign(design)
    menuArt()
    if(editorMode)watchDesign(assets.data.rows,next=>{
      design=next=trailDesign(next)
      menuArt()
      if(lesson){lesson.art(next);return}
      if(!submitting)render()
      if(['album','map','forecast'].includes(dialog?.section)&&panel.open)open(dialog.section,dialog.detail)
    })
    if(practiceOnly){
      if(!editorMode)playText.textContent='Practice Farm'
      $('network').textContent=editorMode?'Editor · No wallet':'Local practice · No wallet'
      $('play').onclick=()=>editorMode&&design.selection.scene==='entry'?tryActivation():enterPractice()
      if(editorMode){
        button(document.querySelector('#splash header'),'Try activation',tryActivation,'local-offer')
        const {resumeEditorDraw}=await import('../../ver-004/play/editor-draw.mjs?v=bundle1')
        if(/^[012]$/.test(visit))await enterPractice()
        else if(new URLSearchParams(location.search).get('draw')==='1'||resumeEditorDraw(design))await enterPractice(true)
      }
    }else{
      playText.textContent='Connect Wallet'
      $('play').onclick=select
    }
    if(!practiceOnly)setInterval(tick,2000)
    if(!practiceOnly)document.addEventListener('visibilitychange',()=>{if(!document.hidden)void tick()})
  }catch(e){
    playText.textContent='Reload game'
    $('play').onclick=()=>location.reload()
    toast(message(e))
  }
  $('play').disabled=false
}
void boot()
