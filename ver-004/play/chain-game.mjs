import {createMarketWeather} from './market-weather.mjs?v=503f25fa8459b58a'
import {mountHotbar,walletStock} from './hotbar.mjs?v=held-090fa394638e'
import {createAccountWatch} from './account-changes.mjs?v=11e3b547b5fb'
import {createVisibleFarm} from './visible-farm.mjs?v=e296c451ede7'
import {readPlot} from './rc7-field-refresh.mjs?v=175d10e65a6bf17a'
import {readPens} from './rc7-board-ranch.mjs?v=39c34b65332f'
import {decorate,arranging,stopDecorating} from './decorate.mjs?v=3dbdbf28b02f0a67'
import {furnitureBag,arrangePlan,claimHomePlan} from './interior.mjs?v=3dbdbf28b02f0a67'
import {openSeedCart} from './seed-shop.mjs?v=seeds-2de8cc1d'
import {renderWardrobe} from './wardrobe.mjs?v=tabs-v4-closet'
import {applyLook,withGenesisCards} from './chain-wardrobe-art.mjs?v=chain-verified-1'
import {starterDelivered,starterKit,sameKit,redrawKit,verifyRedraw,repeatTrio} from './rc7-first-equip.mjs?v=50a9b1f67dfdf7ff'
import {wardrobePlan} from './wardrobe-wallet.mjs?v=3dbdbf28b02f0a67'
import {statusHud,liveStatus} from './vitality-ui.mjs?v=held-090fa394638e'
import {readVitals} from './vitality.mjs?v=3dbdbf28b02f0a67'
import * as talents from '../ops/talents.mjs?v=3dbdbf28b02f0a67'
import {formatEther,Interface} from '../ops/ethers.min.js'
import {createWorldFeed} from './world-feed.mjs?v=25789b3389a7'
import {createHudClock,auditClock,validWorld} from './rc7-hud-clock.mjs?v=63c3348f6036'
import {clockLabels} from './clock.mjs?v=3dbdbf28b02f0a67'
import {title} from './title.mjs?v=3dbdbf28b02f0a67'
import {createFarmMemory,rememberedFarm,equippedFarm,farmOptions,farmSky,worldGear,worn} from './chain-welcome-farm.mjs?v=leaves-f7e9a0fd'
import {createArrival} from './chain-arrival.mjs?v=b4adae78364581dd'
import {discover} from './connect.mjs?v=3dbdbf28b02f0a67'
import {readFailure} from './wallet-reads.mjs?v=f34df7d994e7'
import {activity,renderJournal} from './journal.mjs?v=held-090fa394638e'
import {resources,connect,practiceOnly,editorMode} from './rc7-session.mjs?v=2ff6ed737ea5a228'
import {capability} from './rc7-batch.mjs?v=af6f5606257084d1'
import {publishedDesign,watchDesign,readDesign} from './design.mjs?v=orchard-031a0ade'
import {renderDraw,unopenedBundle} from './draw/rc7-index.mjs?v=d481eb045c1c62a4'
import {weatherIcon} from './forecast.mjs?v=3dbdbf28b02f0a67'
import {realms,connectTrail,trailNotice,trailBadge} from './scout.mjs?v=64a1465cfb08'
import {scoutChanged} from './ranch.mjs?v=held-090fa394638e'
import {node,button,units,heading,renderPanel} from './rc7-panels.mjs?v=96e62dc8c1119867'
import {checkout,message,renderAdmission} from './rc7-checkout.mjs?v=b9bf24374a9dd87f'
import {rehearseOffer,starterUpdate,characterStarter,validCharacterName} from './rc7-admission.mjs?v=53d8a5661fdd'
import {prepareStart} from '../ops/onboarding.mjs?v=3dbdbf28b02f0a67'
import {repeatOperation} from './repeat.mjs?v=3dbdbf28b02f0a67'

import {createPlaza,sharedProfile} from './plaza.mjs?v=5429426fdab26d0b'
import {showDiscard} from './discard.mjs?v=3dbdbf28b02f0a67'
import {showWish} from './plaza-wish.mjs?v=008d5ce981d7'
import {renderRelease,renderMail,hasMail,canOpenPool,renderPaidRename} from './release.mjs?v=tabs-5eed6bd719'

