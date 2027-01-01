import {penaltyLabel,readDroughtRate} from './production-rules.mjs?v=d04b8ba9a86d74f4'
import {waterWindow,waterLabel} from './water-window.mjs?v=d04b8ba9a86d74f4'
import {panelTabs} from './panel-tabs.mjs?v=d04b8ba9a86d74f4'
import {mealBonus,effectText,activeMeal} from './tavern.mjs?v=d04b8ba9a86d74f4'
import {walletPlanting,readPlanting,readCounts} from './starter.mjs?v=d04b8ba9a86d74f4'
import {checkedWear,canUnits,checkRules,demand,readCrop,readFill,toolGauge} from './balance.mjs?v=d04b8ba9a86d74f4'
import {renderExpansion} from './expansion.mjs?v=d04b8ba9a86d74f4'
import {realSeconds,rainNow,rainAtFarm} from './clock.mjs?v=d04b8ba9a86d74f4'
import {readGrowth,projectGrowth} from './growth.mjs?v=d04b8ba9a86d74f4'
import {cropCare,soilState} from './soil.mjs?v=d04b8ba9a86d74f4'
export {cropCare}
// The displayed garden is a pinned snapshot. Check purchases and plot identity
// again before asking the wallet, including after interrupted multi-step actions.
const unit = 10n ** 18n
const fertilizer = 7000, can = 7002, bucket = 7003, sickle = 7006
const home = (method,...args) => ({target:'Homestead',method,args})
const draw = id => ({target:'Workshop',method:'drawWater',args:[id]})
const valid = (i,n) => Number.isInteger(i) && i >= 0 && i < n
const check = (ok,msg = 'The field changed. Refresh the farm.') => { if (!ok) throw Error(msg) }
const item = (rows,id) => rows.find(x=>x.collection === (id>=7000?'Items':'Farm') && Number(x.id)===id)
const title = (rows,id) => item(rows,id)?.name || 'Item #'+id
const settings = (state,id) => id===can ? state.gearRules.can : state.gearRules.bucket
const tool = (state,id) => state.tools?.find(t=>t.id===id)
const percent = (n,max) => Number(n*1000000n/max)/10000+'%'
// A missing selection means empty hands, including at the wallet's final review.
const holding=(ctx,id)=>ctx.heldItem?.()===id
function selectedCrop(ctx){
  const id=ctx.heldItem?.()
  return Number.isInteger(id)&&valid(id-3000,16)?id-3000:null
}
function formatTime(ticks,speed) {
  const seconds=realSeconds(ticks,speed), h=Math.floor(seconds/3600), m=Math.floor(seconds/60)%60
  return [h&&h+'h',m&&m+'m',seconds%60&&seconds%60+'s'].filter(Boolean).join(' ')||'0s'
}

