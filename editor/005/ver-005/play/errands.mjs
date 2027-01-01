import {renderBrew} from './beer-ui.mjs?v=d04b8ba9a86d74f4'
import {beerPlan} from './beer.mjs?v=d04b8ba9a86d74f4'
import {kitchenText} from './monetary.mjs?v=d04b8ba9a86d74f4'
import {panelTabs} from './panel-tabs.mjs?v=d04b8ba9a86d74f4'
import {mealPlan,renderMarket} from './market.mjs?v=d04b8ba9a86d74f4'
import {renderMenu} from './tavern.mjs?v=d04b8ba9a86d74f4'
import {readKitchen,menuSnapshot} from './commodity.mjs?v=d04b8ba9a86d74f4'
import {toolGauge} from './balance.mjs?v=d04b8ba9a86d74f4'
import {rainNow,dayLength} from './clock.mjs?v=d04b8ba9a86d74f4'
import {operation, vendors} from './tool-actions.mjs?v=d04b8ba9a86d74f4'
import {supportsAnimalBuyback} from './livestock.mjs?v=d04b8ba9a86d74f4'

const unit=10n**18n
const money=value=>{
  const fraction=(value%unit).toString().padStart(18,'0').replace(/0+$/,'')
  return String(value/unit)+(fraction?'.'+fraction:'')+' SEED'
}
const bits=(n,mask)=>(Number(n)&mask)!==0
const same=(a,b)=>String(a)===String(b)
const matches=(t,u)=>t.day===u.day&&t.npcId===u.npcId
export function toolStatus(t){
  const {full:max,left,scale}=toolGauge(t)
  if(t.id>=7004)return left+' / '+max+' durability'
  const fill=t.uses+(t.id===7002?' water unit':' bucket charge')+(Number(t.uses)===1?'':'s')
  return Number(left)/Number(scale)+' / '+t.limit+' durability · '+fill
}
export const purpose=id=>({
  7002:'Fill at the farm well. Water a growing crop on its plot.',
  7003:'Draw water at the well and refill an animal trough.',
  7004:'Open the next plot with SEED. If one hoe breaks, the next covers the rest.',
  7005:'Open a pen with three spots. Check the SEED and hammer cost at the gate.',
  7006:'Harvest a ripe crop or clear a dead plant to free its plot.',
})[id]
const todayWatered=(t,day)=>t.progress>0n&&t.lastWaterDay===day

export function canRecordRain(s,t){
  return t.water&&t.progress<t.units&&t.expiresDay>s.day&&!todayWatered(t,s.day)&&!s.tasks?.some(other=>other.water&&todayWatered(other,s.day))&&rainNow(s)&&
    s.journey.garden.plots.some(p=>p.used&&!p.dead&&!p.mature)
}
export function rainPlan(ctx,t){
  const validate=async()=>{
    if(!canRecordRain(ctx.state,t)||await ctx.c.NpcBoard.currentDay()!==ctx.state.day)
      throw Error('Refresh your tasks before recording rain.')
    const board=ctx.c.NpcBoard
    const key=ctx.state.farmRoster?.active
    if(key!=null)await board.atFarm.staticCall(BigInt(key),board.interface.encodeFunctionData('recordRain',[]),{from:ctx.account})
    else await board.recordRain.staticCall({from:ctx.account})
  }
  return {title:'Record rain',summary:'Count today’s rain toward one watering task. No tool or SEED is spent. Network fees apply.',
    steps:[{target:'NpcBoard',method:'recordRain',args:[]}],validate}
}

function el(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  if(cls)node.className=cls
  parent.append(node)
  return node
}
const box=(parent,cls)=>el(parent,'div',null,cls)
const note=(parent,text,warn=false)=>el(parent,'small',text,warn?'warn':'muted')

