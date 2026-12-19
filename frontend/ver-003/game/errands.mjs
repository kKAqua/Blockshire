import {toolGauge} from './balance.mjs?v=003rc5'
import {rainNow,dayLength} from './clock.mjs'
import {operation, vendors} from './tool-actions.mjs?v=003rc5'

const unit=10n**18n
const money=value=>{
  const fraction=(value%unit).toString().padStart(18,'0').replace(/0+$/,'')
  return String(value/unit)+(fraction?'.'+fraction:'')+' SEED'
}
const bits=(n,mask)=>(Number(n)&mask)!==0
const labels=['characters','houses','farms','pets','seeds','crops','livestock','animal products',
  'fertilizer','items','feed','watering cans','buckets','hoes','hammers','sickles']
const same=(a,b)=>String(a)===String(b)
const matches=(t,u)=>t.day===u.day&&t.npcId===u.npcId
export function toolStatus(t){
  const {full:max,left,scale}=toolGauge(t)
  if(t.id>=7004)return left+' / '+max+' durability'
  const fill=t.id===7002?t.uses+' water units':t.uses+' bucket charges'
  return Number(left)/Number(scale)+' / '+t.limit+' durability · '+fill
}
export const purpose=id=>({
  7002:'Water crops with the can.',
  7003:'Fill animal troughs with the bucket.',
  7004:'Unlock new plots. A single expansion can use more than one hoe.',
  7005:'Spend hammer durability to unlock a pen with three spots.',
  7006:'Harvest crops or clear lost plants. Each plot uses sickle durability.',
})[id]
const todayWatered=(t,day)=>t.progress>0n&&t.lastWaterDay===day

