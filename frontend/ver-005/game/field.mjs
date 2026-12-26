import {waterWindow,waterLabel} from './water-window.mjs'
import {mealBonus,effectText,activeMeal} from './tavern.mjs'
import {walletPlanting,readPlanting,readCounts} from './starter.mjs'
import {checkedWear,canUnits,checkRules,demand,readCrop,readFill,toolGauge} from './balance.mjs?v=003rc5'
import {renderExpansion} from './expansion.mjs?v=003rc5'
import {realSeconds,rainNow,rainAtFarm} from './clock.mjs'
import {readGrowth,projectGrowth} from './growth.mjs'
// The displayed garden is a pinned snapshot. Check purchases and plot identity
// again before asking the wallet, including after interrupted multi-step actions.
const unit = 10n ** 18n
const can = 7002, bucket = 7003, sickle = 7006
const home = (method,...args) => ({target:'Homestead',method,args})
const draw = id => ({target:'Workshop',method:'drawWater',args:[id]})
const valid = (i,n) => Number.isInteger(i) && i >= 0 && i < n
const check = (ok,msg = 'The field changed. Refresh the farm.') => { if (!ok) throw Error(msg) }
const item = (rows,id) => rows.find(x=>x.collection === (id>=7000?'Items':'Farm') && Number(x.id)===id)
const title = (rows,id) => item(rows,id)?.name || 'Item #'+id
const settings = (state,id) => id===can ? state.gearRules.can : state.gearRules.bucket
const tool = (state,id) => state.tools?.find(t=>t.id===id)
const percent = (n,max) => Number(n*1000n/max)/10+'%'
function formatTime(ticks,speed) {
  const seconds=realSeconds(ticks,speed), h=Math.floor(seconds/3600), m=Math.floor(seconds/60)%60
  return [h&&h+'h',m&&m+'m',seconds%60&&seconds%60+'s'].filter(Boolean).join(' ')||'0s'
}

// The live and candidate deployments expose different waterInterval signatures.
// Never infer a rule from local time, the current weather or the crop name.
export const cycleCareEnabled=c=>c?.Homestead?.interface?.hasFunction('waterInterval(uint8,uint8)')===true
export function cropCare(duration,rule) {
  check(duration>0n)
  // Each deadline is rounded up independently at sowing.
  const due=bps=>(duration*BigInt(bps)+9999n)/10000n
  return {reminder:due(rule.intervalBps),damage:due(rule.damageBps),death:due(rule.deathBps)}
}
function watering(bed,care,tick,remaining,rain=false){
  return waterWindow({...care,watered:bed.watered,rain,elapsed:tick-bed.hydratedAt,
    damaged:bed.droughtDamaged,remaining})
}
const droughtPenalty='Drought damage recorded. The yield penalty depends on the day of maturity.'
function careNotice(bed,care,tick,remaining,careTime) {
  const elapsed=tick-bed.hydratedAt
  const damaged=bed.droughtDamaged
  const penalty=damaged?droughtPenalty+' ':''
  const deadline=(damaged?care.death:care.damage)-elapsed
  if(deadline<=0n)return {text:'Checking crop moisture…',warn:true,pending:true}
  // Damage at the exact maturity tick still counts.
  if(!bed.watered)return {text:penalty+'First watering available now.'+
    (deadline>remaining?'':' '+(damaged?'Crop loss':'Yield loss')+' in '+careTime(deadline)+' without water or rain.'),warn:damaged}
  if(deadline>remaining)return {text:penalty+'Enough moisture until estimated maturity.',warn:damaged}
  const due=care.reminder-elapsed
  const when=due<=0n?'Water now. ':'Water in '+careTime(due)+'. '
  const risk=damaged?'Crop loss':'Yield loss'
  return {text:penalty+when+risk+' in '+careTime(deadline)+' without water or rain.',warn:damaged||due<=0n}
}

export function waterRequirement(held,uses,cost=1n) {
  if(!(held>0n))return 'Get a watering can from the Workshop in the Market. Then fill it at your farm well.'
  if(!(uses>0n))return 'Your watering can is empty. Fill it at the well on your farm.'
  if(uses<cost)return 'Only '+canUnits(uses)+' left. Top up at the well before watering this plot.'
  return ''
}