const $=id=>document.getElementById(id)
const weather=['Clear','Rain','Thunderstorm','Snow']
const seasons=['Spring','Summer','Autumn','Winter']
const playText=$('play').querySelector('span')
const arrival=createArrival()
const panel=$('panel')
const review=$('review')
let pendingPool=false,lastMail=0,inspectCharacter
let packs=false,lesson,editorVisible=true
if(editorMode)window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==parent||parent===window)return
  if(e.data?.type==='blockshire:editor:visibility'&&typeof e.data.visible==='boolean'){
    editorVisible=e.data.visible
    if(arrival.phase()!=='leaving')lesson?.visible(editorVisible)
  }
})
let baseDesign,hotbar
let entries=[],assets,design,session,world,dispose,dialog,connecting=false,submitting=false,revision=0
let sceneKind,sceneId,lastVitals=0,toastTimer,refreshing,maintenance,waiting=0,selectedWallet
function toast(text){
  clearTimeout(toastTimer)
  const el=$('toast')
  el.textContent=text
  el.hidden=false
  toastTimer=setTimeout(()=>el.hidden=true,5600)
}
// Keep status visible inside an open sheet, without a second blocking dialog.
function notice(text){
  if(!panel.open)return toast(text)
  let el=$('requestStatus')
  if(!el){
    el=node(panel,'p',null,'muted')
    el.id='requestStatus'
    el.setAttribute('role','status')
    $('body').before(el)
  }
  clearTimeout(el.timer)
  el.textContent=text
  el.timer=setTimeout(()=>el.remove(),5400)
}
function close(){
  $('requestStatus')?.remove()
  dialog=null
  world?.leaveNpc()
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
  $('body').scrollTop=0
  return host
}
function travel(id,gate){
  if(world?.travel(id,gate))close()
  else {pendingPool=false;toast('This path is closed.')}
}
function farmActions(current,valid,submit=send){
  if(!current?.state.farmRoster)return {}
  const edit=(method,args,title,summary)=>valid()&&submit({title,summary,
    steps:[{target:'FarmRoster',method,args:args.map(BigInt)}]})
  const release='Crops stay on their plots and grow at base speed. The house and pets detach. Animals return to your bag and keep aging. Completed produce is settled, unfinished cycles end, and unused feed returns to you.'
  return {
    allowLastRemoval:true,
    lockedReason:(key,kind)=>{
      const visit=current.state.ranch?.camp?.visit
      if(kind!=='house'&&visit?.origin===key&&visit.stage>0&&visit.stage<4)return 'Finish this farm’s pet encounter first.'
    },
    renameCharacter:(id,name)=>{
      if(!valid()||!validCharacterName(name)||current.state.journey.draws[0].equipped!==id)return
      return perform({action:'renameCharacter',id,name,heading:'Rename character #'+id,
        summary:'Set the first name to '+name+' for free. Future changes cost SEED. This uses the free rename, even if it matches the current name. It cancels any open listing for this character. The name follows the NFT on sale.'})
    },
    removeCharacter:()=>valid()&&send({title:'Unequip character',
      summary:'Leave the world. Your farm and house assignments stay in place. Crops grow and animals keep aging. Equip a character again to manage them.',
      steps:[{target:'Homestead',method:'unequip',args:[0]}]}),
    equipFarm:(id,house)=>house==null?
      edit('addFarm',[id],'Equip farm #'+id,'Assign a house in Wardrobe to enter this farm.'):
      edit('addWithHouse',[id,house],'Equip farm #'+id,'Assign house #'+house+' to this farm. Each farm needs its own house.'),
    replaceFarm:(id,house,key=current.state.farmRoster.active)=>edit('replaceWithHouse',[key,id,house],
      'Replace farm #'+key,'Equip farm #'+id+' with house #'+house+'. On the outgoing farm, the following changes take effect. '+release),
    removeFarm:key=>edit('dropFarm',[key],'Unequip farm #'+key,release),
    houseFarm:(key,house)=>edit('changeHouse',[key,house],'Assign house #'+house,
      'Bind this house to farm #'+key+'. Its previous house becomes available in Wardrobe. Crops and animals stay on this farm.'),
    detachHouse:key=>edit('clearHouse',[key],'Unassign house',
      'Farm #'+key+' stays equipped. Crops continue growing and animals keep aging. Attach a house to resume management.'),
    async visitFarm(key,kind){
      if(!valid()||submitting||refreshing||!['farm','ranch'].includes(kind))return
      if(key===current.state.farmRoster.active&&current.state.playing)return travel(kind)
      const ticket=++revision
      $('sync').disabled=true
      refreshing=(async()=>{
        try{
          const next=await current.reload(key)
          if(!valid()||ticket!==revision||submitting)return
          if(!next.playing||next.farmRoster?.active!==key)throw Error('That farm needs a house and an equipped character.')
          current.state=next
          accountWatch.applied(current,next)
          packs=false
          render()
          travel(kind)
        }catch(e){if(valid()&&ticket===revision)toast(message(e))}
        finally{if(ticket===revision){refreshing=null;$('sync').disabled=false}}
      })()
      return refreshing
    }
  }
}
function open(section,detail={}){
  if(arranging())return
  if(lesson)return lesson.open(section,detail)
  world?.cancelWalk()
  const service=['npc','store','craft'].includes(section)
  if(service&&!world?.atNpc(detail.npcId))return close()
  if(!design||!session&&!['album','help'].includes(section))return
  if(['well','plot','seeds'].includes(section)&&(detail.site!=='farm'||sceneKind!=='farm'))return
  const current=session
  if(section==='profile'&&world&&current?.state.playing)return inspectCharacter?.()
  if(section==='seeds'){
    if(!current?.state.playing)return
    const host=sheet('Seed Cart',section)
    const page=dialog={section,detail}
    const valid=()=>session===current&&dialog===page&&host.isConnected&&sceneKind==='farm'&&panel.open
    return openSeedCart(host,{session:current,rows:design.rows,detail,
      send:plan=>valid()&&send(plan),openBag:()=>valid()&&open('bag',{bagTab:'seeds'})})
  }
  if(section==='decorate'){
    if(sceneKind!=='room'||!current?.state.playing)return
    const home=current.state.journey.interior
    if(!home)return toast('Furniture requires a round with the home collection enabled.')
    if(!home.issued)return send(claimHomePlan(home.token))
    const [,house]=worldGear(current.state),scene=sceneId,room=Number(scene.split('-').at(-1))
    const valid=()=>session===current&&sceneId===scene&&current.state.journey.interior?.token===home.token
    return decorate(world,{house,room,pose:detail.pose,decor:home.decor,inventory:furnitureBag(current,home),
      mode:'wallet',valid,save:async words=>{
        if(!valid())return false
        return await send(arrangePlan(home,words))&&valid()
      }})
  }
  if(section==='discard'){
    if(sceneKind!=='market'||!current?.state.playing)return
    const host=sheet('Trash Bin','discard')
    const page=dialog={section,detail}
    const valid=()=>session===current&&dialog===page&&panel.open&&host.isConnected&&sceneKind==='market'
    return showDiscard({host,design,session:current,send:plan=>valid()&&send(plan),toast,close})
  }
  if(section==='wish'){
    if(!canOpenPool(current?.state,sceneKind))return
    const host=sheet('Wishing Pool','wish')
    dialog={section,detail}
    return showWish({host,design,session:current,send,toast,close,
      openRelease:current.c.PaidDraw?()=>host.isConnected&&open('release'):undefined})
  }
  if(section==='release'&&(!canOpenPool(current?.state,sceneKind)||!current.c.PaidDraw||
    !['wish','release'].includes(dialog?.section)))return close()
  if(section==='paidRename'&&(!current?.state.playing||sceneKind!=='market'||!current.c.PaidDraw))return close()
  if(section==='mailbox'&&(!current?.state.playing||sceneKind!=='farm'))return close()
  const caption=section==='vitals'?'Character status':section==='paidRename'?'Rename character':section==='release'?'Genesis draw':section==='mailbox'?'Mailbox':section==='camp'&&detail.trail?realms[current?.state.ranch?.camp?.region]:null
  const host=sheet(caption||(section==='journal'?'Farm journal':heading(section,detail,current?.state)),section)
  if(section==='journal'){
    if(!current?.state.playing)return close()
    dialog={section,detail}
    const s=current.state
    return renderJournal(host,{detail,heldItem:hotbar?.heldItem,plots:s.journey.garden.plots,pens:s.ranch.pens,site:sceneKind,
      rain:[1,2].includes((s.live||s).weather),rows:design.rows,open,travel,refresh:()=>refresh()})
  }
  const page=dialog={section,detail}
  const valid=()=>current===session&&dialog===page&&host.isConnected&&(!service||world?.atNpc(detail.npcId))
  const ctx={...current,...farmActions(current,valid),
    heldItem:()=>hotbar?.heldItem()??null,assignSlot:hotbar?.assign,
    walkToNpc:id=>{
      if(!valid()||section!=='tasks'||!panel.open||review.open||submitting||!current.state.playing||!world?.walkToNpc(id))return false
      close()
      return true
    },
    goToPool:()=>{if(valid()){pendingPool=true;travel('market')}},
    readMail:()=>{if(valid()){current.state.mail=false;world?.update({mail:false})}},
    walkTrail:()=>{if(valid()){close();visitTrail()}},practice:practiceOnly,editorMode,talents,formatEther,rows:design.rows,sceneKind,art:design.art,section,detail,open,close,travel,refresh,disconnect,
    onBack:fn=>{if(valid())page.onBack=fn},
    onClock:fn=>{if(valid())page.onClock=fn},
    openPacks:()=>valid()&&setPacks(true),repeatPack:pool=>valid()&&repeatPack(pool),
    checkCounter:()=>{
      if(!valid()||!panel.open)throw Error('Return to the merchant and open Trade again.')
      if(refreshing||submitting||review.open)throw Error('Game update in progress. Review the price again in a moment.')
    },
    send:plan=>valid()&&send(plan),perform,performMany}
  if(section==='forecast'&&current?.state.playing&&!practiceOnly)
    ctx.state={...current.state,live:hudClock.latest(current.state)}
  if(section==='plot'&&current?.state.playing&&current.state.journey.garden.plots[detail.plot]?.used)
    ctx.refresh=()=>valid()&&refresh(false,undefined,{scope:{plot:detail.plot}})
  if(section==='pen'&&current?.state.playing&&current.state.ranch.pens[detail.pen]?.locked===false)
    ctx.refresh=()=>valid()&&refresh(false,undefined,{scope:{pen:detail.pen}})
  if(section==='camp'&&current?.state.playing)ctx.refresh=()=>valid()&&refresh(false,undefined,{scope:'camp'})
  if(section==='album'&&!session&&waitingWallet?.synced)
    Object.assign(ctx,welcomeCollection(waitingWallet,valid))
  if(section==='release')page.onBack=()=>open('wish')
  if(section==='vitals'){
    if(!current?.state.playing||!current.state.vitals)return close()
    return liveStatus(host,ctx,sceneId)
  }
  if(section==='wardrobe'){
    ctx.starter=starterChoice(current)
    ctx.outfits=host=>{
      const gear=current.state.journey.wardrobe
      if(!gear||!current.state.journey.hasWardrobe)
        return node(host,'p','Place a wardrobe in one of your houses to change outfits.','muted')
      const onBack=close
      const submit=async (character,draft)=>{
        if(session!==current||dialog!==page||!panel.open)return false
        const ok=await send(wardrobePlan(character,draft))
        if(!ok||session!==current)return false
        if(dialog===page){
          if(draft){close();toast('Saved character #'+character.id+' on Base Sepolia')}
          else open('wardrobe',{wardrobeTab:'look',selected:character.id})
        }
        return true
      }
      const characters=gear.characters.filter(c=>c.issued).map(c=>({...c,
        name:c.name||baseDesign.cast[c.hero]?.name}))
      for(const c of gear.characters)if(!c.issued)
        button(host,'Claim original set · #'+c.id,()=>submit(c),'secondary')
      if(!characters.length){
        node(host,'p','Claim your original set once to start styling. Your wallet must accept ERC-1155 items.','muted')
        return button(host,'Back',onBack)
      }
      return renderWardrobe(node(host,'div',null,'stack'),{...gear,characters,selected:detail.selected??gear.selected,
        onSave:submit,onBack})
    }
  }
  if(section==='account'&&current&&!practiceOnly){
    ctx.redraw=redrawChoice(current)
    ctx.onRequestChange=fn=>{page.updateRequest=fn}
    ctx.reviewRequest=prior=>valid()&&reviewRequest(current,prior)
  }
  const display=section==='paidRename'?renderPaidRename:section==='release'?renderRelease:section==='mailbox'?renderMail:renderPanel
  display(host,ctx).catch(error=>{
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

function redrawChoice(current){
  const plan=redrawKit(current.state)
  if(!plan||current.mode!=='supported'||!current.c.Genesis.interface.hasFunction('requestAdminDraw(uint8)'))return null
  return {...plan,run:async()=>{
    if(session!==current||submitting||review.open||dialog?.section!=='account')return
    if(!sameKit(current.state,plan.steps,true))return toast('Your rewards changed. Refresh first.')
    const ok=await send({...plan,starter:'redraw',preference:'supported',
      validate:()=>verifyRedraw(current.c,current.account,current.provider,plan)})
    if(ok&&session===current)setPacks(true)
  }}
}
async function repeatPack(pool){
  const current=session
  if(submitting||!current?.state.active)return
  const op=repeatOperation(current.state,pool)
  if(!op)return
  const validate=()=>prepareStart(op,current.c,current.a,current.account)
  try{
    const step=await validate()
    if(session!==current||submitting||dialog?.section!=='account')return
    const ok=await send({title:op.heading,summary:op.summary,steps:[step],validate,
      preference:current.mode==='supported'?'supported':undefined})
    if(ok&&session===current)setPacks(true)
  }catch(e){if(current===session)toast(message(e))}
}
function disconnect(){
  clearTimeout(retryTimer)
  retryCount=0
  reviewQueued?.resolve()
  reviewQueued=undefined
  showStarter(null)
  stopDecorating()
  pendingPool=false;lastMail=0
  packs=false
  revision++
  const old=session??waitingWallet?.wallet
  waitingWallet?.stop?.()
  waitingWallet=paintedState=cardBook=null
  if(baseDesign)design=baseDesign
  statusHud(null)
  hotbar?.destroy()
  hotbar=null
  sceneId=sceneKind=selectedWallet=session=null
  badge?.remove()
  routeGate?.destroy()
  badge=routeGate=null;walkOnArrival=false
  lastScout=0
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
  $('draw').replaceChildren()
  arrival.home(design,lastFarm(),true)
  playLabel('Connect wallet')
  $('user').textContent=''
  $('money').textContent=''
  $('toast').hidden=true
  waiting=lastVitals=0
  maintenance=null
  hudClock.reset()
  accountWatch.reset()
}
const marketWeather=createMarketWeather({
  session:()=>session,scene:()=>sceneKind,region:s=>worldGear(s)[2],
  paint:paintClock,update:patch=>world?.update(patch)
})
const {showClock}=marketWeather
function paintClock(s,frame,quality,local){
  const clock=$('clock').querySelector('span')
  const control=$('clock'),pic=control.querySelector('img')
  control.disabled=!s.playing
  if(!s.playing){
    clock.textContent=s.active?'Genesis':'BlockShire'
    control.title=''
    pic.src='./sprout.svg?v=3'
    return
  }
  const cal=frame?.calendar
  if(!cal||!seasons[Number(cal.season)]||cal.dayOfSeason==null||cal.year==null||
      cal.dayBlock==null||cal.minuteOfDay==null||!weather[frame.weather]){
    clock.textContent='Syncing…'
    control.title='Waiting for the farm calendar'
    control.disabled=true
    return
  }
  const name=weather[local]??'Syncing…'
  const src=local==null?'./sprout.svg?v=3':weatherIcon(local,frame.calendar.night)
  if(pic.src!==src)pic.src=src
  const c=frame.calendar,minute=Number(c.minuteOfDay),pad=x=>String(x).padStart(2,'0')
  clock.textContent=seasons[Number(c.season)]+' '+c.dayOfSeason+' · '+pad(Math.floor(minute/60))+':'+pad(minute%60)
  node(clock,'span',' · '+name,'subtime')
  const labels=clockLabels(frame)
  const line=node(clock,'span',null,'clock-progress')
  node(line,'span',labels.day,'day-ticks')
  const stale=quality==='stale'
  const height=node(line,'span',stale?'Syncing…':labels.chain,'base-height')
  if(stale)height.style.color='#ffcf82'
  const hint=stale?'Last verified time · Reconnecting · ':quality==='public'?'Base Sepolia · Public world read · ':''
  control.title=hint+'Farm forecast · Year '+c.year+' · '+name+' · '+s.speed+'× speed · 900 ticks per day · '+labels.chain
}
let routeGate,badge,lastScout=0,walkOnArrival=false
function activeTrail(){
  return !!session?.state.playing&&!packs&&!submitting&&!panel.open&&!review.open&&sceneKind==='farm'&&!session.pending()
}
function connectFarm(){
  const current=()=>session?.state.ranch?.camp
  return connectTrail({frame:()=>$('world').querySelector('iframe'),active:activeTrail,
    region:()=>current()?.region,fixed:()=>current()?.repaired,
    interact:type=>open('camp',type==='scout'?{trail:true}:{repair:true})})
}
function visitTrail(){
  if(!session?.state.playing||packs||submitting||panel.open||review.open||session.pending())return
  if(session.state.ranch?.camp?.visit.stage)return open('camp',{trail:true})
  if(sceneKind!=='farm'){walkOnArrival=true;return travel('farm')}
  routeGate?.walk()
}
function showTrail(){
  const s=session?.state,r=s?.ranch
  if(!s?.playing||!r?.camp||packs||!sceneKind||session.pending())return badge?.set('')
  const label=trailNotice(r.camp,r.pets.length,(s.live||s).tick)
  if(!label)return badge?.set('')
  badge??=trailBadge($('game'),visitTrail)
  badge.set(label,sceneKind==='farm'||r.camp.visit.stage?realms[r.camp.region]:'Go to farm')
}
function renderWorld(s){
  const stats=activity(s.journey.garden.plots,s.ranch.pens)
  journalBadge(stats)
  routeGate??=connectFarm()
  const options={...farmOptions(s,design),...farmSky(hudClock.latest(s)),marketWeather:marketWeather.sky,...hotbar.projection(),onSlot:hotbar.onSlot}
  if(world)world.update(options)
  else {
    options.plaza=createPlaza({
      sendShop:plan=>send(plan),
      sheet,close,toast,back:fn=>{dialog={section:'plaza',onBack:fn}},
      wish:()=>open('wish'),discard:()=>open('discard'),getDesign:()=>design,session,talents,
      worldFocus:()=>world?.focus(),profile:()=>{
        const s=session.state
        const [hero,house,region]=worldGear(s)
        const petDetails=s.ranch.pets.filter(p=>p.active&&!p.away).sort((a,b)=>a.slot-b.slot)
        return {...sharedProfile({hero,house,region,plots:s.journey.garden.plots,pens:s.ranch.pens,repaired:s.ranch.camp?.repaired}),
          name:s.journey.characterNames?.[s.journey.draws[0].equipped],
          characterId:String(s.journey.draws[0].equipped),characterProfile:s.journey.characterProfiles?.[s.journey.draws[0].equipped],
          wallet:session.account,pets:petDetails.map(p=>p.species-1),petDetails}
      }
    })
    inspectCharacter=options.plaza.inspectSelf
    world=arrival.attach($('world'),options,(action,detail)=>{
    if(action==='scene'){
      sceneId=detail.id
      sceneKind=detail.kind
      marketWeather.redraw()
      if(pendingPool&&sceneKind==='market'){
        pendingPool=false
        open('wish')
      }
      if(sceneKind==='farm'){
        routeGate.sceneReady()
        if(walkOnArrival)routeGate.walk()
      }
      walkOnArrival=false
      showTrail()
      $('world').setAttribute('aria-label',detail.name)
      if(panel.open||review.open)(review.open?review:panel).focus()
    }else if(!panel.open&&!review.open&&session?.state.playing)open(action,{...detail,site:sceneKind})
    })
  }
  if(sceneKind==='farm')routeGate.sync(true)
}
// A single, reviewed starter request. Opening the game, receiving a card
// or returning to a tab never initiates a signature.
function starterChoice(current){
  if(!current||practiceOnly||!current.c.FarmRoster)return null
  const plan=starterKit(current.state)
  if(!plan)return null
  const grouped=current.mode==='supported'
  const listed=plan.steps.some(s=>s.target==='Apparel'||s.target==='Furniture'||s.method==='equip')
  const notice=(grouped?'1 wallet request':plan.steps.length+' wallet confirmation'+(plan.steps.length===1?'':'s'))+
    ' · Gas only'+(listed?' · Cancels affected NFT listings':'')
  return {label:plan.title,items:plan.items||'Reserved packs',notice,run:async()=>{
    if(session!==current||submitting||review.open)return false
    if(!sameKit(current.state,plan.steps)){toast('Your items changed. Refresh to review them.');return false}
    const ok=await send({...plan,starter:true,preference:grouped?'supported':undefined})
    if(!ok||session!==current)return false
    const remaining=starterKit(current.state)
    if(remaining&&sameKit(current.state,plan.steps)){
      toast('Check the latest inventory with Refresh. Do not resubmit.')
      return false
    }
    toast(remaining?'Packs collected. Your remaining items are ready.':
      plan.title==='Claim packs'?'Packs collected. Choose your equipment in Collection.':'Equipment updated.')
    return true
  }}
}
function showStarter(choice,draws){
  // An equipped player can still have an older reservation. The draw screen
  // handles delivery and claiming. Never offer a draw from Wallet.
  const claim=draws?.some(d=>d.state===3&&d.request>0n&&d.tokenId!=null)
  const delivery=claim||draws?.some(d=>d.state===2&&d.request>0n)
  let host=$('starterKit')
  if(!choice&&!delivery){host?.remove();return}
  if(!host){
    host=document.createElement('div')
    host.id='starterKit'
    host.className='glass'
    Object.assign(host.style,{position:'absolute',right:'max(10px,env(safe-area-inset-right))',
      top:'max(70px,calc(56px + env(safe-area-inset-top)))',zIndex:4,maxWidth:'min(340px,92vw)',
      padding:'10px 12px',textAlign:'right',borderRadius:'12px',color:'#fff9dd',background:'#112e25ef'})
    $('game').append(host)
  }
  host.replaceChildren()
  if(delivery){
    button(host,'Genesis draw',()=>setPacks(true),'wood')
    node(host,'div',claim?'Pack ready to claim':'Check delivery').style.cssText='font-size:14px;margin-top:6px'
    return
  }
  const action=button(host,'Wardrobe',()=>open('wardrobe',{wardrobeTab:'characters'}),'wood')
  action.style.cssText='width:100%;min-height:33px;font-size:17px;padding:3px 12px;margin:0 0 8px'
  node(host,'div',choice.items).style.cssText='font-size:14px;line-height:1.35;color:#ffdf8d'
  node(host,'div',choice.notice).style.cssText='font-size:12px;line-height:1.35'
}
function render(){
  if(!session)return
  const {state:s,account}=session
  design=walletDesign(s)
  farmMemory.save(s)
  $('money').textContent=units(s.balance)+' SEED'
  $('user').textContent=s.journey.characterNames?.[s.journey.draws?.[0]?.equipped]||account.slice(0,5)+'…'+account.slice(-4)
  $('user').title='Character · '+account
  if(!s.playing)packs=false
  const inGame=s.playing&&!packs
  const starter=starterChoice(session)
  showStarter(inGame?starter:null,inGame&&!practiceOnly&&!s.journey.adminSupply?s.journey.draws:null)
  $('dock').hidden=!inGame
  if(inGame){
    hotbar??=mountHotbar($('hotbar'),{
      enabled:()=>!!session?.state.playing&&!packs&&!panel.open&&!review.open&&
        !arranging()&&!$('game').inert,
      changed:hand=>world?.update(hand),focus:()=>world?.focus()
    })
    hotbar.update(walletStock(design.rows,s))
  }else hotbar?.update(null)
  statusHud(inGame?s.vitals:null)
  if(inGame&&!practiceOnly)hudClock.pulse(session,true)
  else {hudClock.reset();showClock(s)}
  if(inGame){
    dispose?.()
    dispose=null
    renderWorld(s)
    arrival.enter(()=>{if(!panel.open&&!review.open)world?.focus()})
    showTrail()
    return
  }
  if(world){
    stopDecorating()
    routeGate?.destroy()
    routeGate=null
    world.destroy()
    world=null
    sceneKind=null
    arrival.home(design)
  }
  arrival.show(s.active?'draw':'activation')
  if(!s.active){
    dispose?.()
    dispose=null
    const pending=session
    renderAdmission($('admission'),session,async plan=>{
      const ok=await send(plan)
      if(ok&&pending===session)pending.firstArrival=true
      return ok
    },refresh)
    button($('admission').querySelector('.offer-controls'),'Back to menu',()=>{
      if(!submitting&&!review.open)disconnect()
    },'offer-alternative')
    return
  }
  const current=session
  dispose=renderDraw($('draw'),{
    arrival:true,starter,
    bundle:session.c.Genesis.interface?.hasFunction('drawGenesisBundle(uint8)'),
    onEnter:async()=>{
      if(submitting||$('draw').inert||!current.state.playing)return
      if(current.firstArrival){
        if(refreshing)return
        const prior=current.state
        await refresh(false,undefined,{scope:'starter'})
        if(session!==current||submitting||current.state===prior)return
        if(!starterDelivered(current.state)){
          toast('Starter items are not verified yet. Check your bag and refresh. No new payment is needed.')
          return
        }
        current.firstArrival=false
      }
      await arrival.fadePacks()
      if(current===session)setPacks(false)
    },
    account,state:s,c:session.c,a:session.a,talents,formatEther,rows:design.rows,perform,performMany,refresh,project:design.project,art:design.art,
    openWish:!s.playing&&s.active&&session.c.PaidDraw?()=>open('wish'):undefined,
    openBag:tab=>open('wardrobe',{wardrobeTab:tab||(s.journey.draws[0]?.equipped==null?'characters':'farms')}),
    openMarket:()=>open('market'),openProfile:()=>open('account'),
    onExit:s.playing&&!current.firstArrival?()=>setPacks(false):undefined
  })
  showTrail()
}
async function refresh(force=false,key,change,source=dialog){
  const c=session
  if(!c||(!force&&submitting))return
  if(refreshing&&!force)return refreshing
  const ticket=++revision
  $('sync').disabled=true
  refreshing=(async()=>{
    try{
      const next=await c.reload(key,change)
      if(c!==session||ticket!==revision)return
      if(next===c.state){if(change)c.applied(change);return}
      const notice=starterUpdate(c.state.journey,next.journey)
      const entering=next.playing&&!c.state.playing
      if(entering){
        // Only a new delivery can open packs. Equipping an old card cannot.
        const previous=c.state.journey.draws
        const delivered=next.journey.draws.filter((e,i)=>previous?.[i]?.state!==4||previous[i].request!==e.request)
        packs=unopenedBundle(c.account,delivered)
      }
      c.state=next
      accountWatch.applied(c,next,change)
      render()
      if(entering)close()
      else if(dialog&&dialog===source&&!['plaza','discard','decorate'].includes(dialog.section)&&
        !(dialog.section==='wardrobe'&&dialog.detail.wardrobeTab==='look')&&panel.open)open(dialog.section,dialog.detail)
      if(change){c.applied(change);showTrail()}
      if(notice)toast(notice)
      waiting=Date.now()
      if(change?.reviewed)return true
    }catch(e){
      if(change?.reviewed||change&&c.changes()===change)throw e
      if(c===session&&ticket===revision)toast(message(e))
    }finally{
      if(ticket===revision){refreshing=null;$('sync').disabled=false}
    }
  })()
  return refreshing
}
let retryTimer,retryCount=0,reviewQueued
// Submit no game action here. If a receipt read is already running, finish it
// first. The session checks the exact ID again before and after the snapshot.
async function reviewRequest(c,prior){
  if(c!==session||!prior||review.open||reviewQueued||c.reviewing)return
  if(submitting){
    notice('Finishing the current wallet check…')
    await new Promise(resolve=>{reviewQueued={c,resolve}})
  }
  if(refreshing)await refreshing
  if(c!==session||!c.pending()||submitting||review.open)return
  clearTimeout(retryTimer)
  c.reviewing=submitting=true
  try{
    await c.recoverRequest(prior,change=>refresh(true,undefined,change,null))
    if(c!==session)return
    if(prior.id)c.mode='unsupported'
    if(dialog?.section==='account'&&panel.open)open('account')
    showTrail()
    notice(c.pending()?'Farm synced. Check the next request.':'Farm synced. Nothing resent. Check your inventory.')
  }catch(e){
    if(c===session)notice(e.review?e.message:'Could not complete the check. Review Wallet and try again.')
  }finally{
    c.reviewing=false
    if(c===session){
      submitting=false
      retryConfirmation(c)
      if(dialog?.section==='account')dialog.updateRequest?.()
    }
  }
}
function retryConfirmation(c){
  clearTimeout(retryTimer)
  const p=c.pending()
  if(!p||p.id===null||session!==c){retryCount=0;return}
  retryTimer=setTimeout(()=>{
    if(session!==c||!c.pending()||c.pending().id===null)return
    if(document.hidden)return
    if(submitting||refreshing)retryConfirmation(c)
    else void send(undefined,true)
  },Math.min(60000,1200*2**Math.min(6,retryCount++)))
}
async function send(plan,automatic=false){
  if(!session)return false
  if(plan&&!automatic&&!review.open&&session.recoverRequest){
    const previous=session.pending()
    if(previous?.id||previous?.hash){
      open('account')
      notice('Check your wallet before continuing. Nothing sent.')
      return false
    }
  }
  if(submitting){notice('Checking your wallet and Base Sepolia. No need to sign again.');return false}
  const c=session
  if(refreshing)await refreshing
  if(session!==c||submitting)return false
  const recovering=c.pending(),source=dialog
  if(automatic&&(!recovering||recovering.id===null||plan))return false
  submitting=true
  try{
    const ok=await checkout(c,plan,(key,change)=>refresh(true,key,change,source),()=>session===c,automatic?()=>{}:notice)
    if(c!==session)return false
    if(ok)notice('Confirmed on Base Sepolia.')
    else if(recovering&&recovering.id!==null&&!c.pending())notice('Wallet activity checked. Your game is up to date.')
    if(ok&&session===c&&plan.steps?.some(t=>t.method==='scout')&&dialog?.detail?.trail){
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        panel.animate([{opacity:0},{opacity:1}],{duration:520})
        $('game').animate([{filter:'brightness(1)'},{filter:'brightness(0)'},{filter:'brightness(1)'}],{duration:860})
      }
      open('camp',{trail:true})
    }
    if(ok&&c===session&&c.mode==='ready'&&selectedWallet)c.mode=await capability(selectedWallet,c.account)
    return ok
  }catch(e){
    if(session===c){
      if(review.open)review.close()
      const prior=c.pending()
      // Never repeat a pending notice on the timer. A terminal error
      // or a transition to confirmed-but-stale inventory still matters.
      if(!prior||prior.id===null)notice(message(e))
      else if(prior.sync){
        if(!automatic||!recovering?.sync)notice('Confirmed. Updating your game in the background.')
      }else if(!automatic)notice(e?.pending?
        'Check wallet activity. If finished, tap SEED → Recover game.':
        'Could not verify the last request. Check your wallet before trying again.')
    }
    return false
  }finally{
    if(session===c){
      submitting=false
      retryConfirmation(c)
      if(dialog?.section==='account')dialog.updateRequest?.()
      if(reviewQueued?.c===c){
        const queued=reviewQueued
        reviewQueued=undefined
        queued.resolve()
      }
      if(!automatic&&!panel.open)world?.focus()
    }
  }
}
async function performMany(entries){
  const c=session
  if(!c||submitting||!entries.length)return
  const solo=entries.length===1,draw=entries[0].action==='draw'
  try{
    await c.identity()
    if(solo&&['bundle','renameCharacter'].includes(entries[0].action)){
      const intent=entries[0]
      const validate=()=>prepareStart(intent,c.c,c.a,c.account)
      const step=await validate()
      if(session!==c)return
      return await send({title:intent.heading,summary:intent.summary,steps:[step],validate,
        preference:intent.action==='bundle'&&c.mode==='supported'?'supported':undefined})
    }
    const steps=await Promise.all(entries.map(e=>prepareStart(e,c.c,c.a,c.account)))
    if(c!==session)return
    const equip=entries.find(e=>e.action==='equip'&&e.pool===0)
    const starter=equip&&characterStarter(c.state.journey,equip.id)
    const summary=solo?entries[0].summary:draw?'Use one free draw in each selected collection. Open the packs after your cards arrive.':'Equip these cards on your homestead. They stay in your wallet.'
    return await send({title:solo?entries[0].heading:draw?'Draw together':'Equip together',
      summary:summary+(starter?' '+starter+'. First equip cancels open listings for this character.':''),steps})
  }catch(e){if(c===session)toast(message(e))}
}
const perform=e=>performMany([e])
// A connected wallet is deliberately kept out of the game session until the
// player accepts the live scene. No background tick or dialog can enter it.
let farmMemory,waitingWallet,paintedState,cardBook
const play=$('play')
const emblem=play.querySelector('svg')
const enterIcon=document.createElementNS('http://www.w3.org/2000/svg','path')
enterIcon.setAttribute('d','M14 4h6v16h-6M3 12h13m-5-5 5 5-5 5')
enterIcon.setAttribute('stroke-linecap','round')
const walletIcon=[...emblem.children]
function playLabel(text,disabled=false){
  const ready=text==='Enter'
  if((emblem.firstElementChild===enterIcon)!==ready)emblem.replaceChildren(...(ready?[enterIcon]:walletIcon))
  playText.textContent=text
  play.disabled=disabled
}
function lastFarm(){
  return rememberedFarm(baseDesign,farmMemory?.read(),applyLook)
}
function walletDesign(s){
  if(paintedState===s)return design
  // The picture under Connect is disposable. Build the player independently
  // of it, solely from this account's verified snapshot.
  // Keep the same renderer across balance/clock refreshes. The active
  // sprite is updated separately so changing clothes preserves the camera.
  const hero=equippedFarm(s)?worldGear(s)[0]:null
  const characters=(s.journey.wardrobe?.characters??[]).filter(c=>Number(c.id)!==hero)
  const key=JSON.stringify(characters.map(c=>[String(c.id),c.hero,c.issued,c.outfit,c.headwear,c.hair,c.dye,c.iris]),
    (_,value)=>typeof value==='bigint'?String(value):value)
  if(cardBook?.key!==key)cardBook={key,cards:withGenesisCards(baseDesign,{characters})}
  const next=hero==null?cardBook.cards:applyLook(cardBook.cards,hero,worn(s))
  paintedState=s
  return next
}
function connectionError(entry,error){
  disconnect()
  const host=sheet('Connect wallet')
  const busy=readFailure(error)==='temporary'
  node(host,'p',busy?'Base Sepolia is slow to respond. No new transaction was sent. Wait a moment and reconnect.':message(error),'warn')
  if(![4001,4902,-32002].includes(Number(error?.code)))button(host,'Reconnect',()=>start(entry))
  button(host,'Back',close,'secondary')
}
async function syncWelcome(ticket,renew=false,key,change){
  const {wallet}=ticket
  if(waitingWallet!==ticket)return false
  if(!renew)playLabel('Syncing farm…',true)
  // reload verifies the account and network at both ends of the read.
  const s=renew?await wallet.reload(key,change):wallet.state
  if(waitingWallet!==ticket||ticket.stopped)return false
  if(key!=null&&(!s.playing||s.farmRoster?.active!==key))throw Error('Check this farm and its assigned house.')
  const ready=equippedFarm(s)
  if(s.playing&&!ready)throw Error('Check your equipped character, house and farm.')
  design=walletDesign(s)
  wallet.state=s
  if(ready)void hudClock.prime(wallet)
  const options=ready?farmOptions(s,design):arrival.defaults(baseDesign)
  const same=ticket.scene&&ready===ticket.ready&&
    ['hero','house','region','project','cast','art'].every(k=>ticket.scene[k]===options[k])
  if(same){
    // Only the live fields changed. Keep the frame that Enter will adopt.
    arrival.paint(design,options)
  }else{
    if(renew)playLabel('Syncing farm…',true)
    if(!await arrival.stage(options)||waitingWallet!==ticket)return false
    await wallet.identity()
    if(waitingWallet!==ticket)return false
  }
  farmMemory.save(s)
  ticket.scene=options
  ticket.ready=ready
  ticket.synced=Date.now()
  if(change)wallet.applied?.(change)
  if(dialog?.section==='album'&&panel.open){
    const scroll=panel.scrollTop
    open('album',dialog.detail)
    panel.scrollTop=scroll
  }
  return true
}

// The title may manage confirmed equipment without starting gameplay. Share
// the existing review, validation, receipt and farm plans with the live game.
function welcomeCollection(ticket,visible){
  const {wallet}=ticket,{state}=wallet
  const current=()=>waitingWallet===ticket&&!ticket.stopped
  const valid=()=>current()&&visible()&&wallet.state===state
  function report(text){
    if(!current())return
    if(!panel.open||dialog?.section!=='album')return toast(text)
    let status=$('collectionStatus')
    if(!status){
      status=node($('body'),'p',null,'book-feedback')
      status.id='collectionStatus'
      status.setAttribute('role','status')
      $('body').prepend(status)
    }
    status.textContent=text
  }
  const update=(key,change)=>syncWelcome(ticket,true,key,change)
  async function manage(makePlan,key){
    if(!valid())return
    if(wallet.pending())return report('A wallet request is pending. Enter to check it before changing equipment.')
    return ticket.manage(async()=>{
      if(!valid())return
      if(!makePlan)return update(key)
      const plan=await makePlan()
      if(!valid())return
      if(await checkout(wallet,plan,update,current,report))report('Equipment updated.')
    },report)
  }
  const submit=plan=>manage(()=>plan)
  const {equipFarm,replaceFarm,houseFarm,lockedReason}=farmActions(wallet,valid,submit)
  return {state,c:wallet.c,a:wallet.a,account:wallet.account,equipFarm,replaceFarm,houseFarm,lockedReason,send:submit,
    selectFarmLabel:'Select farm',visitFarm:key=>manage(null,key),
    perform:op=>manage(async()=>{
      const step=await prepareStart(op,wallet.c,wallet.a,wallet.account)
      const starter=characterStarter(state.journey,op.id)
      return {title:op.heading,steps:[step],summary:op.summary+
        (starter?' '+starter+'. First equip cancels open listings for this character.':'')}
    })}
}

// Keep a verified frame available during a slow read, but only until its
// original deadline. Never restart a timer for an old wallet or a live game.
function watchWelcome(ticket){
  const expiresAt=45000,renewAt=expiresAt-10000
  const age=()=>Date.now()-ticket.synced
  let refreshTimer,deadline,busy=false,recheck=false
  function clear(){
    clearTimeout(refreshTimer)
    clearTimeout(deadline)
  }
  function hold(){
    if(waitingWallet===ticket)playLabel('Syncing farm…',true)
  }
  function pause(){
    clear()
    recheck=true
    hold()
  }
  function schedule(){
    clear()
    if(document.hidden)return pause()
    playLabel('Enter')
    refreshTimer=setTimeout(check,renewAt-age())
    deadline=setTimeout(hold,expiresAt-age())
  }
  async function check(){
    if(waitingWallet!==ticket||document.hidden||busy)return
    busy=true
    recheck=false
    try{
      const change=ticket.wallet.changes?.()
      if(age()>=renewAt||change){
        if(!await syncWelcome(ticket,true,undefined,change))return
      }else await ticket.wallet.identity()
    }catch(error){
      if(waitingWallet===ticket&&!ticket.stopped){
        farmMemory.clear()
        connectionError(ticket.entry,error)
      }
      return
    }finally{busy=false}
    if(waitingWallet!==ticket||ticket.stopped||document.hidden)return
    if(recheck||age()>=expiresAt)return check()
    schedule()
  }
  function resume(){
    if(document.hidden)return pause()
    if(recheck||age()>=expiresAt)hold()
    if(recheck||age()>=renewAt)void check()
  }
  // A renewal must not change the reviewed roster while the wallet is
  // open. Keep Enter disabled until the verified frame has caught up.
  ticket.manage=async(run,report)=>{
    if(busy||!ticket.canEnter())return report('Syncing your farm. Try again in a moment.')
    busy=true
    clear()
    playLabel('Updating farm…',true)
    const before=ticket.wallet.state
    let verified=false
    try{
      await ticket.wallet.identity()
      verified=true
      await run()
    }catch(error){
      if(waitingWallet!==ticket)return
      if(review.open)review.close()
      if(ticket.wallet.pending()?.sync){
        recheck=true
        return report('Confirmed. Updating your equipment…')
      }
      if(!verified||ticket.wallet.state!==before){
        farmMemory.clear()
        return connectionError(ticket.entry,error)
      }
      report(ticket.wallet.pending()?'Check your wallet activity. Enter to check the pending request.':message(error))
    }finally{
      busy=false
      if(waitingWallet===ticket&&!ticket.stopped){
        if(document.hidden)pause()
        else if(recheck||age()>=renewAt){hold();void check()}
        else schedule()
      }
    }
  }
  ticket.canEnter=()=>{
    // Timers may have been frozen by the mobile browser.
    if(document.hidden||age()>=expiresAt){resume();return false}
    return !play.disabled
  }
  ticket.stop=()=>{
    ticket.stopped=true
    clear()
    document.removeEventListener('visibilitychange',resume)
    window.removeEventListener('pagehide',pause)
    window.removeEventListener('pageshow',resume)
  }
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('pagehide',pause)
  window.addEventListener('pageshow',resume)
  schedule()
}
async function start(entry){
  if(connecting||session||waitingWallet||!assets)return
  connecting=true
  close()
  const ticket={entry}
  waitingWallet=ticket
  const report=value=>{if(waitingWallet===ticket)playLabel(value,true)}
  report('Check your wallet…')
  try{
    const wallet=await connect(entry.provider,assets,report,()=>{
      if(waitingWallet!==ticket&&(!ticket.wallet||ticket.wallet!==session))return
      farmMemory.clear()
      disconnect()
      toast('Wallet changed. Connect again to load your account.')
    })
    if(waitingWallet!==ticket){wallet.close();return}
    ticket.wallet=wallet
    if(await syncWelcome(ticket)&&waitingWallet===ticket)watchWelcome(ticket)
  }catch(error){
    if(waitingWallet===ticket)connectionError(entry,error)
  }finally{connecting=false}
}
async function enterWallet(){
  const ticket=waitingWallet
  if(!ticket?.synced||connecting||session||!ticket.canEnter())return
  const {wallet,entry}=ticket
  connecting=true
  play.disabled=true
  try{
    ticket.stop()
    // Event-capable wallets invalidate the ticket on account, chain or
    // connection changes. Legacy providers still require a final check.
    if(typeof entry.provider?.on!=='function')await wallet.identity()
    if(waitingWallet!==ticket)return
    waitingWallet=null
    session=wallet
    selectedWallet=entry.provider
    accountWatch.applied(session,session.state)
    // syncWelcome verified the loadout. Reveal history is local to this device.
    packs=false
    waiting=Date.now()
    render()
    if(wallet.pending()&&wallet.pending().id!==null)void send()
  }catch(error){
    if(waitingWallet===ticket||session===wallet){
      farmMemory.clear()
      connectionError(entry,error)
    }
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
  if(editorMode)playText.textContent='Try activation'
  for(const el of document.querySelectorAll('img[data-art]')){
    const pic=design.rows.find(r=>Number(r.id)===Number(el.dataset.art))
    if(pic?.image)el.src=pic.image
  }
}
function welcome(){
  lesson=null
  close()
  arrival.home(design)
  $('play').disabled=false
  $('play').focus({preventScroll:true})
}
function tryActivation(){
  if(!practiceOnly||lesson||!design||connecting)return
  const offer=$('admission')
  rehearseOffer(offer,()=>{if(editorVisible)void enterPractice('draw')},welcome)
  if(!editorMode){
    offer.querySelector('.offer-label span').textContent='Local practice'
    offer.querySelector('.offer-plan p').textContent='No wallet, fees or transactions. The three packs match this practice farm.'
  }
  arrival.show('activation')
  offer.scrollTop=0
  offer.querySelector('.offer-primary')?.focus({preventScroll:true})
}
async function enterPractice(mode='direct'){
  if(!practiceOnly||lesson||!design||connecting)return
  connecting=true
  $('play').disabled=true
  $('admission').inert=true
  try{
    if(editorMode&&parent!==window)await parent.BS?.ready
    const {startPractice}=await import('./training.mjs?v=c5a519723d2ca078')
    const previewRules=editorMode&&parent!==window?(await import('../../editor/trails/gate.mjs?v=3dbdbf28b02f0a67')).editorRoutes:undefined
    function enter(selection){
      const direct=mode==='direct'
      if(direct)arrival.direct()
      lesson=startPractice({interior:direct?interior:null,previewRules,plan:assets.data.plan,startRegion,startPlaza,startWorkshop,plazaSpot,
        attachWorld:direct?undefined:arrival.attach,design:selection?{...design,selection}:design,
        editorMode,editorVisible:direct&&editorVisible,sheet,close,toast,journalBadge,
        back:fn=>{dialog={onBack:fn}},leave:welcome})
      if(direct&&startWardrobe)lesson.open('wardrobe')
      if(!direct)arrival.enter(()=>lesson?.visible(editorVisible))
    }
    if(mode==='draw'){
      const {startEditorDraw}=await import('./editor-draw.mjs?v=3dbdbf28b02f0a67')
      lesson=startEditorDraw({design,enter,leave:welcome,editorVisible,arrival,remember:editorMode})
    }else enter()
  }catch(e){
    console.error(e)
    welcome()
    toast('Could not open the practice farm. Reload the game and try again.')
  }finally{
    connecting=false
    $('admission').inert=false
    $('play').disabled=false
  }
}
function select(){
  if(connecting||session)return
  if(waitingWallet)return enterWallet()
  scan()
  if(entries.length===1)return start(entries[0])
  const host=sheet('Connect wallet')
  if(entries.length){
    node(host,'p','Choose your Base Sepolia wallet.','muted')
    for(const e of entries)button(host,e.name,()=>start(e))
  }else{
    const url=new URL(location.pathname,location.origin).href
    node(host,'p','Open this page in Chrome with a wallet extension, or paste the link into the browser inside your wallet.')
    node(host,'code',url)
    button(host,'Copy game link',async e=>{
      const el=e.currentTarget
      try{await navigator.clipboard.writeText(url);el.textContent='Copied'}catch{el.textContent='Select the link above to copy it'}
    })
    button(host,'Check again',select,'secondary')
  }
}
// The read-only clock is independent of transaction, approval and panel
// locks. Those locks still apply to every gameplay update below.
const accountWatch=createAccountWatch()
const hydrateVisible=createVisibleFarm({readPlot,readPens})
const hudClock=createHudClock({
  getWallet:()=>selectedWallet,visible:()=>!document.hidden,
  paint(s,frame,quality){
    showClock(s,frame,quality)
    // Only visuals follow the fast read. Actions still use audited state.
    if(frame!==s&&frame!==s.live){
      world?.update({...farmSky(frame),marketWeather:marketWeather.sky})
      if(dialog?.section==='forecast')dialog.onClock?.(frame)
    }
  },
  confirmed(c,s,frame){
    void tick(c,s,frame)
    void checkAccount(c,s,frame)
  }
})
function pulse(force=false){
  if(document.hidden)return
  const c=session
  if(!c)return
  if(!c.state.playing||packs){
    hudClock.reset()
    void tick(c,c.state)
    return
  }
  return hudClock.pulse(c,force)
}

function available(c,s){
  return c===session&&s===c.state&&!document.hidden&&!review.open&&!submitting&&!refreshing&&!packs&&!c.pending()
}
async function checkAccount(c,s,frame){
  if(!available(c,s))return
  const change=await accountWatch.scan(c,frame)
  if(!change||!available(c,s))return
  // Let the user finish a draft before remounting its panel.
  if(panel.open&&!['bag','tasks','journal','album','account','vitals','forecast'].includes(dialog?.section))return
  await refresh(false,undefined,change)
}
// Slow mail, vitality and scouting calls run independently. Each has at
// most one pending request per snapshot and can only update that snapshot.
const auxiliary=new WeakMap()
function background(s,key,run){
  if(!auxiliary.has(s))auxiliary.set(s,new Set())
  const active=auxiliary.get(s)
  if(active.has(key))return
  active.add(key)
  void run().catch(()=>{}).finally(()=>active.delete(key))
}
function maintain(c,s,frame,before,now){
  if(!available(c,s))return
  const at={blockTag:frame.blockTag},view={c:c.readAt?.(frame.blockTag)??c.c,account:c.account,a:c.a,state:s}
  const scene=sceneKind
  if(!panel.open&&world)void hydrateVisible(view,s,frame,scene,()=>available(c,s)&&sceneKind===scene&&!panel.open,
    patch=>world?.update(patch))
  if(s.vitals&&(s.vitals.sleeping||dialog?.section==='vitals'||now-lastVitals>=12000)){
    background(s,'vitals',async()=>{
      const next=await readVitals(view.c,c.account,at)
      if(!available(c,s))return
      if(!next||next.sleeping!==s.vitals.sleeping||next.house!==s.vitals.house||
          next.revision!==s.vitals.revision||next.satiety>s.vitals.satiety)
        return refresh(false,undefined,{scope:'vitals'})
      lastVitals=now
      s.vitals=next
      statusHud(next)
    })
  }
  if(now-lastMail>=10000&&view.c.PaidDraw&&dialog?.section!=='mailbox'){
    background(s,'mail',async()=>{
      lastMail=now
      const mail=await hasMail(view,s.journey.draws[1].equippedToken,at)
      if(available(c,s)&&mail!==s.mail&&dialog?.section!=='mailbox'){s.mail=mail;world?.update({mail})}
    })
  }
  const camp=s.ranch.camp
  const waitingResult=camp.visit.stage===1||camp.visit.stage===3
  const boundary=[camp.until,camp.visit.deadline].some(n=>n&&before.tick<n&&frame.tick>=n)
  const phase=frame.calendar.phase!==before.calendar.phase
  if(boundary||phase||(!panel.open||dialog?.section==='camp')&&now-lastScout>=(waitingResult?3300:9000)){
    background(s,'scout',async()=>{
      lastScout=now
      const changed=await scoutChanged(view,frame)
      if(available(c,s)&&(changed||boundary))return refresh(false,undefined,{scope:'camp'})
    })
  }
}
async function tick(c,s,head){
  if(c!==session||s!==c.state||document.hidden||review.open||refreshing||maintenance===c||submitting)return
  const now=Date.now()
  if(!s.playing||packs){
    if(!panel.open&&s.journey.draws?.some(e=>e.state===2)&&now-waiting>=(s.journey.draws.some(e=>e.bundled&&e.state===2)||repeatTrio(s.journey.draws)?3500:9000)){
      waiting=now
      await refresh(false,undefined,{scope:'draws'})
    }
    return
  }
  if(!head)return
  maintenance=c
  try{
    const frame=head.blockTag>(s.live||s).blockTag?await auditClock(c,s,head):null
    if(c!==session||s!==c.state||submitting||refreshing)return
    if(frame?.changed){await refresh();return}
    const before=s.live||s
    if(frame){
      s.live=frame
      showTrail()
      statusHud(s.vitals)
    }
    const live=s.live||s
    if(live.calendar.dayIndex!==s.calendar.dayIndex&&
      (!panel.open||['pen','tasks','npc','journal'].includes(dialog?.section)||dialog?.section==='plot'&&s.journey.garden.plots[dialog.detail.plot]?.used)){
      await refresh()
    }else if(frame){
      if(dialog?.section!=='forecast')dialog?.onClock?.(frame)
      maintain(c,s,frame,before,now)
    }
  }catch{
    // A slow optional read must not stop the clock or mark a payment as failed.
    if(c===session&&c.state===s)badge?.set('')
  }
  finally{if(maintenance===c)maintenance=null}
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
title({practiceOnly,editorMode})
// A route link selects terrain only in practice. It never changes wallet equipment.
const trail=practiceOnly?new URLSearchParams(location.search).get('trail'):null
const previewLocation=new URLSearchParams(location.search)
const interior=practiceOnly&&/^(0-0|1-[0-2]|2-[0-4])$/.test(previewLocation.get('interior'))?previewLocation.get('interior'):null
const startWardrobe=practiceOnly&&previewLocation.get('wardrobe')==='1'
const startWorkshop=practiceOnly&&previewLocation.get('workshop')==='1'
const startPlaza=startWorkshop||practiceOnly&&previewLocation.get('plaza')==='1'||editorMode&&['beer','menu'].some(key=>previewLocation.get(key)==='1')
const requestedSpot=previewLocation.get('spot')
const inside=/^(inside|upper)-(tavern|forge|tailor|furnisher|fishery)$/.test(requestedSpot)
const plazaSpot=startPlaza&&(inside||['forge','stalls','trade','benches','news','west','camp','south','north','east','bridge','fishery','riverfront','woodpath','tailor','furnisher'].includes(requestedSpot))?requestedSpot:''
const startRegion=/^[012]$/.test(trail)?Number(trail):undefined
function startingDesign(d){
  if(!editorMode||startRegion===undefined)return d
  const house=previewLocation.get('house')
  const scene=previewLocation.get('district')==='ranch'?'ranch':'farm'
  const selection={...d.selection,scene,region:startRegion}
  if(/^[012]$/.test(house))selection.house=Number(house)
  return {...d,selection}
}
async function boot(){
  $('play').disabled=true
  try{
    assets=await resources()
    baseDesign=design=editorMode?startingDesign(await readDesign(assets.data.rows)):publishedDesign(assets.data.rows)
    if(practiceOnly&&!editorMode)baseDesign=design=withGenesisCards(baseDesign)
    // RC7 Genesis confirmed both ERC-1155 directories at Base Sepolia block 77121421.
    // Preserve the release manifest, live rule reads, editor drafts and per-token art.
    if(!practiceOnly&&assets.m.tag==='ver-004-rc7'){
      for(const row of baseDesign.rows){
        const {collection,id}=row
        if(collection!=='Farm'&&collection!=='Items')continue
        const filename=BigInt(id).toString(16).padStart(64,'0')+'.json'
        row.metadata=new URL('../nft/metadata/'+collection+'/'+filename,import.meta.url).href
        row.image=new URL('../nft/images/'+collection+'/'+id+'.png',import.meta.url).href
      }
    }
    if(!practiceOnly)farmMemory=createFarmMemory(assets.m)
    menuArt()
    for(const link of document.querySelectorAll('#splash [data-open]'))link.disabled=false
    const direct=practiceOnly&&(interior||startWardrobe||startPlaza||startRegion!==undefined||previewLocation.has('farms')||previewLocation.get('character')==='none')
    if(!direct)arrival.home(design,practiceOnly?undefined:lastFarm())
    if(editorMode)watchDesign(assets.data.rows,next=>{
      baseDesign=design=next=startingDesign(next)
      menuArt()
      if(!direct||!connecting){
        if(['welcome','loading','activation','draw'].includes(arrival.phase()))arrival.paint(design)
      }
      if(lesson){lesson.art(next);return}
      if(['album','map','forecast'].includes(dialog?.section)&&panel.open)open(dialog.section,dialog.detail)
    },window,design)
    if(practiceOnly){
      if(!editorMode)playText.textContent='Practice Farm'
      $('network').textContent=editorMode?'Editor · No wallet':'Local practice · No wallet'
      $('play').onclick=tryActivation
      if(editorMode){
        // Keep the scene designer's shortcut independent of onboarding.
        button($('grove-offer'),'Play scene',()=>{
          if(design.selection.scene==='entry')return tryActivation()
          void enterPractice(design.selection.scene==='draw'?'draw':'scene')
        },'local-offer')
        const {resumeEditorDraw}=await import('./editor-draw.mjs?v=3dbdbf28b02f0a67')
        if(direct)await enterPractice()
        else if(previewLocation.get('draw')==='1'||(previewLocation.get('entry')!=='1'&&resumeEditorDraw(design)))await enterPractice('draw')
      }else if(direct)await enterPractice()
    }else{
      playText.textContent='Connect wallet'
      $('network').textContent='Base Sepolia'
      if(new URLSearchParams(location.search).get('sync')==='check'){
        const read=createWorldFeed({target:assets.m.addresses.Homestead,interface:new Interface(assets.data.abi.Homestead)})
        let height=0,left=12
        async function probe(){
          if(session||connecting||document.hidden)return
          try{
            const raw=await read(0,height)
            if(raw&&!session&&!connecting&&validWorld(raw.calendar,raw.weather)){
              height=raw.blockTag
              $('network').textContent='Base #'+height+' · '+raw.calendar.dayBlock+'/900'
            }
          }catch{
            if(!session&&!connecting)$('network').textContent='Base Sepolia · Read unavailable'
          }
          if(--left)setTimeout(probe,2000)
        }
        void probe()
      }
      $('play').onclick=select
    }
    if(!practiceOnly){
      setInterval(pulse,500)
      const resume=event=>{
        pulse(true)
        // Focusing a hotbar button from the farm iframe also fires focus.
        if(event.type==='focus'||document.hidden||!session||submitting)return
        const p=session.pending()
        if(!p||p.id===null)return
        if(refreshing)return retryConfirmation(session)
        clearTimeout(retryTimer)
        void send(undefined,true)
      }
      document.addEventListener('visibilitychange',resume)
      for(const event of ['focus','pageshow','online'])window.addEventListener(event,resume)
    }
  }catch(e){
    playText.textContent='Reload game'
    $('play').onclick=()=>location.reload()
    toast(message(e))
  }
  $('play').disabled=false
}
void boot()