export function canRecordRain(s,t){
  return t.water&&t.progress<t.units&&t.expiresDay>s.day&&!todayWatered(t,s.day)&&rainNow(s)&&
    s.journey.garden.plots.some(p=>p.used&&!p.dead&&!p.mature)
}
export function rainPlan(ctx,t){
  const validate=async()=>{
    if(!canRecordRain(ctx.state,t)||await ctx.c.NpcBoard.currentDay()!==ctx.state.day)
      throw Error('Refresh your tasks before recording rain.')
    await ctx.c.NpcBoard.recordRain.staticCall({from:ctx.account})
  }
  return {title:'Record rain',summary:'Count today’s rain toward all eligible watering streaks. No tool or SEED is spent. Network fees apply.',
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
  const resident=npcFor(detail?.npcId??2)
  const fail=el(board,'p','','warn')
  fail.hidden=true
  fail.setAttribute('role','status')

  function button(parent,text,run,secondary=false){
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
        fail.textContent='Check your wallet and refresh before trying again.'
        fail.scrollIntoView?.({block:'nearest'})
      }finally{busy=false;b.disabled=false}
    }
    return b
  }
  function image(parent,id){
    const url=row(id)?.image
    if(!url)return
    const art=el(parent,'img')
    art.alt=''
    art.src=url
  }
  function top(title){
    const bar=box(board,'row')
    el(bar,'h3',title)
    note(bar,'Day '+(s.day+1n)+' · '+tasks.length+' / 5 in progress')
    if(ctx.refresh)button(bar,'Refresh',()=>ctx.refresh(),true)
  }

  let rainButton=false
  function request(parent,t,active){
    const npc=npcFor(t.npcId)
    const card=el(parent,'article')
    const title=t.water?t.units===1n?'Water crops for one day':'Water crops for '+t.units+' days in a row':'Bring '+t.units+' × '+name(t.item)
    const remaining=t.expiresDay-s.day
    const ready=active&&t.progress>=t.units
    const paidToday=t.taken&&!tasks.some(u=>matches(t,u))
    const last='Deliver by the end of Day '+t.expiresDay+'.'
    const spot=box(card,'row')
    image(spot,t.water?7002:t.item)
    const copy=box(spot,'')
    note(copy,(npc?.name||'Former resident')+' · Day '+(t.day+1n))
    el(copy,'h3',title)
    el(card,'b','Reward · '+money(t.reward))
    if(paidToday){
      note(card,'Completed today. Visit again next game day.')
      return
    }
    if(t.water){
      if(!active)note(card,'Water a growing crop or record rain on it each game day after accepting. Missing a day resets your streak.')
      else {
        const watered=todayWatered(t,s.day)
        const possible=t.progress+remaining-(watered?1n:0n)>=t.units
        note(card,t.progress+' / '+t.units+' days · '+(ready?'Streak complete':watered?'Watered today':rainNow(s)?'Record today’s rain':'Water your crops today'))
        if(!possible)note(card,'There are too few days left to finish this streak.',true)
      }
    }else note(card,t.progress+' / '+t.units+' in your bag · Delivery consumes '+t.units+' × '+name(t.item)+'.')
    if(active){
      const bar=el(card,'progress')
      bar.max=Number(t.units)
      bar.value=Number(ready?t.units:t.progress)
      bar.setAttribute('aria-label',title)
    }
    note(card,last,remaining===1n&&!ready)
    const buttons=box(card,'actions')
    if(active){
      if(ready)button(buttons,'Deliver',()=>send({
        title:'Deliver to '+(npc?.name||'former resident'),
        summary:(t.water?'Your watering streak is complete.':'Spend '+t.units+' × '+name(t.item)+'.')+
          ' Receive '+money(t.reward)+'.',
        steps:[operation('deliver',t)]
      }))
      else if(t.water){
        if(todayWatered(t,s.day))note(card,'Come back tomorrow for the next day of your streak.')
        else if(!rainNow(s))note(card,'Fill your watering can at the farm well, then water a growing plot.')
        else if(!canRecordRain(s,t))note(card,'Plant a crop before recording today’s rain.')
        else if(rainButton)note(card,'Record rain once for all watering tasks.')
        else{
          rainButton=true
          note(card,'Your soil is already wet. Record rain once for all watering tasks. Network fees apply.')
          button(buttons,'Record rain',()=>send(rainPlan(ctx,t)))
        }
      }
      else button(buttons,'Player market',()=>open('market'),true)
      return
    }
    const reason=!npc?'This resident is away.':t.day!==s.day?'Refresh for today’s task.':
      s.jobs?'New tasks are paused.':tasks.length>=5?'Finish a task to free a slot.':
      t.reward>s.available?'The reward budget is full. Try again later.':''
    if(reason)note(card,reason,true)
    else button(buttons,'Accept',()=>send({
      title:'Accept · '+npc.name,
      summary:title+'. '+last+' Earn '+money(t.reward)+' on delivery.',
      steps:[operation('accept',t)]
    }))
  }

  function taskList(){
    top('In progress')
    if(tasks.length){
      const grid=box(board,'grid')
      for(const t of tasks)request(grid,t,true)
    }else el(board,'p','No tasks yet. Talk to a resident to get started.','muted')
    el(board,'h3','Today’s requests')
    note(board,'Each resident offers one task per game day. Accepted tasks last seven game days. One day is about '+dayLength(s.speed)+'.')
    const offers=box(board,'grid')
    for(const npc of s.npcs.filter(n=>n.enabled)){
      const t=s.offers.find(o=>o.npcId===npc.id&&o.day===s.day)
      if(!t)continue
      const card=el(offers,'article')
      el(card,'h3',npc.name)
      const active=tasks.some(u=>matches(t,u))
      note(card,t.taken?(active?'In progress':'Completed today'):
        (t.water?'Water crops for '+t.units+(t.units===1n?' day':' days'):t.units+' × '+name(t.item))+' · '+money(t.reward))
      button(box(card,'actions'),'Talk',()=>open('npc',{npcId:Number(npc.id)}),true)
    }
  }

  function workshop(npc){
    const entries=s.tools.map(t=>{
      const providers=vendors(s.npcs,t.id)
      const seller=providers.find(n=>n.id===npc.id)
      return {t,seller}
    }).filter(({seller})=>seller)
    if(!entries.length)return
    const top=box(board,'row')
    el(top,'h3','Starter tools')
    note(top,'One free claim per tool for this wallet. Gas applies.')
    const free=entries.filter(({t,seller})=>seller&&!t.claimed&&s.active&&!s.mint)
    if(free.length>1)button(top,'Claim '+free.length+' free tools',()=>send({
      title:'Claim starter tools',
      summary:'Use one free claim for each of these tools · '+free.map(({t})=>name(t.id)).join(', ')+'.',
      steps:free.map(({t,seller})=>operation('claim',t,seller.id,a))
    }))
    const grid=box(board,'grid')
    for(const {t,seller} of entries){
      const card=el(grid,'article'),spot=box(card,'row'),label=name(t.id)
      image(spot,t.id)
      const copy=box(spot,'')
      el(copy,'h3',label)
      note(copy,t.held+' owned · '+(t.claimed?'Free claim used':'Free claim unused'))
      if(t.held){
        const {full:durability,left}=toolGauge(t)
        const bar=el(card,'progress')
        bar.max=Number(durability)
        bar.value=Number(left)
        bar.setAttribute('aria-label',label+' durability')
        note(card,'Active tool · '+toolStatus(t))
      }else note(card,'New tool · '+t.limit+' durability')
      note(card,purpose(t.id))
      if(s.rules?.wear[t.id])note(card,'Base wear · '+s.rules.wear[t.id]+' durability per use')
      const locked=!seller?'No seller available.':!s.active?'Activate your wallet first.':s.mint?'Tool minting is paused.':''
      if(locked){note(card,locked,true);continue}
      const actions=box(card,'actions')
      if(!t.claimed)button(actions,'Claim free',()=>send({
        title:'Claim '+label,
        summary:'Receive one '+label+' from '+seller.name+'. This uses your free claim for this tool.',
        steps:[operation('claim',t,seller.id,a)]
      }))
      if(t.price>0n)note(card,'New '+label+' · '+money(t.price))
      if(!t.claimed)continue
      const blocked=s.trade?'Purchases are paused.':!t.price?'No current offer.':
        s.balance<t.price?'Not enough SEED.':''
      if(blocked){note(card,blocked,true);continue}
      const approve=s.allowance<t.price
      button(actions,'Buy · '+money(t.price),()=>send({
        title:'Buy '+label,
        summary:(approve?'Approve the Workshop for '+money(t.price)+'. ':'')+
          'Pay '+money(t.price)+' for one new '+label+' from '+seller.name+'.',
        steps:(approve?['approve','buy']:['buy']).map(action=>operation(action,t,seller.id,a))
      }))
    }
    note(board,'A tool breaks at zero durability. Wear follows the tool when transferred. Buy a replacement here or from another player.')
    const links=box(board,'actions')
    if(s.tools.some(t=>t.id<7004&&t.held>0n))note(board,'Fill your watering can and bucket at your farm well.')
    button(links,'Player market',()=>open('market'),true)
  }

  if(!s.playing){
    el(board,'p','Equip your character, house and farm first.','muted')
    return
  }
  if(section==='tasks')return taskList()
  const npc=resident
  if(!npc){
    el(board,'p','This resident is away. You can still deliver accepted tasks.','muted')
    button(box(board,'actions'),'My tasks',()=>open('tasks'))
    return
  }
  top(npc.name)
  const npcId=Number(npc.id)
  const offer=s.offers.find(t=>t.npcId===npc.id&&t.day===s.day)
  const accepted=tasks.filter(t=>t.npcId===npc.id)
  const trade=bits(npc.actions,3)&&Number(npc.categories)!==0
  const craft=bits(npc.actions,4)&&bits(npc.categories,0x500)
  const services=labels.filter((_,i)=>bits(npc.categories,1<<i))
  const talk=el(board,'article')
  const greeting=trade?'I handle '+services.join(', ')+'. ':''
  el(talk,'p',greeting+(offer&&!offer.taken?'Could you help me with something today?':
    accepted.length?'How are those errands going?':'Thanks for stopping by.'))
  const actions=box(talk,'actions')
  const tools=s.tools.some(t=>vendors(s.npcs,t.id).includes(npc))
  const atWorkshop=detail?.site==='market'
  if(trade&&(!tools||atWorkshop))button(actions,bits(npc.actions,1)?(bits(npc.actions,2)?'Buy & sell':'Shop'):'Sell goods',()=>open('store',{npcId}))
  if(craft)button(actions,'Craft supplies',()=>open('craft',{npcId}))
  button(actions,'My tasks',()=>open('tasks'),true)
  if(tools){
    if(atWorkshop)workshop(npc)
    else note(board,'Visit the Workshop in the Market to claim or buy tools.')
  }
  if(offer&&!accepted.some(t=>matches(t,offer))){
    el(board,'h3','Today’s request')
    request(board,offer,false)
  }
  if(accepted.length){
    el(board,'h3','In progress')
    const grid=box(board,'grid')
    for(const t of accepted)request(grid,t,true)
  }
}