export function fillQuote(capacity,spec,id,remaining,meal) {
  const full=BigInt(spec.uses)
  check(remaining>=0n&&full>0n&&(id===can||id===bucket))
  const missing=remaining<full?full-remaining:0n
  const total=capacity*BigInt(spec.costBps)/10000n
  const base=(total*missing+full-1n)/full
  const cost=base-base*BigInt(mealBonus(meal,1))/10000n
  return {full,missing,cost,blocked:!missing}
}
const waterCost=bed=>{
  check(!!demand(bed.waterCost),'Unable to read this plot’s water demand.')
  return BigInt(bed.waterCost)
}
const waterHint=cost=>demand(cost)+' demand · '+canUnits(cost)+' per plot'

function sickleHint(state){
  const t=tool(state,sickle)
  const workshop='Visit the Workshop in the Market'
  if(t&&!t.claimed)return workshop+' to claim your free sickle.'
  if(!t)return workshop+' to claim a free sickle or buy a replacement.'
  if(!t.price||state.trade)return 'Your free claim is used. Check the Workshop or trade with another player for a sickle.'
  const digits=(t.price%unit).toString().padStart(18,'0').replace(/0+$/,'')
  return workshop+' to buy a replacement sickle for '+(t.price/unit)+(digits?'.'+digits:'')+' SEED.'
}
async function sickleLeft({c,account,state},at={}){
  const [held,cost]=await Promise.all([c.Items.balanceOf(account,sickle,at),checkedWear(c,state,sickle,at)])
  if(!held)return {left:0n,cost,count:0}
  const [wear,limit]=await Promise.all([c.Workshop.wear(account,sickle,at),c.TalentLogic.durability(sickle,at)])
  check(wear>=0n&&cost<=limit&&limit===state.gearRules.limits[sickle],'Check your sickle and refresh the farm.')
  let left=toolGauge({id:sickle,wear,limit}).left,count=1
  while(left<cost&&BigInt(count)<held){
    const worn=await c.Items.toolWear(account,sickle,count++,at)
    left+=toolGauge({id:sickle,wear:worn,limit}).left
  }
  return {left,cost,count}
}
function sickleCost({left,cost,count},limit){
  if(count>1)return 'Uses '+cost+' durability across '+count+' sickles · '+left+' → '+(left-cost)+' points.'
  if(left===cost)return 'Uses the last '+cost+' point'+(cost===1n?'':'s')+' and breaks one sickle.'
  return 'Uses '+cost+' sickle durability · '+left+' / '+limit+' → '+(left-cost)+' / '+limit+'.'
}

async function fill(ctx,id) {
  check(ctx.section==='well'&&ctx.detail?.site==='farm','Draw water at your farm well.')
  check(id===can || id===bucket)
  const {c,account,state} = ctx
  const [held,uses,level,spec] = await Promise.all([
    c.Items.balanceOf(account,id),c.Workshop.usesLeft(account,id),c.Workshop.wellLevel(account),readFill(c,id),
  ])
  check(held>0n,'Visit the workshop for a tool.')
  checkRules(settings(state,id),spec)
  const {cost,blocked,missing,full}=fillQuote(state.journey.garden.capacity,spec,id,uses,state.meal)
  check(!blocked,'This tool already has water and cannot take more.')
  check(level>=cost,'The well needs more time to refill.')
  return {cost,missing,full,steps:[draw(id)]}
}

