// The displayed garden is a pinned snapshot. Check purchases and plot identity
// again before asking the wallet, including after interrupted multi-step actions.
const unit = 10n ** 18n
const can = 7002, bucket = 7003
const home = (method,...args) => ({target:'Homestead',method,args})
const draw = id => ({target:'Workshop',method:'drawWater',args:[id]})
const valid = (i,n) => Number.isInteger(i) && i >= 0 && i < n
const check = (ok,msg = 'The field changed. Refresh the farm.') => { if (!ok) throw Error(msg) }
const item = (rows,id) => rows.find(x=>x.collection === (id>=7000?'Items':'Farm') && Number(x.id)===id)
const title = (rows,id) => item(rows,id)?.name || 'Item #'+id
const settings = (genesis,id) => id===can ? genesis.can : genesis.bucket
const tool = (state,id) => state.tools.find(t=>t.id===id)
const percent = (n,max) => Number(n*1000n/max)/10+'%'
function time(ticks) {
  // Ver. 002 runs at 1×. The well and crop timers use actual block counts.
  const seconds=Number(ticks)*2, h=Math.floor(seconds/3600), m=Math.floor(seconds/60)%60
  if (h) return h+'h'+(m?' '+m+'m':'')
  return m ? m+'m' : seconds+'s'
}

async function fill(ctx,id,only) {
  check(id===can || id===bucket)
  const {c,account,genesis,state} = ctx
  const [held,uses,level] = await Promise.all([
    c.Items.balanceOf(account,id),c.Workshop.usesLeft(account,id),c.Workshop.wellLevel(account),
  ])
  check(held>0n,'Visit the workshop for a tool.')
  if (uses) {
    check(!only,'This tool already has water.')
    return []
  }
  check(only || !tool(state,id).uses,'The can is empty. Refresh before drawing water.')
  const cost=state.journey.garden.capacity*BigInt(settings(genesis,id).costBps)/10000n
  check(level>=cost,'The well needs more time to refill.')
  return [draw(id)]
}

export async function planField(ctx,action,{plot,crop,id}={}) {
  const {c,a,account,state,genesis,rows}=ctx
  const g=state.journey?.garden, h=c.Homestead
  check(g && state.playing && state.account===account)
  if(action==='fill') {
    const steps=await fill(ctx,id,true), spec=settings(genesis,id)
    return {title:'Fill '+title(rows,id),summary:'Use '+spec.costBps/100+'% of the well for '+spec.uses+
      (spec.uses===1?' charge.':' charges.')+' Filling uses no durability.',steps}
  }
  check(valid(plot,9))
  const p=g.plots[plot], place='plot '+(plot+1)
  const [bed,mature]=await h.inspect(account,plot)
  if(action==='plant') {
    check(!p.used && !bed.clock.duration && valid(crop,16))
    const spec=genesis.crops[crop], name=title(rows,4000+crop)
    check(spec[g.climate]>0,'This crop needs a different climate.')
    const held=await c.Farm.balanceOf(account,3000+crop), cost=BigInt(spec.seedCost)*unit
    const steps=[]
    check(!!held===!!g.stock[crop],'Your seed supply changed. Refresh the farm.')
    let summary='Plant one '+name+' seed from your bag on '+place+'.'
    if(!held) {
      const [paused,allowed,balance,live]=await Promise.all([
        c.RoundPolicy.paused(4),c.Seed.allowance(account,a.Homestead),c.Seed.balanceOf(account),h.crops(crop),
      ])
      check(!paused && !state.trade,'The seed shop is paused.')
      check(cost>0n && cost===live.seedCost*unit && balance>=cost,'Check the seed price and your SEED balance.')
      check(live[g.climate]>0n)
      if(allowed<cost) steps.push({target:'Seed',method:'approve',args:[a.Homestead,cost]})
      steps.push(home('buy',3000+crop,1))
      summary=(allowed<cost?'Approve exactly '+spec.seedCost+' SEED. ':'')+
        'Buy one '+name+' seed for '+spec.seedCost+' SEED and plant it on '+place+'.'
    }
    steps.push(home('plant',plot,crop))
    return {title:'Plant '+name,summary:summary+' This farm stays equipped until all plots are clear.',steps}
  }
  check(p.used && bed.clock.duration && bed.plantedAt===p.plantedAt && Number(bed.crop)===p.crop)
  const name=title(rows,4000+p.crop), dead=bed.dead || bed.weatherDead
  check(dead===p.dead && mature===p.mature)
  if(action==='harvest') {
    check(mature || dead)
    const outcome=await h.cropOutcome(account,plot)
    check(outcome.resolved && outcome.dead===dead)
    return {title:dead?'Clear plot':'Harvest '+name,
      summary:dead?'Clear the lost crop on '+place+'. No produce remains.':
        'Collect '+outcome.units+' × '+name+' from '+place+'.',steps:[home('harvest',plot)]}
  }
  check(!mature && !dead)
  if(action==='fertilize') {
    check(!bed.fertilized && state.items[0]>0n && await c.Items.balanceOf(account,7000)>0n,
      'Check your fertilizer supply and refresh this plot.')
    return {title:'Fertilize '+name,summary:'Use one fertilizer on '+place+'. Fertilizer works once per crop.',
      steps:[home('fertilize',plot)]}
  }
  check(action==='water' && bed.hydratedAt===p.hydratedAt && bed.watered===p.watered)
  const steps=await fill(ctx,can,false)
  const prefix=steps.length?'Fill the watering can using '+genesis.can.costBps/100+'% of the well. ':''
  steps.push(home('water',plot))
  return {title:'Water '+name,summary:prefix+'Use one charge on '+place+'. Tool wear applies.',steps}
}