// Read the first tool in use, not total durability across a stack.
// Remaining water may exceed a newly reduced capacity. Keep the full value
// in the label and only clamp the width of the graphic.
function meter(parent,kind,label,value,limit,caption){
  const line=box(parent,'kit-meter '+kind)
  el(line,'span',caption)
  const bar=el(line,'progress')
  bar.max=Number(limit)
  bar.value=Math.min(Number(value),bar.max)
  bar.setAttribute('aria-label',label)
  bar.setAttribute('aria-valuetext',caption)
}
export function toolReadout(parent,s,t,name){
  const {left,scale,full}=toolGauge(t)
  if(t.held){
    meter(parent,left*5n<=full?'kit-low':'kit-life',name+' durability',left,full,
      'Durability · '+Number(left)/Number(scale)+' / '+t.limit)
  }else note(parent,'New tool · '+t.limit+' durability')
  const vessel=t.id===7002?s.gearRules?.can:t.id===7003?s.gearRules?.bucket:null
  if(vessel?.uses){
    const type=t.id===7002?'Water units':'Trough fills'
    if(!t.held)note(parent,type+' per refill · '+vessel.uses)
    else{
      meter(parent,'kit-water',name+' water',t.uses,vessel.uses,type+' · '+t.uses+' / '+vessel.uses)
      if(!t.uses)note(parent,'Empty · Refill at the farm well.',true)
      else if(t.uses>vessel.uses)note(parent,'Stored water is still usable above the new capacity.')
    }
  }
  const wear=s.rules?.wear?.[t.id]
  if(wear){
    note(parent,'Base wear · '+wear+' per '+(t.id===7006?'plot':t.id===7003?'trough fill':'watering'))
    if(t.held&&t.id===7006&&left<=wear)note(parent,left===wear?
      'The next use breaks this sickle.':t.held>1n?'The next use needs another sickle in your bag.':'Bring another sickle to cover the next use.',true)
  }
  if(t.id===7005&&t.limit===1n)note(parent,'One use breaks this hammer.')
}

export function renderToolRack(host,{state:s,rows}){
  if(!s.tools?.length)return
  const rack=box(host,'tool-rack')
  const held=s.tools.filter(t=>t.held>0n).length
  const header=box(rack,'kit-header')
  el(header,'h3','Field tools')
  note(header,held+' / '+s.tools.length+' in bag')
  const slots=box(rack,'kit-slots')
  const detail=box(rack,'kit-detail')
  detail.setAttribute('aria-live','polite')
  const controls=[]
  function select(tool,name){
    for(const {t,control} of controls)control.setAttribute('aria-pressed',String(t===tool))
    detail.replaceChildren()
    const copy=box(detail,'kit-copy')
    el(copy,'h3',name)
    note(copy,purpose(tool.id))
    const status=box(detail,'kit-status')
    toolReadout(status,s,tool,name)
    if(tool.held)note(copy,tool.held>1n?tool.held+' owned · Showing active tool':'In bag')
    const providers=vendors(s.npcs||[],tool.id)
    const source=!s.active?'Activation required.':!providers.length?'No tool seller is available.':
      s.mint?'Workshop minting paused.':!tool.claimed?'Free claim at the Workshop':
      s.trade?'Workshop purchases paused.':tool.price?'Workshop replacement · '+money(tool.price):'No Workshop offer.'
    note(copy,source,!tool.held)
  }
  for(const t of s.tools){
    const row=rows.find(r=>r.collection==='Items'&&same(r.id,t.id))
    const name=row?.name||'Tool #'+t.id
    const control=el(slots,'button',null,'kit-slot'+(t.held?'':' kit-missing'))
    control.type='button'
    control.setAttribute('aria-label',name+' · '+(t.held?toolStatus(t):'Not in bag'))
    control.onclick=()=>select(t,name)
    if(row?.image){
      const icon=el(control,'img')
      icon.src=row.image
      icon.alt=''
    }
    el(control,'span',['Can','Bucket','Hoe','Hammer','Sickle'][t.id-7002])
    const level=el(control,'progress')
    const {left,full}=toolGauge(t)
    level.max=Number(full)
    level.value=t.held?Number(left):0
    if(t.held&&left*5n<=full)level.className='kit-low'
    level.setAttribute('aria-hidden','true')
    controls.push({t,control,name})
  }
  const chosen=controls.find(({t})=>t.held)||controls[0]
  select(chosen.t,chosen.name)
}