export async function planField(ctx,action,{plot,crop,id}={}) {
  const {c,a,account,state,rows}=ctx
  const g=state.journey?.garden, h=c.Homestead
  check(g && state.playing && state.account===account)
  if(action==='fill') {
    const {steps,cost,missing,full}=await fill(ctx,id)
    const add=id===can?canUnits(missing):chargeText(missing)
    return {title:(missing<full?'Top up ':'Fill ')+title(rows,id),
      summary:'Draw '+cost+' from the well to add '+add+'. Filling uses no durability.',steps,
      validate:async()=>{
        const next=await fill(ctx,id)
        check(next.cost===cost&&next.missing===missing,'The water level changed. Check your tool again.')
      }}
  }
  if(action==='fertilize')check(ctx.section==='fertilizer','Use fertilizer from your bag.')
  else check(ctx.section==='plot'&&ctx.detail?.site==='farm'&&ctx.detail.plot===plot,'Visit the plot on your farm.')
  check(valid(plot,9))
  const p=g.plots[plot], place='plot '+(plot+1)
  check(plot<g.unlockedPlots&&!p.locked,'Unlock this plot first.')
  const [bed,mature]=await h.inspect(account,plot)
  if(action==='plant') {
    check(!p.used && !bed.clock.duration && valid(crop,16))
    const spec=state.rules.crops[crop], name=title(rows,4000+crop)
    checkRules(spec,await readCrop(c,crop))
    check(spec[g.climate]>0,'This crop needs a different climate.')
    const held=await c.Farm.balanceOf(account,3000+crop), cost=BigInt(spec.seedCost)*unit
    const steps=[]
    check(!!held===!!g.stock[crop],'Your seed supply changed. Refresh the farm.')
    let summary='Plant one '+name+' seed from your bag on '+place+'.'
    const free=walletPlanting(state,crop),id=state.journey.draws?.[0]?.equipped
    if(state.journey.starters?.[id]){
      const [fresh,limits]=await Promise.all([readPlanting(c,account,id),readCounts(c)])
      const journey={...state.journey,starters:{[id]:fresh},starterCounts:limits}
      check(free===walletPlanting({...state,journey},crop),'Starter planting changed. Refresh your farm.')
    }
    if(free){
      summary='Plant '+name+' on '+place+' at no SEED cost. '+(free-1)+' free plantings left after this one. Only this character and wallet on this farm can use them. No seed is taken from your bag.'
    }else if(!held) {
      const [paused,allowed,balance]=await Promise.all([
        c.RoundPolicy.paused(4),c.Seed.allowance(account,a.Homestead),c.Seed.balanceOf(account),
      ])
      check(!paused && !state.trade,'The seed shop is paused.')
      check(cost>0n && balance>=cost,'Check the seed price and your SEED balance.')
      if(allowed<cost) steps.push({target:'Seed',method:'approve',args:[a.Homestead,cost]})
      steps.push(home('buyAtPrice',3000+crop,1,cost))
      summary=(allowed<cost?'Approve exactly '+spec.seedCost+' SEED. ':'')+
        'Buy one '+name+' seed for '+spec.seedCost+' SEED and plant it on '+place+'.'
    }
    const life=await c.RoundPolicy?.maxLifespan?.(3000+crop)
    if(life!=null){
      check(life>(BigInt(spec.baseBlocks)*BigInt(spec[g.climate])+9n)/10n,'This crop would expire before harvest.')
      summary+=' Maximum lifespan from planting · '+formatTime(life,state.speed)+'. Harvest before expiry.'
    }
    if(spec.harvestLimit>1)summary+=' Up to '+spec.harvestLimit+' harvests. Regrowth takes '+spec.durationBps/100+'% of base time. The original expiry still applies.'
    steps.push(home('plant',plot,crop))
    return {title:'Plant '+name,life,summary:summary+' '+waterHint(spec.water)+'. Crops stay on the farm and grow at base speed while unequipped.',steps,
      validate:async()=>{
        const next=await planField(ctx,'plant',{plot,crop})
        check(next.steps.length===steps.length&&next.life===life,'Your seed allowance or crop lifespan changed. Review the purchase again.')
      }}
  }
  check(p.used && bed.clock.duration && bed.plantedAt===p.plantedAt && Number(bed.crop)===p.crop)
  const name=title(rows,4000+p.crop), dead=bed.dead || bed.weatherDead
  check(dead===p.dead && mature===p.mature)
  if(action==='harvest') {
    check(mature || dead)
    const outcome=await h.cropOutcome(account,plot)
    check(outcome.resolved && outcome.dead===dead)
    const quote=await sickleLeft(ctx)
    if(quote.left<quote.cost)throw Object.assign(Error('Need '+quote.cost+' sickle durability. '+sickleHint(state)),{needsSickle:true})
    const summary=(dead?'Clear the lost crop on '+place+'. No produce will be collected. ':
      'Collect '+outcome.units+' × '+name+' from '+place+'. ')+sickleCost(quote,state.gearRules.limits[sickle])+
      (!dead&&bed.harvestsLeft>1?' Regrows in '+formatTime(bed.regrowTicks,state.speed)+' at base speed. '+
        (Number(bed.harvestsLeft)-1)+' more harvest'+(Number(bed.harvestsLeft)===2?'':'s')+' possible before the original expiry.':'')
    return {title:dead?'Clear plot':'Harvest '+name,summary,steps:[home('harvest',plot)],
      validate:async()=>{
        const current=await planField(ctx,'harvest',{plot})
        check(current.summary===summary,'The crop or sickle changed. Review the plot again.')
      }}
  }
  check(!mature && !dead)
  if(action==='fertilize') {
    check(!bed.fertilized && state.items[0]>0n && await c.Items.balanceOf(account,7000)>0n,
      'Check your fertilizer supply and refresh this plot.')
    const bonus=Number(await c.TalentLogic.effectBps(7000))
    check(bonus===state.gearRules.fertilizerBps,'Fertilizer changed. Refresh the farm.')
    return {title:'Fertilize '+name,summary:'Use one fertilizer on '+place+' for '+bonus/100+'% base progress. Fertilizer works once per crop.',
      steps:[home('fertilize',plot)],validate:()=>planField(ctx,'fertilize',{plot})}
  }
  check(!rainNow(state)&&!await rainAtFarm(c,state),'Rain is watering this plot. No can charge is needed.')
  check(action==='water' && bed.hydratedAt===p.hydratedAt && bed.watered===p.watered)
  if(bed.watered){
    const care=cropCare(bed.clock.duration,bed)
    const {remaining}=await readGrowth(c,account,bed,{},state.speed)
    const window=watering(bed,care,bed.clock.lastBlock,remaining)
    check(window.allowed,window.state==='wait'?'Water again in '+formatTime(window.wait,state.speed)+'.':
      'No more water needed before maturity.')
  }
  const [held,uses]=await Promise.all([c.Items.balanceOf(account,can),c.Workshop.usesLeft(account,can)])
  if(!bed.watered)check(Number(await c.TalentLogic.effectBps(7002))===state.gearRules.wateringBps,'The first watering bonus changed. Refresh the farm.')
  const cost=waterCost(bed),why=waterRequirement(held,uses,cost)
  if(why)throw Object.assign(Error(why),{needsWateringCan:true})
  const wear=await checkedWear(c,state,can)
  return {title:'Water '+name,summary:'Use '+canUnits(cost)+' on '+place+'. Base wear · '+wear+' durability.'+(activeMeal(state.meal)?' '+effectText(state.meal):''),
    steps:[home('water',plot)],
    // The user may have sent the can or tended this plot elsewhere during review.
    validate:async()=>{await planField(ctx,'water',{plot})}}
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
  b.onclick=event=>{if(!b.disabled&&b.isConnected!==false)return run(event)}
  return b
}
function meter(parent,value,max,label) {
  const bar=el(parent,'progress')
  bar.max=Number(max)
  bar.value=Number(value)
  bar.setAttribute('aria-label',label)
  return bar
}
const chargeText = n => n+' charge'+(n===1n?'':'s')