function el(parent,tag,text,cls) {
  const node=document.createElement(tag)
  if (text!=null) node.textContent=text
  if (cls) node.className=cls
  parent.append(node)
  return node
}
function picture(parent,asset) {
  if (!asset?.image) return
  const img=el(parent,'img')
  img.src=asset.image
  img.alt=''
}
function button(parent,text,run,disabled=false) {
  const b=el(parent,'button',text)
  b.type='button'
  b.disabled=disabled
  b.onclick=run
  return b
}
function meter(parent,value,max,label) {
  const bar=el(parent,'progress')
  bar.max=Number(max)
  bar.value=Number(value)
  bar.setAttribute('aria-label',label)
}
const chargeText = n => n+' charge'+(n===1n?'':'s')

export function renderField(host,ctx) {
  const {state,genesis,rows,section,detail,send,open}=ctx
  const g=state.journey?.garden
  host.replaceChildren()
  if (!g || !state.playing) return el(host,'p','Equip a character, house and farm to start growing crops.')
  const pane=el(host,'div',null,'stack'), status=el(host,'div',null,'warn')
  status.setAttribute('role','status')
  status.hidden=true
  let busy=false
  const run=(action,params)=>async event=>{
    if(busy) return
    const clicked=event?.currentTarget
    busy=true
    status.hidden=false
    status.textContent='Checking your farm…'
    try {
      const plan=await planField(ctx,action,params)
      if(host.contains(clicked || pane) && host.isConnected!==false) await send(plan)
      status.hidden=true
    } catch(e) { status.textContent=e.message || 'Refresh your farm and try again.' }
    finally { busy=false }
  }
  const workshop=parent=>button(parent,'Visit workshop',()=>open('workshop'))
  const stock=id=>tool(state,id), cost=id=>g.capacity*BigInt(settings(genesis,id).costBps)/10000n
  if(section==='well') {
    el(pane,'h3',percent(g.level,g.capacity)+' full')
    meter(pane,g.level,g.capacity,'Well level')
    el(pane,'small',g.level<g.capacity?'Full in about '+time(g.capacity-g.level)+'. Filling a tool uses no durability.':
      'Fill a watering can for crops or a bucket for animal troughs.')
    const cards=el(pane,'div',null,'grid')
    for(const id of [can,bucket]) {
      const t=stock(id), spec=settings(genesis,id), card=el(cards,'div',null,'tile')
      const top=el(card,'div',null,'row')
      picture(top,item(rows,id))
      el(top,'h3',title(rows,id))
      el(card,'small',spec.costBps/100+'% of the well per fill · '+chargeText(BigInt(spec.uses)))
      if(!t.held) { workshop(card); continue }
      el(card,'span',chargeText(t.uses)+' left · '+percent(1000000n-t.wear,1000000n)+' durability')
      if(!t.uses && g.level<cost(id)) el(card,'small','Ready in about '+time(cost(id)-g.level)+'.','warn')
      button(card,t.uses?'Already filled':'Draw water',run('fill',{id}),!!t.uses || g.level<cost(id))
    }
    return
  }
  const plot=detail?.plot
  check(section==='plot' && valid(plot,9))
  const p=g.plots[plot]
  el(pane,'h3',g.climate[0].toUpperCase()+g.climate.slice(1)+' farm')
  if(!p.used) {
    const label=el(pane,'label','Choose a crop')
    const select=el(label,'select')
    const available=genesis.crops.flatMap((spec,i)=>spec[g.climate]>0?[i]:[])
    for(const i of available) {
      const note=g.stock[i]?g.stock[i]+' in bag':genesis.crops[i].seedCost+' SEED'
      el(select,'option',title(rows,4000+i)+' · '+note).value=String(i)
    }
    if(!available.length) return el(pane,'p','No compatible crops are available.')
    select.value=String(available.find(i=>g.stock[i]) ?? available[0])
    const card=el(pane,'div',null,'tile')
    select.onchange=()=>{
      const crop=Number(select.value), spec=genesis.crops[crop], owned=g.stock[crop]>0n
      card.replaceChildren()
      const row=el(card,'div',null,'row')
      picture(row,item(rows,3000+crop))
      const text=el(row,'div',null,'grow')
      el(text,'h3',title(rows,3000+crop))
      el(text,'small','Base growth '+time(Math.ceil(spec.baseBlocks*spec[g.climate]/10))+' · Base yield '+spec.units)
      picture(row,item(rows,4000+crop))
      const blocked=!owned && (state.trade?'Seed shop paused':state.balance<BigInt(spec.seedCost)*unit?'Not enough SEED':'')
      if(blocked) el(card,'small',blocked,'warn')
      button(card,owned?'Plant from bag':'Buy & plant · '+spec.seedCost+' SEED',run('plant',{plot,crop}),!!blocked)
      el(card,'small','Planting locks this farm in place until all plots are clear.')
    }
    select.onchange()
    return
  }
  const card=el(pane,'div',null,'tile'), row=el(card,'div',null,'row')
  picture(row,item(rows,4000+p.crop))
  el(row,'h3',title(rows,4000+p.crop)+' · '+(p.dead?'Lost':p.mature?'Ready':p.percent+'% grown'))
  meter(card,p.percent,100,'Crop growth')
  if(p.dead || p.mature) {
    el(card,'small',p.dead?'This crop did not survive. Clear the plot to plant again.':'Your crop is ready to gather.')
    button(card,p.dead?'Clear plot':'Harvest',run('harvest',{plot}))
    return
  }
  const t=stock(can), actions=el(card,'div',null,'actions')
  if(!t.held) workshop(actions)
  else {
    const low=!t.uses && g.level<cost(can)
    button(actions,t.uses?'Water plot':'Fill can & water',run('water',{plot}),low)
    if(low) el(card,'small','The well needs about '+time(cost(can)-g.level)+' to refill.','warn')
  }
  button(actions,'Well',()=>open('well')).className='secondary'
  const supplies=el(card,'div',null,'actions')
  const info=el(card,'small',p.watered?'First watering complete. Water again as needed.':'First watering speeds up growth.')
  // Read hydration and fertilizer details only for the selected crop.
  const at={blockTag:state.blockTag}
  Promise.all([ctx.c.Homestead.inspect(ctx.account,plot,at),ctx.c.Homestead.waterInterval(p.crop,at)])
  .then(([[bed],interval])=>{
    if(!host.contains(card)) return
    const next=bed.hydratedAt+interval-state.tick
    info.textContent+=next>0n?' Water within about '+time(next)+' if still growing.':' Water now to prevent further drought damage.'
    if(bed.droughtDamaged) info.textContent+=' Drought has reduced the potential yield.'
    if(bed.fertilized) el(supplies,'small','Fertilizer applied.')
    else if(state.items[0]>0n) button(supplies,'Fertilize · '+state.items[0]+' in bag',run('fertilize',{plot}))
    else {
      el(supplies,'small','No fertilizer in your bag.')
      const npc=state.npcs.find(n=>n.enabled && (Number(n.categories)&256) && (Number(n.actions)&4))
      if(npc && !state.trade)
        button(supplies,'Craft supplies',()=>open('craft',{npcId:Number(npc.id)})).className='secondary'
    }
  }).catch(()=>{info.textContent='Refresh this plot to check fertilizer and hydration.'})
}