// availability already caps the world allowance at the uncommitted task
// funds. Compare it with the daily headroom at the same block to tell why.
async function readRewards(ctx){
  const {account,state}=ctx
  const blockTag=await ctx.provider.getBlockNumber()
  const at={blockTag},board=(ctx.readAt?.(blockTag)??ctx.c).NpcBoard
  const [paid,room,day]=await Promise.all([
    board.budget(account,at),board.availability(account,at),board.currentDay(at)
  ])
  if(day!==state.day)return {error:'Refresh for today’s requests.'}
  const personal=room.walletAvailable,world=room.globalAvailable
  const daily=paid.globalLimit-paid.globalSpent-room.globalReserved
  const available=personal<world?personal:world
  const shared=world<daily?'Task funds':'World limit'
  const reason=personal===world?'Personal limit & '+shared.toLowerCase():personal<world?'Personal limit':shared
  return {paid,room,personal,world,available,reason}
}

export function renderErrands(host,ctx){
  const {state:s,rows,section,detail,open,send,a}=ctx
  const board=box(document.createDocumentFragment(),'')
  host.replaceChildren(board)
  board.style.display='contents'
  let busy=false
  const npcFor=id=>s.npcs.find(n=>n.enabled&&same(id,n.id))
  const row=id=>rows.find(r=>r.collection===(id>=7000?'Items':'Farm')&&same(r.id,id))
  const name=id=>row(id)?.name||'Item #'+id
  const tasks=s.tasks.filter(t=>t.expiresDay>s.day).sort((a,b)=>Number(a.expiresDay-b.expiresDay))
  const fail=el(board,'p','','warn')
  fail.hidden=true
  fail.setAttribute('role','status')

  function button(parent,text,run,secondary=false,error='Check your wallet and refresh before trying again.'){
    const b=el(parent,'button',text,secondary?'secondary':'')
    b.type='button'
    b.onclick=async()=>{
      if(busy||board.parentNode!==host)return
      busy=true
      b.disabled=true
      fail.hidden=true
      try{await run()}
      catch{
        fail.hidden=false
        fail.textContent=error
        fail.scrollIntoView?.({block:'nearest'})
      }finally{busy=false;b.disabled=false}
    }
    return b
  }
  function talk(parent,id){
    const b=button(parent,'Talk',()=>{
      const npcId=Number(id)
      if(!ctx.walkToNpc)return open('npc',{npcId})
      if(!ctx.walkToNpc(npcId))throw Error('Route unavailable')
    },true,'This route is unavailable. Try again when the path is clear.')
    b.title='Walk to '+(npcFor(id)?.name||'the request counter')
  }
  function image(parent,id){
    const url=row(id)?.image
    if(!url)return
    const art=el(parent,'img')
    art.alt=''
    art.src=url
  }
  // Keep accepted tasks interactive while rewards load. Do not make the
  // wallet read these getters for unrelated services like the Workshop.
  const summaries=[],newRequests=[]
  let pending
  function checkRewards(){
    if(pending)return pending
    function update(b){
      if(board.parentNode!==host)return
      for(const summary of summaries){
        summary.textContent=''
        if(b.error){note(summary,b.error,true);continue}
        const {paid,room,personal,world}=b
        el(summary,'b','Personal · '+money(personal)+' left / World · '+money(world)+' left')
        const info=el(summary,'details',null,'npc-fold')
        el(info,'summary','Daily rewards & reservations')
        note(info,'Personal · '+money(paid.walletLimit)+' limit · '+money(paid.walletSpent)+' paid · '+money(room.walletReserved)+' reserved')
        note(info,'World · '+money(paid.globalLimit)+' limit · '+money(paid.globalSpent)+' paid · '+money(room.globalReserved)+' reserved')
        note(info,'All residents share these limits. Paid totals reset at 00:00 UTC. Active tasks keep their reservations across resets.')
        note(info,'Delivery moves a reward from reserved to paid. Expiry frees it. Available task funds can also limit world rewards.')
      }
      if(!b.error)for(const offer of newRequests.splice(0))offer(b)
    }
    if(!ctx.account)return update({available:s.available,reason:'Reward limit'})
    pending=readRewards(ctx).then(update,()=>update({error:'Could not check rewards. Refresh to try again.'}))
    return pending
  }
  function newRequest(card,t,ready){
    const reason=!npcFor(t.npcId)?'This resident is away.':t.day!==s.day?'Refresh for today’s task.':
      s.jobs?'New tasks are paused.':tasks.length>=5?'Finish a task to free a slot.':''
    if(reason)return note(card,reason,true)
    newRequests.push(b=>{
      if(t.reward>b.available)note(card,b.reason+' · '+money(t.reward-b.available)+' short',true)
      else ready()
    })
  }
  function top(parent){
    const bar=box(parent,'kit-header npc-meta')
    note(bar,'Day '+(s.day+1n)+' · '+tasks.length+' / 5 in progress')
    if(ctx.refresh)button(bar,'Refresh',()=>ctx.refresh(),true)
    if(ctx.account){
      const summary=el(parent,'div','Checking rewards…','npc-stock')
      summary.setAttribute('role','status')
      summaries.push(summary)
    }
  }

  let rainButton=false
  function request(parent,t,active){
    const npc=npcFor(t.npcId)
    const card=el(parent,'article')
    const title=t.water?t.units===1n?'Water crops for one day':'Water crops for '+t.units+' different game days':'Bring '+t.units+' × '+name(t.item)
    const remaining=t.expiresDay-s.day
    const ready=active&&t.progress>=t.units
    const paidToday=t.taken&&!tasks.some(u=>matches(t,u))
    const last='Deliver by the end of Day '+t.expiresDay+'.'
    const spot=box(card,'row npc-request')
    image(spot,t.water?7002:t.item)
    const copy=box(spot,'')
    if(section==='tasks')note(copy,(npc?.name||'Former resident')+' · Day '+(t.day+1n))
    el(copy,'h3',title)
    if(paidToday){
      note(card,'Completed today. Visit again next game day.')
      return
    }
    if(!t.reward){note(card,t.stockPause||'This request is paused. Check back another day.',true);return}
    el(card,'b','Reward · '+money(t.reward))
    const rules=el(card,'details',null,'npc-fold')
    el(rules,'summary',t.water?'Watering rules':'What counts?')
    if(t.water){
      note(rules,'Water a growing crop or record rain. One task advances per game day. Days need not be consecutive. Collect at most one watering reward per UTC day.')
      if(!active)note(card,'Water crops or record rain on separate days.')
      else {
        const watered=todayWatered(t,s.day)
        const possible=t.progress+remaining-(watered?1n:0n)>=t.units
        note(card,t.progress+' / '+t.units+' days · '+(ready?'Watering complete':watered?'Watered today':rainNow(s)?'Record today’s rain':'Water your crops today'))
        if(!possible)note(card,'There are too few days left to finish this task.',true)
      }
    }else{
      note(card,active?t.progress+' / '+t.units+' eligible':'Harvest or craft after accepting.')
      note(rules,'Purchased goods and earlier inventory do not qualify. Delivery consumes the goods and their eligibility.')
    }
    if(active){
      const bar=el(card,'progress')
      bar.max=Number(t.units)
      bar.value=Number(ready?t.units:t.progress)
      bar.setAttribute('aria-label',title)
    }
    note(card,last,remaining===1n&&!ready)
    const buttons=box(card,'actions')
    if(active){
      if(section==='tasks')talk(buttons,t.npcId)
      if(ready&&section==='tasks')return note(card,'Ready to deliver. Talk to the resident to turn it in.')
      if(ready)button(buttons,'Deliver',()=>send({
        title:'Deliver to '+(npc?.name||'former resident'),
        summary:(t.water?'Watering complete. One watering payout per UTC day.':'Spend '+t.units+' × '+name(t.item)+'.')+
          ' Receive '+money(t.reward)+'.',
        steps:[operation('deliver',t)]
      }))
      else if(t.water){
        if(tasks.some(other=>other.water&&todayWatered(other,s.day)))note(card,'Today’s watering has been recorded. Return another game day.')
        else if(!rainNow(s))note(card,'Fill your watering can at the farm well, then water a growing plot.')
        else if(!canRecordRain(s,t))note(card,'Plant a crop before recording today’s rain.')
        else if(rainButton)note(card,'Rain advances one eligible task per game day.')
        else{
          rainButton=true
          note(card,'Your soil is already wet. Rain advances one eligible task per game day. Network fees apply.')
          button(buttons,'Record rain',()=>send(rainPlan(ctx,t)))
        }
      }
      else note(card,'Harvest or craft the remaining units before delivery.')
      return
    }
    newRequest(card,t,()=>button(buttons,'Accept',()=>send({
      title:'Accept · '+npc.name,
      summary:title+'. '+last+' Earn '+money(t.reward)+' on delivery.',
      steps:[operation('accept',t)]
    })))
  }

  function taskList(){
    const {panes}=panelTabs(board,[['active','In progress'],['offers','Today’s requests']],{
      label:'Tasks',initial:detail?.taskPage||(tasks.length?'active':'offers'),onChange:key=>{if(detail)detail.taskPage=key}
    })
    top(panes.active)
    top(panes.offers)
    if(tasks.length){
      const grid=box(panes.active,'grid')
      for(const t of tasks)request(grid,t,true)
    }else el(panes.active,'p','No active tasks. Choose a request to get started.','muted')
    note(panes.offers,'Requests last seven game days. One day is about '+dayLength(s.speed)+'.')
    const offers=box(panes.offers,'grid')
    for(const npc of s.npcs.filter(n=>n.enabled)){
      const t=s.offers.find(o=>o.npcId===npc.id&&o.day===s.day)
      if(!t)continue
      const card=el(offers,'article')
      el(card,'h3',npc.name)
      const active=tasks.some(u=>matches(t,u))
      note(card,t.taken?(active?'In progress':'Completed today'):
        !t.reward?(t.water?'Watering':name(t.item))+' · '+(t.stockPause||'Requests paused.'):
        (t.water?'Water crops for '+t.units+(t.units===1n?' day':' days'):t.units+' × '+name(t.item))+' · '+money(t.reward))
      if(active)talk(box(card,'actions'),npc.id)
      else if(!t.taken&&t.reward)newRequest(card,t,()=>talk(box(card,'actions'),npc.id))
    }
    return checkRewards()
  }

  function workshop(parent,npc){
    const entries=s.tools.map(t=>{
      const providers=vendors(s.npcs,t.id)
      const seller=providers.find(n=>n.id===npc.id)
      return {t,seller}
    }).filter(({seller})=>seller)
    if(!entries.length)return
    const top=box(parent,'kit-header kit-offer')
    const copy=box(top,'kit-copy')
    el(copy,'h3','Starter tools')
    note(copy,'Each wallet gets one of each tool free. Network fees apply.')
    const free=entries.filter(({t})=>!t.claimed&&s.active&&!s.mint)
    if(free.length>1)button(top,'Claim '+free.length+' free tools',()=>send({
      title:'Claim starter tools',
      summary:'Use one free claim for each of these tools · '+free.map(({t})=>name(t.id)).join(', ')+'.',
      steps:free.map(({t,seller})=>operation('claim',t,seller.id,a))
    }))
    const list=box(parent,'kit-offers')
    for(const {t,seller} of entries){
      const card=el(list,'article',null,'kit-offer-row')
      const icon=box(card,'kit-icon'),label=name(t.id)
      image(icon,t.id)
      const info=box(card,'kit-copy')
      el(info,'h3',label)
      note(info,t.held+' owned')
      const more=el(card,'details',null,'npc-fold')
      el(more,'summary','Tool details')
      note(more,purpose(t.id))
      const status=box(more,'kit-status')
      toolReadout(status,s,t,label)
      const actions=box(card,'kit-buy')
      const locked=!s.active?'Activate your wallet first.':s.mint?'Tool minting is paused.':''
      if(locked){note(actions,locked,true);continue}
      if(!t.claimed){
        button(actions,'Claim free',()=>send({
          title:'Claim '+label,
          summary:'Receive one '+label+' from '+seller.name+'. This uses your free claim for this tool.',
          steps:[operation('claim',t,seller.id,a)]
        }))
        if(t.price>0n&&!s.trade)note(actions,'Next one · '+money(t.price))
        continue
      }
      const blocked=s.trade?'Purchases are paused.':!t.price?'No current offer.':
        s.balance<t.price?'Price · '+money(t.price)+'. Not enough SEED.':''
      if(blocked){note(actions,blocked,true);continue}
      const approve=s.allowance<t.price
      button(actions,'Buy · '+money(t.price),()=>send({
        title:'Buy '+label,
        summary:(approve?'Approve the Workshop for '+money(t.price)+'. ':'')+
          'Pay '+money(t.price)+' for one new '+label+' from '+seller.name+'.',
        steps:(approve?['approve','buy']:['buy']).map(action=>operation(action,t,seller.id,a))
      }))
    }
    const notes=el(parent,'details',null,'npc-fold')
    el(notes,'summary','Wear & replacement')
    note(notes,'A tool breaks at zero durability. Wear follows the tool when transferred. Buy a replacement here or from another player.')
    const links=box(parent,'actions')
    if(s.tools.some(t=>t.id<7004&&t.held>0n))note(notes,'Fill your watering can and bucket at your farm well.')
    button(links,'Player market',()=>open('market'),true)
  }

  if(!s.playing){
    el(board,'p','Equip your character, house and farm first.','muted')
    return
  }
  if(section==='tasks')return taskList()
  if(section!=='npc'||detail?.npcId==null)return
  const npcId=Number(detail.npcId)
  const npc=npcFor(npcId)
  // A retired resident disappears from the daily board. Their counter can
  // still receive previously accepted requests, without offering services.
  const offer=npc&&s.offers.find(t=>t.npcId===npc.id&&t.day===s.day)
  const accepted=tasks.filter(t=>same(t.npcId,npcId))
  const tools=npc&&s.tools.some(t=>vendors(s.npcs,t.id).includes(npc))
  const atWorkshop=detail?.site==='market'
  const trade=npc&&bits(npc.actions,3)&&Number(npc.categories)!==0&&(!tools||atWorkshop)
  const buyback=npc&&bits(npc.actions,2)&&bits(npc.categories,64)&&supportsAnimalBuyback(ctx.c)
  const craft=npc&&bits(npc.actions,4)&&bits(npc.categories,0x500)
  const kitchen=npc&&npcId===1&&ctx.c?.Monetary?.kitchen
  const routes=[]
  if(kitchen&&ctx.c.Village)routes.push(['menu','Menu'])
  if(kitchen&&s.beer&&bits(npc.actions,1)&&bits(npc.categories,128))routes.push(['brew','Brew'])
  if(tools)routes.push(['tools','Tools'])
  if(trade||buyback)routes.push(['trade','Trade'])
  if(craft)routes.push(['craft','Craft'])
  routes.push(['tasks','Tasks'])
  // Shop reads are deferred until the player visits that counter.
  const initial=routes.some(([key])=>key===detail?.npcPage)?detail.npcPage:routes[0][0]
  const {panes}=panelTabs(board,routes,{label:npc?.name||'Former resident',initial,onChange:key=>{
    if(detail)detail.npcPage=key
    return key==='tasks'?checkRewards():showService(key)
  }})
  const service={}
  function showService(key){
    const outlet=service[key]
    if(!outlet||outlet.firstChild||s.balance==null)return
    const section=key==='trade'?'store':'craft'
    return renderMarket(outlet,{...ctx,section,detail:detail?.npcId!=null?detail:{npcId},embedded:true})
  }
  if(panes.trade){
    if(buyback)button(box(panes.trade,'actions'),'Sell animals',()=>open('store',{npcId,animalTab:'buyback'}),true)
    if(trade&&(!buyback||Number(npc.categories)!==64))service.trade=box(panes.trade,'stack')
  }
  if(panes.craft)service.craft=box(panes.craft,'stack')
  if(kitchen){
    if(panes.menu){
      const menu=box(panes.menu,'npc-menu')
      async function refresh(){
        menu.replaceChildren()
        const status=note(menu,'Checking ingredients and prices…')
        try{
          const snapshot=await menuSnapshot(ctx)
          if(board.parentNode!==host||status.parentNode!==menu)return
          menu.replaceChildren()
          renderMenu(menu,{...snapshot,available:s.playing!==false,refresh,
            openBag:()=>open('vitals',{statusTab:'food'}),onBuy:async q=>{
            if(busy||board.parentNode!==host)return
            busy=true
            try{
              const plan=await mealPlan(ctx,q,snapshot.vitals)
              if(board.parentNode===host&&!panes.menu.hidden)await send(plan)
            }finally{busy=false}
          }})
        }catch{
          status.textContent='Menu unavailable.'
          button(menu,'Refresh menu',refresh,true)
        }
      }
      refresh()
    }
    if(panes.brew)renderBrew(panes.brew,{
      rows:ctx.rows,beer:s.beer,paused:s.trade,wheat:s.journey.garden.stock[16],bag:()=>open('bag',{bagTab:'goods',bagItem:'Farm:6100'}),
      brew:async n=>{
        if(busy||board.parentNode!==host)return
        busy=true
        try{
          const plan=await beerPlan(ctx,s.beer,'brew',n)
          if(board.parentNode===host&&!panes.brew.hidden)await send(plan)
        }finally{busy=false}
      }
    })
    const card=el(panes.menu||panes.brew||panes.trade||panes.tasks,'details',null,'npc-fold')
    el(card,'summary','Tavern kitchen')
    const status=note(card,'Reading the latest service…')
    note(card,'Each active farm brings one order. The kitchen uses surplus market goods before the village takes its share.')
    readKitchen(ctx.c.Monetary,s.blockTag).then(info=>{
      if(board.parentNode===host)status.textContent=kitchenText(info)
    }).catch(()=>{status.textContent='Kitchen records unavailable. Refresh to try again.'})
  }
  if(tools){
    if(atWorkshop)workshop(panes.tools,npc)
    else note(panes.tools,'Visit the Workshop in the Market to claim or buy tools.')
  }
  const jobs=panes.tasks
  top(jobs)
  if(!npc)note(jobs,'This resident is away. Only previously accepted tasks can be delivered here.')
  if(offer&&!accepted.some(t=>matches(t,offer))){
    el(jobs,'h3','Today’s request')
    request(jobs,offer,false)
  }
  if(accepted.length){
    el(jobs,'h3','In progress')
    const grid=box(jobs,'grid')
    for(const t of accepted)request(grid,t,true)
  }
  if(!offer&&!accepted.length)note(jobs,'No requests here today.')
  button(box(jobs,'actions'),'My tasks',()=>open('tasks'),true)
  return initial==='tasks'?checkRewards():showService(initial)
}