// Shortcuts select a seed for inspection only. Buying or planting always
// requires a separate, explicit action on the selected crop.
function seedTray(parent,select,available,g,rows) {
  const tray=el(parent,'div',null,'seed-tray')
  tray.setAttribute('role','group')
  tray.setAttribute('aria-label','Choose a crop to inspect')
  const choices=available.map(i=>{
    const name=title(rows,4000+i),owned=g.stock[i]
    const b=button(tray,null,()=>{
      select.value=String(i)
      select.onchange()
    })
    b.title=name+(owned?' · '+owned+' in bag':'')
    b.setAttribute('aria-label',b.title)
    const crop=item(rows,4000+i)
    if(crop?.image)picture(b,crop)
    else el(b,'span',name)
    if(owned)el(b,'small','×'+owned)
    return b
  })
  return id=>choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(available[i]===id)))
}

// Show only hazards that could occur before maturity. A dry interval
// that has already damaged the crop stays marked even after watering.
function moistureTimeline(parent,time) {
  const line=el(parent,'div',null,'soil-timeline')
  line.hidden=true
  const fields=['Water due','Yield loss','Withering'].map(label=>{
    const cell=el(line,'div')
    el(cell,'small',label)
    return el(cell,'strong')
  })
  return (bed,care,tick,remaining,rain)=>{
    line.hidden=rain||!care
    if(line.hidden)return
    const elapsed=tick-bed.hydratedAt
    const window=watering(bed,care,tick,remaining)
    const values=[care.reminder,care.damage,care.death]
    fields.forEach((field,i)=>{
      const left=values[i]-elapsed
      const pastDamage=i===1&&bed.droughtDamaged
      const safe=i===0?window.state==='safe':left>remaining
      const ready=i===0&&window.allowed
      field.textContent=pastDamage?'Applied':safe?'Safe':ready?'Now':left<=0n?'Checking…':time(left)
      field.className=pastDamage||!safe&&left<=0n?'soil-alert':safe?'soil-safe':''
    })
  }
}