// The live and candidate deployments expose different waterInterval signatures.
// Never infer a rule from local time, the current weather or the crop name.
export const cycleCareEnabled=c=>c?.Homestead?.interface?.hasFunction('waterInterval(uint8,uint8)')===true
function waterState(bed,care,tick,remaining,rain=false){
  return waterWindow({...care,watered:bed.watered,rain,elapsed:tick-bed.hydratedAt,
    damaged:bed.droughtDamaged,remaining})
}
const droughtPenalty='Drought damage recorded. The yield penalty depends on the day of maturity.'
function careNotice(bed,care,tick,remaining,careTime,watering,penaltyText) {
  const elapsed=tick-bed.hydratedAt
  const damaged=bed.droughtDamaged
  const penalty=damaged?penaltyText+' ':''
  const deadline=(damaged?care.death:care.damage)-elapsed
  if(deadline<=0n)return {text:'Checking crop moisture…',warn:true,pending:true}
  // Damage at the exact maturity tick still counts.
  if(!bed.watered&&watering)return {text:penalty+'First watering available now.'+
    (deadline>remaining?'':' '+(damaged?'Crop loss':'Yield loss')+' in '+careTime(deadline)+' without water or rain.'),warn:damaged}
  if(deadline>remaining)return {text:penalty+'Enough moisture until estimated maturity.',warn:damaged}
  const due=care.reminder-elapsed
  const when=due<=0n?(watering?'Water now. ':'Low soil moisture. '):
    (watering?'Water in ':'Moisture low in ')+careTime(due)+'. '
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
  check(holding(ctx,id),id===can?'Select the watering can in the hotbar.':'Select the bucket in the hotbar.')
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

export async function planField(ctx,action,params={}) {
  // A transfer or a fresh inventory snapshot may clear the selection while
  // the wallet is checking a quote. Never substitute another tool or seed.
  const selection=ctx.heldItem?.()
  const sameItem=()=>check(holding(ctx,selection),'Hotbar selection changed. Review your item again.')
  const plan=await fieldQuote(ctx,action,params)
  sameItem()
  return {...plan,validate:async()=>{
    sameItem()
    await plan.validate()
    sameItem()
  }}
}
async function fieldQuote(ctx,action,{plot,crop,id}){
  const {c,account,state,rows}=ctx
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
  const onPlot=ctx.section==='plot'&&ctx.detail?.site==='farm'&&ctx.detail.plot===plot
  if(action==='fertilize'){
    check(ctx.section==='fertilizer'||onPlot,'Select fertilizer from your bag.')
    check(holding(ctx,fertilizer),'Select fertilizer in the hotbar.')
  }else check(onPlot,'Visit the plot on your farm.')
  if(action==='water')check(holding(ctx,can),'Select the watering can in the hotbar.')
  if(action==='harvest')check(holding(ctx,sickle),'Select the sickle in the hotbar.')
  check(valid(plot,9))
  const p=g.plots[plot], place='plot '+(plot+1)
  check(plot<g.unlockedPlots&&!p.locked,'Unlock this plot first.')
  if(action==='plant')check(valid(crop,16)&&selectedCrop(ctx)===crop,'Select this seed in the hotbar.')
  const [bed,mature]=await h.inspect(account,plot)
  if(action==='plant') {
    check(!p.used && !bed.clock.duration)
    const free=walletPlanting(state,crop),id=state.journey.draws?.[0]?.equipped
    check(free||g.stock[crop]>0n,'Out of seeds. Visit the seed cart in the Market.')
    const spec=state.rules.crops[crop], name=title(rows,4000+crop)
    checkRules(spec,await readCrop(c,crop))
    check(spec[g.climate]>0,'This crop needs a different climate.')
    const held=await c.Farm.balanceOf(account,3000+crop)
    check(!!held===!!g.stock[crop],'Your seed supply changed. Refresh the farm.')
    let summary='Plant one '+name+' seed from your bag on '+place+'.'
    if(state.journey.starters?.[id]){
      const [fresh,limits]=await Promise.all([readPlanting(c,account,id),readCounts(c)])
      const journey={...state.journey,starters:{[id]:fresh},starterCounts:limits}
      check(free===walletPlanting({...state,journey},crop),'Starter planting changed. Refresh your farm.')
    }
    if(free){
      summary='Plant '+name+' on '+place+' at no SEED cost. '+(free-1)+' free plantings left after this one. Only this character and wallet on this farm can use them. No seed is taken from your bag.'
    }
    const life=await c.RoundPolicy?.maxLifespan?.(3000+crop)
    if(life!=null){
      check(life>(BigInt(spec.baseBlocks)*BigInt(spec[g.climate])+9n)/10n,'This crop would expire before harvest.')
      summary+=' Maximum lifespan from planting · '+formatTime(life,state.speed)+'. Harvest before expiry.'
    }
    if(spec.harvestLimit>1)summary+=' Up to '+spec.harvestLimit+' harvests. Regrowth takes '+spec.durationBps/100+'% of base time. The original expiry still applies.'
    const steps=[home('plant',plot,crop)]
    return {title:'Plant '+name,life,free,summary:summary+' '+waterHint(spec.water)+'. Crops stay on the farm and grow at base speed while unequipped.',steps,
      validate:async()=>{
        const next=await fieldQuote(ctx,'plant',{plot,crop})
        check(next.life===life&&next.free===free,'Your planting or crop lifespan changed. Review the plot again.')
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
        const current=await fieldQuote(ctx,'harvest',{plot})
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
      steps:[home('fertilize',plot)],validate:()=>fieldQuote(ctx,'fertilize',{plot})}
  }
  check(!rainNow(state)&&!await rainAtFarm(c,state),'Rain is watering this plot. No can charge is needed.')
  check(action==='water' && bed.hydratedAt===p.hydratedAt && bed.watered===p.watered)
  if(bed.watered){
    const care=cropCare(bed.clock.duration,bed)
    const {remaining}=await readGrowth(c,account,bed,{},state.speed)
    const window=waterState(bed,care,bed.clock.lastBlock,remaining)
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
    validate:async()=>{await fieldQuote(ctx,'water',{plot})}}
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

// Both the wallet and practice use the same readout. Rain continuously
// hydrates a growing crop, even between two inspections of the plot.
export function moistureTimeline(parent,time,watering) {
  const summary=el(parent,'small','Checking soil moisture…')
  const line=el(parent,'div',null,'soil-timeline')
  line.hidden=true
  const fields=[watering?'Water due':'Moisture low','Yield loss','Withering'].map(label=>{
    const cell=el(line,'div')
    el(cell,'small',label)
    return el(cell,'strong')
  })
  function message(text,cls=''){
    summary.textContent=text
    summary.className=cls
    line.hidden=true
  }
  function end(dead,damaged){
    const result=dead?'Crop lost · Watering has ended.':'Mature · No watering needed.'
    message(result+(damaged?' Drought damage recorded.':dead?'':' No drought damage.'),damaged?'warn':'')
  }
  function update({rain,elapsed,remaining,damaged,care,interval,expiresIn}){
    const due=care?.reminder??interval
    const leftToReminder=rain?due:due-elapsed
    const low=leftToReminder<=0
    const status=rain?'Full · Rain is watering this crop.':low?'Low':'Good'
    const note=rain?' Times assume the rain stops now.':' · '+time(elapsed)+' since last watering.'
    const prior=damaged?' Drought damage recorded.':''
    const soil=soilState({rain,elapsed,remaining,damaged,care,expiresIn})
    const safe=soil?.safe?' No more water needed before maturity.':''
    const gauge=soil?' '+(damaged?'Water buffer before withering':'Water buffer before yield loss')+' · '+soil.percent+'%.':''
    summary.textContent='Soil moisture · '+status+note+prior+gauge+safe
    summary.className=low||damaged?'warn':rain?'rain-note':''
    // The old one-argument ABI has only a single interval.
    line.hidden=!care
    if(!care){
      if(!low)summary.textContent+=leftToReminder>remaining?' Safe until maturity.':' Drought risk in '+time(leftToReminder)+'.'
      return
    }
    const values=[care.reminder,care.damage,care.death]
    fields.forEach((field,i)=>{
      const left=rain?values[i]:values[i]-elapsed
      const pastDamage=i===1&&damaged
      const safe=left>remaining
      field.textContent=pastDamage?'Applied':safe?'Safe':left<=0n?(i?'Checking…':'Now'):time(left)
      field.className=pastDamage||!safe&&left<=0n?'soil-alert':safe?'soil-safe':''
    })
  }
  return {update,end,message}
}

// A plot has one primary job. Swapping views leaves the selection, timers
// and pending reads intact. Practice has its own time controls.
export function fieldPages(host,plot,practice=false,detail={}) {
  const job=!plot?'Well':!plot.used?'Open plot':plot.dead?'Lost crop':plot.mature?'Ready crop':'Care'
  const tabs=[['action',job],['info',plot?'Crop details':'Tool details']]
  if(practice&&plot?.used&&!plot.dead)tabs.push(['clock','Time & rain'])
  const {panes}=panelTabs(host,tabs,{label:plot?'Plot':'Well',initial:detail.fieldTab,onChange:key=>{detail.fieldTab=key}})
  const section=parent=>el(parent,'div',null,'care-pane field-page')
  return {pane:section(panes.action),info:section(panes.info),clock:panes.clock&&section(panes.clock)}
}

export function renderField(host,ctx) {
  const {state,rows,section,detail,send}=ctx
  const time=ticks=>formatTime(ticks,state.speed)
  const g=state.journey?.garden
  host.replaceChildren()
  if (!g || !state.playing) return el(host,'p','Equip a character, house and farm to start growing crops.')
  const plot=detail?.plot
  if(section!=='well')check(section==='plot'&&valid(plot,9))
  const p=section==='plot'?g.plots[plot]:null
  const selection=ctx.heldItem?.()
  const sameItem=()=>check(selection===ctx.heldItem?.(),'Hotbar selection changed. Reopen this plot.')
  if(p&&(p.locked||plot>=g.unlockedPlots)){
    const panel=el(host,'div',null,'care-pane')
    const card=el(panel,'article',null,'tile unlock-cost')
    return renderExpansion(card,ctx,false,plot)
  }
  const {pane,info:details}=fieldPages(host,p,false,detail)
  const status=el(host,'div',null,'warn')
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
      sameItem()
      const plan=await planField(ctx,action,params)
      sameItem()
      if(host.contains(clicked || pane) && host.isConnected!==false) await send(plan)
      status.hidden=true
    } catch(e) {
      if(e.needsSickle&&live()){
        if(clicked)clicked.disabled=true
        eta.textContent='Sickle needed'
        status.textContent=e.message
      }else if(e.needsWateringCan&&live()){
        canWater=false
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
  if(activeMeal(state.meal))el(details,'small',effectText(state.meal),'muted')
  if(section==='well') {
    const line=el(pane,'div',null,'bar field-level'),heading=el(line,'h3'),bar=meter(pane,g.level,g.capacity,'Well level')
    bar.className='water-gauge'
    const refill=ticks=>(ticks*g.wellPeriod+g.capacity-1n)/g.capacity
    const hint=el(line,'small'),updates=[]
    if(selection!==can&&selection!==bucket)el(pane,'p','Select the watering can or bucket in your hotbar.')
    for(const id of [can,bucket]) {
      const t=stock(id)
      const note=el(details,'div',null,'field-facts')
      el(note,'h3',title(rows,id))
      el(note,'small',id===can?'1–3 water units per plot. Top up only what you used.':'One charge fills one trough.')
      if(!t?.held){workshop(note);continue}
      const spec=settings(state,id)
      const {full,blocked}=fillQuote(g.capacity,spec,id,t.uses)
      const gauge=toolGauge(t)
      el(note,'small',percent(gauge.left,gauge.full)+' durability · Filling causes no wear.')
      if(t.uses>full)el(note,'small','Stored water above the new capacity stays available until used.')
      if(selection!==id)continue
      const card=el(pane,'div',null,'tile well-tool')
      const top=el(card,'div',null,'row')
      picture(top,item(rows,id))
      el(top,'h3',title(rows,id))
      el(card,'strong',t.uses+' / '+(id===can?canUnits(full):chargeText(full)))
      const info=el(card,'small')
      const draw=button(card,blocked?'Already filled':t.uses?'Top up':'Draw water',run('fill',{id}),true)
      updates.push(level=>{
        const {cost}=fillQuote(g.capacity,spec,id,t.uses,state.meal)
        draw.disabled=blocked||level<cost
        info.textContent=blocked?'':level<cost?'Ready in about '+time(refill(cost-level))+'.':'Uses '+cost+' well water.'
        info.className=!blocked&&level<cost?'warn':'muted'
      })
    }
    const update=frame=>{
      const elapsed=frame?.tick>state.tick?frame.tick-state.tick:0n
      const earned=elapsed*g.capacity/g.wellPeriod
      const level=g.level+earned<g.capacity?g.level+earned:g.capacity
      heading.textContent=level+' / '+g.capacity+' water'
      bar.value=Number(level)
      hint.textContent=level<g.capacity?'Full in ~'+time(refill(g.capacity-level)):'Full'
      for(const f of updates)f(level)
    }
    update(state.live||state)
    ctx.onClock?.(update)
    return
  }
  const cycle=cycleCareEnabled(ctx.c)
  el(details,'small',g.climate[0].toUpperCase()+g.climate.slice(1)+' farm · '+g.unlockedPlots+' / 9 plots')
  if(!p.used) {
    const crop=selectedCrop(ctx)
    if(crop===null){
      el(pane,'p','Select seeds in your hotbar. A star marks free plantings.')
      if(ctx.open)button(pane,'Bag',()=>ctx.open('bag',{bagTab:'seeds'}))
      return el(details,'small','Find seeds in your bag or visit the Seed Cart.')
    }
    const spec=state.rules.crops[crop]
    if(!spec?.[g.climate])return el(pane,'p','This seed needs a different climate.')
    const free=walletPlanting(state,crop)
    if(!free&&!(g.stock[crop]>0n))return el(pane,'p','Out of seeds. Visit the seed cart in the Market.')
    const seedDetails=el(details,'div',null,'field-facts')
    const card=el(pane,'div',null,'tile seed-choice')
    el(seedDetails,'h3',title(rows,4000+crop))
    const row=el(card,'div',null,'row')
    picture(row,item(rows,3000+crop))
    const text=el(row,'div',null,'grow')
    el(text,'h3',title(rows,3000+crop))
    const duration=(BigInt(spec.baseBlocks)*BigInt(spec[g.climate])+9n)/10n
    el(text,'small','Base growth '+time(duration)+' · Yield ×'+spec.units)
    el(card,'strong',waterHint(spec.water))
    if(spec.harvestLimit)el(seedDetails,'small',spec.harvestLimit===1?'Single harvest':
      'Up to '+spec.harvestLimit+' harvests · Regrowth '+time((duration*BigInt(spec.durationBps)+9999n)/10000n)+' at base speed')
    if(ctx.c?.RoundPolicy?.maxLifespan){
      const life=el(seedDetails,'small','Checking crop lifespan…')
      Promise.resolve(ctx.c.RoundPolicy.maxLifespan(3000+crop)).then(n=>{
        life.textContent='Maximum lifespan · '+time(n)+' from planting, including time after maturity.'
      }).catch(()=>{life.textContent='Refresh to check the crop lifespan.'})
    }
    const t=stock(can)
    if(t?.held)el(seedDetails,'small','Can · '+t.uses+' / '+canUnits(state.gearRules.can.uses)+' left')
    if(cycle){
      const {reminder,damage,death}=cropCare(duration,spec)
      el(seedDetails,'small','Water every '+time(reminder)+'. Without water or rain, yield falls after '+time(damage)+
        ' and the crop dies after '+time(death)+'.')
    }
    picture(row,item(rows,4000+crop))
    if(rainNow(state))el(card,'small','Rain waters new crops today. No tool wear.','rain-note')
    if(free)el(card,'small',free+' free planting'+(free===1?'':'s')+' · First use binds the allocation to this farm and crop.','warn')
    else el(card,'small',g.stock[crop]+' in bag')
    button(card,free?'Plant for free':'Plant from bag',run('plant',{plot,crop}))
    el(seedDetails,'small','Crops stay on the plot when the farm is unequipped or sold.')
    return
  }
  const card=el(pane,'div',null,'tile growing-plot'), row=el(card,'div',null,'row')
  picture(row,item(rows,4000+p.crop))
  const name=title(rows,4000+p.crop), heading=el(row,'h3',name)
  const stats=el(card,'div',null,'crop-stats')
  const progress=el(stats,'strong','Checking crop progress…','growth-ticks')
  const eta=el(stats,'b','','growth-eta')
  const bar=meter(card,p.percent,100,'Crop growth')
  const report=el(details,'div',null,'field-facts')
  el(report,'h3',name)
  const limitLabel=el(report,'small')
  const expiry=el(card,'small',null,'warn')
  expiry.hidden=true
  let expiresAt,refreshingLife=false
  function updateExpiry(frame){
    if(!expiresAt||!live())return
    const left=expiresAt-frame.tick
    limitLabel.textContent='Max lifespan · '+time(expiresAt-p.plantedAt)+
      (left<=0n?' · Expired':p.dead?'':' · '+time(left)+' left, even after maturity')
    expiry.hidden=p.dead||!(p.mature||left<=900n)
    expiry.textContent=left<=0n?'Expired':'Harvest within '+time(left)+' to avoid losing this crop.'
    if(left<=0n&&!p.dead&&!refreshingLife&&!busy){
      refreshingLife=true
      actions.replaceChildren()
      timeline.message('Crop expired · Watering has ended.')
      void ctx.refresh?.()
    }
  }
  const waterInfo=el(card,'div',null,'water-info')
  const watering=holding(ctx,can)
  const timeline=moistureTimeline(report,time,watering)
  const actions=el(card,'div',null,'actions')
  let penaltyText=droughtPenalty
  async function loadPenalty(c,current,at,result){
    if(!current.droughtDamaged)return droughtPenalty
    const finish=result?current.clock.lastBlock+result.remaining:current.matureAt
    // Optional quote failure must never prevent care or harvest.
    const rate=await readDroughtRate(c,at,finish,result?.epochBlock).catch(()=>null)
    if(!rate)return droughtPenalty
    return 'Drought damage recorded. '+(result?'Estimated ':'')+'Yield modifier '+penaltyLabel(rate.retained)+
      ' · Day '+(rate.day+1n)+' · Block #'+rate.block+'.'
  }
  let action,bed,rates,interval,care,canWater=false,checking=false,lastRead,lastRain,settling=false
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
      timeline.message('Checking moisture at maturity…')
      if(action)action.disabled=true
      if(!busy&&!checking)sync(frame)
      return
    }
    eta.textContent='Matures in ~'+time(remaining)+(minutes>=60n?' ('+number(minutes)+' min)':'')
    const rain=rainNow(state)
    // On the first dry frame the last rainy snapshot may be stale. Wait
    // for the final hydration tick before showing any countdown or action.
    if(lastRain&&!rain){
      timeline.message('Rain stopped · Checking soil moisture…')
      moisture.textContent='Checking soil moisture…'
      if(action)action.disabled=true
      if(!checking&&!busy)sync(frame)
      return
    }
    timeline.update({rain,elapsed:frame.tick-bed.hydratedAt,remaining,damaged:bed.droughtDamaged,care,interval,
      expiresIn:expiresAt==null?undefined:expiresAt-frame.tick})
    let recheck=frame.tick-lastRead>=150n||lastRain!==rain
    if(rain){
      moisture.textContent=(bed.droughtDamaged?penaltyText+' ':'')+'Rain keeps the soil moist all day.'
      moisture.className=bed.droughtDamaged?'warn':'rain-note'
      if(watering&&action){actions.replaceChildren();action=null;wear.hidden=true}
    }else if(cycle){
      const notice=careNotice(bed,care,frame.tick,remaining,time,canWater,penaltyText)
      moisture.textContent=notice.text
      moisture.className=notice.warn?'warn':'muted'
      if(watering&&action){
        const window=waterState(bed,care,frame.tick,remaining)
        action.textContent=notice.pending?'Checking moisture…':waterLabel(window,time)
        // Only unlock on an inspected clock tick, never on an optimistic local timer.
        action.disabled=!canWater||!window.allowed||!!notice.pending||busy||lastRain
        wear.hidden=action.disabled
      }
      // A new head can skip several ticks. Reinspect across each threshold
      // even if the exact boundary never appeared in the browser.
      recheck ||= Object.values(care).some(limit=>{
        const at=bed.hydratedAt+limit
        return lastRead<at&&at<=frame.tick
      })
    }else{
      const due=bed.hydratedAt+interval-frame.tick
      const details=due<=0n?(canWater?'Water now to avoid further damage.':'Low soil moisture.'):
        due>remaining?'Enough moisture until estimated maturity.':'Drought risk in '+time(due)+' without rain.'
      moisture.textContent=(bed.droughtDamaged?'Drought has reduced the potential yield. ':'')+details
      moisture.className=due<=0n||bed.droughtDamaged?'warn':'muted'
      recheck ||= due<=0n&&lastRead<bed.hydratedAt+interval
    }
    if(recheck&&cycle&&action&&watering)action.disabled=true
    if(!checking&&!busy&&recheck)sync(frame)
  }
  const moisture=el(waterInfo,'small','','muted')
  const guidance=el(waterInfo,'small')
  const wear=el(waterInfo,'small',null,'tool-cost')
  const bonusHint=el(report,'small')
  guidance.hidden=!watering&&selection!==fertilizer
  wear.hidden=bonusHint.hidden=!watering
  const number=x=>x.toLocaleString('en-US')
  function terminal(dead,total,done,damaged,quote,crop){
    settling=true
    timeline.end(dead,damaged)
    actions.replaceChildren()
    card.className+=' '+(dead?'lost-crop':'ripe-crop')
    waterInfo.replaceChildren()
    heading.textContent=name+(dead?' · Lost':' · Mature')
    progress.textContent=number(done)+' / '+number(total)+' growth ticks'
    eta.textContent=dead?'Withered':'Ready to harvest'
    bar.max=Number(total)
    bar.value=Number(done)
    if(dead)el(waterInfo,'small','Clear this plot to plant again. No produce will be collected.')
    else if(cycle&&damaged)el(waterInfo,'small',penaltyText,'warn')
    if(!dead&&crop.harvestsLeft>1)el(report,'small',crop.harvestsLeft+' harvests left including this one. Regrows in '+
      time(crop.regrowTicks)+' at base speed. Expiry stays the same.')
    if(dead)el(report,'small','No yield · Clearing the plot allows you to plant again.')
    else if(!expiresAt)el(report,'small','Ready to harvest · '+number(total)+' growth ticks')
    if(!quote)return el(waterInfo,'small',stock(sickle)?.held?'Select the sickle in your hotbar.':sickleHint(state))
    const {left,count,cost}=quote, short=left<cost
    const gear=el(short||left===cost?waterInfo:report,'div',null,'row')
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
        c.Homestead.inspect(account,plot,at),growing&&watering?c.Items.balanceOf(account,can,at):0n,
        growing&&watering?c.Workshop.usesLeft(account,can,at):0n,
        growing&&!cycle?(interval??c.Homestead.waterInterval(p.crop,at)):0n,
        !growing&&holding(ctx,sickle)?sickleLeft(ctx,at):null,
        expiresAt??c.Homestead.cropExpiresAt?.(account,plot,at),
      ])
      if(!live()||busy)return
      if(!current.clock.duration||current.plantedAt!==p.plantedAt||current.crop!==BigInt(p.crop)||
        !!(current.dead||current.weatherDead)!==p.dead||mature!==p.mature||
        current.watered!==p.watered||!rainNow(state)&&current.hydratedAt!==p.hydratedAt){
        if(action)action.disabled=true
        eta.textContent='Updating crop…'
        timeline.message('Updating soil moisture…')
        await ctx.refresh()
        return
      }
      expiresAt=expiry
      updateExpiry(state.live||state)
      if(refreshingLife)return
      if(mature||p.dead){
        if(!p.dead&&current.droughtDamaged)penaltyText=await loadPenalty(c,current,at)
        if(!live()||busy)return
        return terminal(p.dead,current.clock.duration,current.clock.progress/10000n,current.droughtDamaged,left,current)
      }
      // The current catalog only governs the next planting. Existing crops
      // keep the exact duration and per-watering cost set when planted.
      if(cycle)care=cropCare(current.clock.duration,current)
      const result=await readGrowth(c,account,current,at,state.speed)
      penaltyText=current.droughtDamaged?await loadPenalty(c,current,at,result):droughtPenalty
      if(!live()||busy)return
      bed=current
      interval=limit
      rates=result
      lastRead=bed.clock.lastBlock
      lastRain=rainNow(state)
      status.hidden=true
      if(!watering){
        if(selection===fertilizer){
          const reason=bed.fertilized?'Already fertilized.':state.items[0]>0n?'':'Out of fertilizer.'
          guidance.textContent=reason||'One fertilizer · +'+state.gearRules.fertilizerBps/100+'% base growth'
          if(!reason&&!action)action=button(actions,'Fertilize',run('fertilize',{plot}))
          if(action)action.disabled=!!reason
        }
        return update(state.live||state)
      }
      const rain=lastRain,cost=waterCost(bed)
      const bonus=state.gearRules.wateringBps/100
      const rainHint=bed.watered||!bonus?'':'Your first manual +'+bonus+'% base boost is still available after rain.'
      const reason=rain?'Automatic watering · No tool wear.':waterRequirement(held,uses,cost)
      canWater=!reason
      const first=bed.watered?'First watering complete.':bonus?'First manual watering adds '+bonus+'% growth before bonuses.':'Watering restores moisture.'
      const locked=cycle&&!rain&&!waterState(bed,care,lastRead,result.remaining).allowed
      guidance.textContent=locked?'Can '+uses+' / '+state.gearRules.can.uses+' · Extra water cannot be stored.':
        waterHint(cost)+' · '+(reason||('Can '+uses+' / '+state.gearRules.can.uses+' · '+first))
      guidance.className=reason&&!rain&&!locked?'warn':''
      bonusHint.textContent=waterHint(cost)+' · '+(rain&&rainHint?rainHint:first)
      wear.hidden=!!reason
      wear.textContent=reason?'':'Base wear · '+state.rules.wear[can]+' durability'+(!bed.watered&&bonus?' · +'+bonus+'% first watering':'')
      if(!canWater){
        actions.replaceChildren()
        action=null
      }else{
        if(!action)action=button(actions,'Water plot',run('water',{plot}),true)
        action.disabled=false
      }
      update(state.live||state)
    }catch{
      if(!live())return
      if(action)action.disabled=true
      eta.textContent='Unable to check maturity'
      progress.textContent='Growth unavailable'
      timeline.message('Soil moisture unavailable · Retrying…','warn')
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

// A bag shortcut must respect the same selection as the plot itself.
export function renderFertilizer(host,ctx){
  const {state,rows}=ctx
  if(!holding(ctx,fertilizer))return el(host,'p','Select fertilizer in your hotbar, then visit a growing crop.')
  const plots=state.journey.garden.plots
  const list=el(host,'div',null,'stack')
  const status=el(list,'small','Choose one plot · +'+state.gearRules.fertilizerBps/100+'% base growth · One use per crop')
  status.setAttribute('role','status')
  const grid=el(list,'div',null,'grid')
  let busy=false
  plots.forEach((p,plot)=>{
    if(!p.used||p.dead||p.mature)return
    const b=button(grid,null,async()=>{
      if(busy||b.disabled)return
      busy=true
      try{
        const tx=await planField(ctx,'fertilize',{plot})
        if(host.isConnected)await ctx.send(tx)
      }catch(e){status.textContent=e.message||'Refresh your bag.'}
      finally{busy=false}
    },true)
    picture(b,item(rows,4000+p.crop))
    const caption=el(b,'span','Plot '+(plot+1)+' · '+title(rows,4000+p.crop))
    ctx.c.Homestead.inspect(ctx.account,plot).then(([bed,mature])=>{
      if(!host.contains(b))return
      const ready=!bed.dead&&!bed.weatherDead&&!mature&&bed.clock.duration&&bed.plantedAt===p.plantedAt
      if(bed.fertilized)caption.textContent+=' · Applied'
      b.disabled=!ready||bed.fertilized
    }).catch(()=>{caption.textContent+=' · Unavailable'})
  })
  if(!grid.childElementCount)status.textContent='No crops are growing.'
}