export function renderField(host,ctx) {
  const {state,rows,section,detail,send}=ctx
  const time=ticks=>formatTime(ticks,state.speed)
  const g=state.journey?.garden
  host.replaceChildren()
  if (!g || !state.playing) return el(host,'p','Equip a character, house and farm to start growing crops.')
  const pane=el(host,'div',null,'stack care-pane'), status=el(host,'div',null,'warn')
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
    } catch(e) {
      if(e.needsSickle&&live()){
        if(clicked)clicked.disabled=true
        eta.textContent='Sickle needed'
        status.textContent=e.message
      }else if(e.needsWateringCan&&live()){
        toolBlocked=true
        clicked.disabled=true
        guidance.textContent=e.message
        guidance.className='warn'
        status.hidden=true
      }else status.textContent=e.message || 'Refresh your farm and try again.'
    }
    finally { busy=false }
  }
  const workshop=parent=>el(parent,'small','Get this tool from the Workshop in the Market.','warn')
  const stock=id=>tool(state,id)
  if(activeMeal(state.meal)&&['well','plot'].includes(section))el(pane,'small',effectText(state.meal),'muted')
  if(section==='well') {
    const heading=el(pane,'h3'),bar=meter(pane,g.level,g.capacity,'Well level')
    bar.className='water-gauge'
    const refill=ticks=>(ticks*g.wellPeriod+g.capacity-1n)/g.capacity
    const hint=el(pane,'small'),updates=[]
    const cards=el(pane,'div',null,'grid')
    for(const id of [can,bucket]) {
      const t=stock(id), spec=settings(state,id), card=el(cards,'div',null,'tile well-tool')
      const top=el(card,'div',null,'row')
      picture(top,item(rows,id))
      el(top,'h3',title(rows,id))
      const {full,blocked}=fillQuote(g.capacity,spec,id,t.uses)
      el(card,'small',id===can?'1–3 water units per plot. Top up only what you used.':'One charge fills one trough.')
      if(!t.held) { workshop(card); continue }
      const gauge=toolGauge(t)
      el(card,'span',t.uses+' / '+(id===can?canUnits(full):chargeText(full))+' · '+percent(gauge.left,gauge.full)+' durability')
      if(t.uses>full)el(card,'small','Stored water above the new capacity stays available until used.')
      const info=el(card,'small')
      const draw=button(card,blocked?'Already filled':t.uses?'Top up':'Draw water',run('fill',{id}),true)
      updates.push(level=>{
        const {cost}=fillQuote(g.capacity,spec,id,t.uses,state.meal)
        draw.disabled=blocked||level<cost
        info.textContent=blocked?'':level<cost?'Ready in about '+time(refill(cost-level))+'.':'Uses '+cost+' well water. No tool wear.'
        info.className=!blocked&&level<cost?'warn':'muted'
      })
    }
    const update=frame=>{
      const elapsed=frame?.tick>state.tick?frame.tick-state.tick:0n
      const earned=elapsed*g.capacity/g.wellPeriod
      const level=g.level+earned<g.capacity?g.level+earned:g.capacity
      heading.textContent='Well · '+level+' / '+g.capacity+' · '+percent(level,g.capacity)+' full'
      bar.value=Number(level)
      hint.textContent=level<g.capacity?'Full in about '+time(refill(g.capacity-level))+'.':'The well is full.'
      for(const f of updates)f(level)
    }
    update(state.live||state)
    ctx.onClock?.(update)
    return
  }
  const plot=detail?.plot
  check(section==='plot' && valid(plot,9))
  const p=g.plots[plot]
  const cycle=cycleCareEnabled(ctx.c)
  el(pane,'h3',g.climate[0].toUpperCase()+g.climate.slice(1)+' farm · '+g.unlockedPlots+' / 9 plots')
  if(p.locked||plot>=g.unlockedPlots)return renderExpansion(el(pane,'article',null,'tile unlock-cost'),ctx,false,plot)
  if(!p.used) {
    const label=el(pane,'label','Choose a crop')
    const select=el(label,'select')
    const available=state.rules.crops.flatMap((spec,i)=>spec[g.climate]>0?[i]:[])
    for(const i of available) {
      const free=walletPlanting(state,i)
      const note=free?free+' free':g.stock[i]?g.stock[i]+' in bag':state.rules.crops[i].seedCost+' SEED'
      el(select,'option',title(rows,4000+i)+' · '+note).value=String(i)
    }
    if(!available.length) return el(pane,'p','No compatible crops are available.')
    select.value=String(available.find(i=>walletPlanting(state,i)) ?? available.find(i=>g.stock[i]) ?? available[0])
    const selectSeed=seedTray(pane,select,available,g,rows)
    const card=el(pane,'div',null,'tile seed-choice')
    select.onchange=()=>{
      const crop=Number(select.value), spec=state.rules.crops[crop], owned=g.stock[crop]>0n
      selectSeed(crop)
      card.replaceChildren()
      const row=el(card,'div',null,'row')
      picture(row,item(rows,3000+crop))
      const text=el(row,'div',null,'grow')
      el(text,'h3',title(rows,3000+crop))
      const duration=(BigInt(spec.baseBlocks)*BigInt(spec[g.climate])+9n)/10n
      el(text,'small','Base growth '+time(duration)+' · Base yield '+spec.units)
      if(spec.harvestLimit)el(card,'small',spec.harvestLimit===1?'Single harvest':
        'Up to '+spec.harvestLimit+' harvests · Regrowth '+time((duration*BigInt(spec.durationBps)+9999n)/10000n)+' at base speed')
      if(ctx.c?.RoundPolicy?.maxLifespan){
        const life=el(card,'small','Checking crop lifespan…')
        Promise.resolve(ctx.c.RoundPolicy.maxLifespan(3000+crop)).then(n=>{
          life.textContent='Maximum lifespan · '+time(n)+' from planting, including time after maturity.'
        }).catch(()=>{life.textContent='Refresh to check the crop lifespan.'})
      }
      const t=stock(can)
      el(card,'strong',waterHint(spec.water))
      if(t?.held)el(card,'small','Can · '+t.uses+' / '+canUnits(state.gearRules.can.uses)+' left')
      if(cycle){
        const {reminder,damage,death}=cropCare(duration,spec)
        el(card,'small','Water every '+time(reminder)+'. Without water or rain, yield falls after '+time(damage)+
          ' and the crop dies after '+time(death)+'.')
      }
      picture(row,item(rows,4000+crop))
      if(rainNow(state))el(card,'small','Rain waters new crops today. No tool wear.','rain-note')
      const free=walletPlanting(state,crop)
      if(free)el(card,'small','Starter planting · '+free+' left · First use binds the entire allocation to this farm and crop.')
      const blocked=!free && !owned && (state.trade?'Seed shop paused':state.balance<BigInt(spec.seedCost)*unit?'Not enough SEED':'')
      if(blocked) el(card,'small',blocked,'warn')
      button(card,free?'Plant for free':owned?'Plant from bag':'Buy & plant · '+spec.seedCost+' SEED',run('plant',{plot,crop}),!!blocked)
      el(card,'small','Crops stay on the plot when the farm is unequipped or sold.')
    }
    select.onchange()
    return
  }
  const card=el(pane,'div',null,'tile growing-plot'), row=el(card,'div',null,'row')
  picture(row,item(rows,4000+p.crop))
  const name=title(rows,4000+p.crop), heading=el(row,'h3',name)
  const stats=el(card,'div',null,'crop-stats')
  const progress=el(stats,'strong','Checking crop progress…','growth-ticks')
  const eta=el(stats,'b','','growth-eta')
  const bar=meter(card,p.percent,100,'Crop growth')
  const limitLabel=el(card,'small')
  let expiresAt,refreshingLife=false
  function updateExpiry(frame){
    if(!expiresAt||!live())return
    const left=expiresAt-frame.tick
    limitLabel.textContent='Max lifespan · '+time(expiresAt-p.plantedAt)+
      (left<=0n?' · Expired':p.dead?'':' · '+time(left)+' left, even after maturity')
    if(left<=0n&&!p.dead&&!refreshingLife&&!busy){
      refreshingLife=true
      actions.replaceChildren()
      void ctx.refresh?.()
    }
  }
  const waterInfo=el(card,'div',null,'water-info')
  const timeline=moistureTimeline(waterInfo,time)
  const actions=el(card,'div',null,'actions')
  let action,bed,rates,interval,care,checking=false,lastRead,lastRain,settling=false,toolBlocked=true
  const live=()=>host.contains(card)&&host.isConnected!==false
  const update=frame=>{
    if(!live()||!bed||!rates||settling||frame.tick<bed.clock.lastBlock)return
    const {progress:grown,total,remaining,minutes}=projectGrowth(bed,rates.epochBlock,rates.dayRate,rates.nightRate,frame.tick,state.speed)
    const n=Number(100n*grown/total)
    heading.textContent=name+' · '+n+'% grown'
    progress.textContent=number(grown)+' / '+number(total)+' growth ticks'
    bar.max=Number(total)
    bar.value=Number(grown)
    if(!remaining){
      eta.textContent='Checking harvest…'
      action.disabled=true
      if(!busy&&!checking)sync(frame)
      return
    }
    eta.textContent='Matures in ~'+time(remaining)+(minutes>=60n?' ('+number(minutes)+' min)':'')
    timeline(bed,care,frame.tick,remaining,rainNow(state))
    let recheck=frame.tick-lastRead>=150n||lastRain!==rainNow(state)
    if(rainNow(state)){
      action.textContent='Rain · Watered'
      wear.hidden=true
      moisture.textContent=(bed.droughtDamaged?droughtPenalty+' ':'')+'Rain keeps the soil moist all day.'
      moisture.className=bed.droughtDamaged?'warn':'rain-note'
      action.disabled=true
    }else if(cycle){
      const notice=careNotice(bed,care,frame.tick,remaining,time)
      moisture.textContent=notice.text
      moisture.className=notice.warn?'warn':'muted'
      const window=watering(bed,care,frame.tick,remaining)
      action.textContent=notice.pending?'Checking moisture…':waterLabel(window,time)
      // Only unlock on an inspected clock tick, never on an optimistic local timer.
      action.disabled=toolBlocked||!window.allowed||!!notice.pending||busy||lastRain
      wear.hidden=action.disabled
      // A new head can skip several ticks. Reinspect across each threshold
      // even if the exact boundary never appeared in the browser.
      recheck ||= Object.values(care).some(limit=>{
        const at=bed.hydratedAt+limit
        return lastRead<at&&at<=frame.tick
      })
    }else{
      const due=bed.hydratedAt+interval-frame.tick
      const details=due<=0n?'Water now to avoid further damage.':
        due>remaining?'Enough moisture until estimated maturity.':'Drought risk in '+time(due)+' without rain.'
      moisture.textContent=(bed.droughtDamaged?'Drought has reduced the potential yield. ':'')+details
      moisture.className=due<=0n||bed.droughtDamaged?'warn':'muted'
      recheck ||= due<=0n&&lastRead<bed.hydratedAt+interval
    }
    if(recheck&&cycle)action.disabled=true
    if(!checking&&!busy&&recheck)sync(frame)
  }
  const moisture=el(waterInfo,'small','','muted')
  const guidance=el(waterInfo,'p')
  const wear=el(waterInfo,'small',null,'tool-cost')
  const number=x=>x.toLocaleString('en-US')
  function terminal(dead,total,done,damaged,quote,crop){
    const {left,count,cost}=quote, short=left<cost
    settling=true
    actions.replaceChildren()
    card.className+=' '+(dead?'lost-crop':'ripe-crop')
    waterInfo.replaceChildren()
    heading.textContent=name+(dead?' · Lost':' · Mature')
    progress.textContent=number(done)+' / '+number(total)+' growth ticks'
    eta.textContent=dead?'Withered':'Ready to harvest'
    bar.max=Number(total)
    bar.value=Number(done)
    if(dead)el(waterInfo,'small','Clear this plot to plant again. No produce will be collected.')
    else if(cycle&&damaged)el(waterInfo,'small',droughtPenalty,'warn')
    if(!dead&&crop.harvestsLeft>1)el(waterInfo,'small',crop.harvestsLeft+' harvests left including this one. Regrows in '+
      time(crop.regrowTicks)+' at base speed. Expiry stays the same.')
    const gear=el(waterInfo,'div',null,'row')
    picture(gear,item(rows,sickle))
    el(gear,'strong',count>1?count+' sickles · '+left+' durability':'Sickle · '+left+' / '+state.gearRules.limits[sickle]+' durability')
    if(short)eta.textContent='Sickle needed'
    el(waterInfo,'small',short?'Need '+cost+' durability. '+sickleHint(state):sickleCost(quote,state.gearRules.limits[sickle]),left<=cost?'warn':'muted')
    button(actions,dead?'Clear plot':'Harvest',run('harvest',{plot}),short)
    if(short&&ctx.refresh)button(actions,'Refresh',()=>ctx.refresh())
  }
  async function sync(frame){
    if(checking||busy||!live()||settling)return
    checking=true
    const at={blockTag:frame.blockTag}
    try{
      const {c,account}=ctx
      const growing=!p.dead&&!p.mature
      const [[current,mature],held,uses,limit,left,expiry]=await Promise.all([
        c.Homestead.inspect(account,plot,at),growing?c.Items.balanceOf(account,can,at):0n,
        growing?c.Workshop.usesLeft(account,can,at):0n,
        growing&&!cycle?(interval??c.Homestead.waterInterval(p.crop,at)):0n,
        growing?0n:sickleLeft(ctx,at),
        expiresAt??c.Homestead.cropExpiresAt?.(account,plot,at),
      ])
      if(!live()||busy)return
      if(!current.clock.duration||current.plantedAt!==p.plantedAt||current.crop!==BigInt(p.crop)||
        !!(current.dead||current.weatherDead)!==p.dead||mature!==p.mature||
        current.watered!==p.watered||!rainNow(state)&&current.hydratedAt!==p.hydratedAt){
        if(action)action.disabled=true
        eta.textContent='Updating crop…'
        await ctx.refresh()
        return
      }
      expiresAt=expiry
      updateExpiry(state.live||state)
      if(refreshingLife)return
      if(mature||p.dead)return terminal(p.dead,current.clock.duration,current.clock.progress/10000n,current.droughtDamaged,left,current)
      // The current catalog only governs the next planting. Existing crops
      // keep the exact duration and per-watering cost set when planted.
      if(cycle)care=cropCare(current.clock.duration,current)
      const result=await readGrowth(c,account,current,at,state.speed)
      if(!live()||busy)return
      bed=current
      interval=limit
      rates=result
      lastRead=bed.clock.lastBlock
      const rain=rainNow(state),cost=waterCost(bed)
      lastRain=rain
      const bonus=state.gearRules.wateringBps/100
      const rainHint=bed.watered||!bonus?'':' Your first manual +'+bonus+'% base boost is still available after rain.'
      const reason=rain?'Automatic watering · No tool wear.'+rainHint:waterRequirement(held,uses,cost)
      toolBlocked=!!reason
      const first=bed.watered?'First watering complete.':bonus?'First manual watering adds '+bonus+'% growth before bonuses.':'Watering restores moisture.'
      const locked=cycle&&!rain&&!watering(bed,care,lastRead,result.remaining).allowed
      guidance.textContent=locked?'Can '+uses+' / '+state.gearRules.can.uses+' · Extra water cannot be stored.':
        waterHint(cost)+' · '+(reason||('Can '+uses+' / '+state.gearRules.can.uses+' · '+first))
      guidance.className=reason&&!rain&&!locked?'warn':''
      wear.hidden=!!reason
      wear.textContent=reason?'':'Base wear · '+state.rules.wear[can]+' watering can durability'
      if(!action)action=button(actions,'Water plot',run('water',{plot}),true)
      action.textContent=rain?'Rain · Watered':'Water plot'
      action.disabled=!!reason
      status.hidden=true
      update(state.live||state)
    }catch{
      if(!live())return
      if(action)action.disabled=true
      eta.textContent='Unable to check maturity'
      progress.textContent='Growth unavailable'
      status.hidden=false
      status.textContent='Could not read this plot. Close and reopen it to retry.'
      rates=null
      lastRead=frame.tick
    }finally{checking=false}
  }
  ctx.onClock?.(frame=>{
    updateExpiry(frame)
    if(refreshingLife)return
    if(rates)update(frame)
    else if(lastRead!=null&&frame.tick-lastRead>=5n)sync(frame)
  })
  void sync(state.live||state)
}

// Fertilizer stays usable from inventory without adding a second care action
// or a shortcut to the Workshop to an occupied plot.
export function renderFertilizer(host,ctx){
  const {state,rows}=ctx
  const plots=state.journey.garden.plots
  const list=el(host,'div',null,'stack')
  const status=el(list,'small','Choose a growing crop. Each crop can receive fertilizer once.')
  const grid=el(list,'div',null,'grid')
  let busy=false
  plots.forEach((p,plot)=>{
    if(!p.used||p.dead||p.mature)return
    const b=button(grid,'Plot '+(plot+1)+' · '+title(rows,4000+p.crop),async()=>{
      if(busy||b.disabled)return
      busy=true
      try{
        const tx=await planField(ctx,'fertilize',{plot})
        if(host.isConnected)await ctx.send(tx)
      }catch(e){status.textContent=e.message||'Refresh your bag.'}
      finally{busy=false}
    },true)
    ctx.c.Homestead.inspect(ctx.account,plot).then(([bed,mature])=>{
      if(!host.contains(b))return
      const ready=!bed.dead&&!bed.weatherDead&&!mature&&bed.clock.duration&&bed.plantedAt===p.plantedAt
      if(bed.fertilized)b.textContent+=' · Applied'
      b.disabled=!ready||bed.fertilized
    }).catch(()=>{b.textContent+=' · Unavailable'})
  })
  if(!grid.childElementCount)status.textContent='No crops are growing.'
}
