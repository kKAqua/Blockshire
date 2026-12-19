import {renderExpansion} from './expansion.mjs'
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
const settings = (genesis,id) => id===can ? genesis.can : genesis.bucket
const tool = (state,id) => state.tools?.find(t=>t.id===id)
const percent = (n,max) => Number(n*1000n/max)/10+'%'
function time(ticks) {
  const seconds=realSeconds(ticks), h=Math.floor(seconds/3600), m=Math.floor(seconds/60)%60
  return [h&&h+'h',m&&m+'m',seconds%60&&seconds%60+'s'].filter(Boolean).join(' ')||'0s'
}

// The live and candidate deployments expose different waterInterval signatures.
// Never infer a rule from local time, the current weather or the crop name.
export const cycleCareEnabled=c=>c?.Homestead?.interface?.hasFunction('waterInterval(uint8,uint8)')===true
const climateId={plains:1,coast:2,highlands:3}
export function cropCare(duration) {
  check(duration>0n)
  // Round each threshold separately. Multiples of a rounded quarter drift.
  return {reminder:(duration+3n)/4n,damage:(duration+1n)/2n,death:(3n*duration+3n)/4n}
}

const careTime=time
const droughtPenalty='Drought permanently reduced this harvest’s expected yield by 25%.'
function careNotice(bed,care,tick,remaining) {
  const elapsed=tick-bed.hydratedAt
  const damaged=bed.droughtDamaged
  const penalty=damaged?droughtPenalty+' ':''
  const deadline=(damaged?care.death:care.damage)-elapsed
  if(deadline<=0n)return {text:'Checking crop moisture…',warn:true,pending:true}
  // Damage at the exact maturity tick still counts.
  if(deadline>remaining)return {text:penalty+'Enough moisture until estimated maturity.',warn:damaged}
  const due=care.reminder-elapsed
  const when=due<=0n?'Water now. ':'Water in '+careTime(due)+'. '
  const risk=damaged?'Crop loss':'Yield loss'
  return {text:penalty+when+risk+' in '+careTime(deadline)+' without water or rain.',warn:damaged||due<=0n}
}

export function waterRequirement(held,uses) {
  if(!(held>0n))return 'Get a watering can from the Workshop in the Market. Then fill it at your farm well.'
  if(!(uses>0n))return 'Your watering can is empty. Fill it at the well on your farm.'
  return ''
}

function sickleHint(state){
  const t=tool(state,sickle)
  const workshop='Visit the Workshop in the Market'
  if(t&&!t.claimed)return workshop+' to claim your free sickle.'
  if(!t)return workshop+' to claim a free sickle or buy a replacement (normally 20 SEED).'
  if(!t.price||state.trade)return 'Your free claim is used. Check the Workshop or trade with another player for a sickle.'
  const digits=(t.price%unit).toString().padStart(18,'0').replace(/0+$/,'')
  return workshop+' to buy a replacement sickle for '+(t.price/unit)+(digits?'.'+digits:'')+' SEED.'
}
async function sickleLeft({c,account},at={}){
  if(!(await c.Items.balanceOf(account,sickle,at)>0n))return 0n
  const wear=await c.Workshop.wear(account,sickle,at)
  check(wear>=0n&&wear<100n,'Check your sickle and refresh the farm.')
  return 100n-wear
}
const sickleCost=left=>left===1n?'This harvest uses the last point and breaks one sickle.':
  'Uses 1 sickle durability · '+left+' / 100 → '+(left-1n)+' / 100.'

async function fill(ctx,id) {
  check(ctx.section==='well'&&ctx.detail?.site==='farm','Draw water at your farm well.')
  check(id===can || id===bucket)
  const {c,account,genesis,state} = ctx
  const [held,uses,level] = await Promise.all([
    c.Items.balanceOf(account,id),c.Workshop.usesLeft(account,id),c.Workshop.wellLevel(account),
  ])
  check(held>0n,'Visit the workshop for a tool.')
  check(!uses,'This tool already has water.')
  const cost=state.journey.garden.capacity*BigInt(settings(genesis,id).costBps)/10000n
  check(level>=cost,'The well needs more time to refill.')
  return [draw(id)]
}

export async function planField(ctx,action,{plot,crop,id}={}) {
  const {c,a,account,state,genesis,rows}=ctx
  const g=state.journey?.garden, h=c.Homestead
  check(g && state.playing && state.account===account)
  if(action==='fill') {
    const steps=await fill(ctx,id), spec=settings(genesis,id)
    return {title:'Fill '+title(rows,id),summary:'Use '+spec.costBps/100+'% of the well for '+spec.uses+
      (spec.uses===1?' charge.':' charges.')+' Filling uses no durability.',steps}
  }
  if(action==='fertilize')check(ctx.section==='fertilizer','Use fertilizer from your bag.')
  else check(ctx.section==='plot'&&ctx.detail?.site==='farm'&&ctx.detail.plot===plot,'Visit the plot on your farm.')
  check(valid(plot,9))
  const p=g.plots[plot], place='plot '+(plot+1)
  check(plot<g.unlockedPlots&&!p.locked,'Unlock this plot first.')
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
    // A lost plant never consumes a tool. Living plants cost exactly one
    // point even if weather reduces the final quantity to zero.
    const left=dead?0n:await sickleLeft(ctx)
    if(!dead&&!left)throw Object.assign(Error(sickleHint(state)),{needsSickle:true})
    const summary=dead?'Clear the lost crop on '+place+'. No sickle is needed.':
      'Collect '+outcome.units+' × '+name+' from '+place+'. '+sickleCost(left)
    return {title:dead?'Clear plot':'Harvest '+name,summary,steps:[home('harvest',plot)],
      validate:async()=>{
        const current=await planField(ctx,'harvest',{plot})
        check(current.summary===summary,'The crop or sickle changed. Review your harvest again.')
      }}
  }
  check(!mature && !dead)
  if(action==='fertilize') {
    check(!bed.fertilized && state.items[0]>0n && await c.Items.balanceOf(account,7000)>0n,
      'Check your fertilizer supply and refresh this plot.')
    return {title:'Fertilize '+name,summary:'Use one fertilizer on '+place+'. Fertilizer works once per crop.',
      steps:[home('fertilize',plot)]}
  }
  check(!rainNow(state)&&!await rainAtFarm(c,state),'Rain is watering this plot. No can charge is needed.')
  check(action==='water' && bed.hydratedAt===p.hydratedAt && bed.watered===p.watered)
  const [held,uses]=await Promise.all([c.Items.balanceOf(account,can),c.Workshop.usesLeft(account,can)])
  const why=waterRequirement(held,uses)
  if(why)throw Object.assign(Error(why),{needsWateringCan:true})
  return {title:'Water '+name,summary:'Use one watering can charge on '+place+'. Tool wear applies.',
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
  b.onclick=run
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

export function renderField(host,ctx) {
  const {state,genesis,rows,section,detail,send}=ctx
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
    } catch(e) {
      if(e.needsSickle&&live()){
        if(clicked)clicked.disabled=true
        eta.textContent='Sickle needed'
        status.textContent=e.message
      }else if(e.needsWateringCan&&live()){
        clicked.disabled=true
        guidance.textContent=e.message
        guidance.className='warn'
        status.hidden=true
      }else status.textContent=e.message || 'Refresh your farm and try again.'
    }
    finally { busy=false }
  }
  const workshop=parent=>el(parent,'small','Get this tool from the Workshop in the Market.','warn')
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
  const cycle=cycleCareEnabled(ctx.c)
  el(pane,'h3',g.climate[0].toUpperCase()+g.climate.slice(1)+' farm · '+g.unlockedPlots+' / 9 plots')
  if(p.locked||plot>=g.unlockedPlots)return renderExpansion(el(pane,'article',null,'tile'),ctx,false,plot)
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
      const duration=(BigInt(spec.baseBlocks)*BigInt(spec[g.climate])+9n)/10n
      el(text,'small','Base growth '+time(duration)+' · Base yield '+spec.units)
      if(cycle){
        const {reminder,damage,death}=cropCare(duration)
        el(card,'small','Water every '+careTime(reminder)+'. Without water or rain, yield falls after '+careTime(damage)+
          ' and the crop dies after '+careTime(death)+'.')
      }
      picture(row,item(rows,4000+crop))
      const blocked=!owned && (state.trade?'Seed shop paused':state.balance<BigInt(spec.seedCost)*unit?'Not enough SEED':'')
      if(blocked) el(card,'small',blocked,'warn')
      button(card,owned?'Plant from bag':'Buy & plant · '+spec.seedCost+' SEED',run('plant',{plot,crop}),!!blocked)
      el(card,'small','Planting locks this farm in place until all plots are clear.')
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
  const waterInfo=el(card,'div',null,'water-info')
  const actions=el(card,'div',null,'actions')
  let action,bed,rates,interval,care,checking=false,lastRead,settling=false
  const live=()=>host.contains(card)&&host.isConnected!==false
  const update=frame=>{
    if(!live()||!bed||!rates||settling||frame.tick<bed.clock.lastBlock)return
    const {progress:grown,total,remaining,minutes}=projectGrowth(bed,rates.epochBlock,rates.dayRate,rates.nightRate,frame.tick)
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
    let recheck=frame.tick-lastRead>=150n
    if(rainNow(state)){
      moisture.textContent=(bed.droughtDamaged?droughtPenalty+' ':'')+'Rain keeps the soil moist all day.'
      moisture.className=bed.droughtDamaged?'warn':'muted'
      action.disabled=true
    }else if(cycle){
      const notice=careNotice(bed,care,frame.tick,remaining)
      moisture.textContent=notice.text
      moisture.className=notice.warn?'warn':'muted'
      if(notice.pending)action.disabled=true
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
    if(!checking&&!busy&&recheck)sync(frame)
  }
  const moisture=el(waterInfo,'small','','muted')
  const guidance=el(waterInfo,'p')
  const number=x=>x.toLocaleString('en-US')
  function terminal(dead,total,done,damaged,left){
    settling=true
    actions.replaceChildren()
    waterInfo.replaceChildren()
    heading.textContent=name+(dead?' · Lost':' · Mature')
    progress.textContent=number(done)+' / '+number(total)+' growth ticks'
    eta.textContent=dead?'Withered':'Ready to harvest'
    bar.max=Number(total)
    bar.value=Number(done)
    if(dead)el(waterInfo,'small','Clear the plot to plant again. No sickle needed.')
    else{
      if(cycle&&damaged)el(waterInfo,'small',droughtPenalty,'warn')
      const gear=el(waterInfo,'div',null,'row')
      picture(gear,item(rows,sickle))
      el(gear,'strong','Sickle · '+left+' / 100 durability')
      if(!left)eta.textContent='Sickle needed'
      el(waterInfo,'small',left?sickleCost(left):sickleHint(state),left<=1n?'warn':'muted')
    }
    button(actions,dead?'Clear plot':'Harvest',run('harvest',{plot}),!dead&&!left)
    if(!dead&&!left&&ctx.refresh)button(actions,'Refresh',()=>ctx.refresh())
  }
  async function sync(frame){
    if(checking||busy||!live()||settling)return
    checking=true
    const at={blockTag:frame.blockTag}
    try{
      const {c,account}=ctx
      const growing=!p.dead&&!p.mature
      const [[current,mature],held,uses,limit,left]=await Promise.all([
        c.Homestead.inspect(account,plot,at),growing?c.Items.balanceOf(account,can,at):0n,
        growing?c.Workshop.usesLeft(account,can,at):0n,
        growing?(interval??(cycle?c.Homestead.waterInterval(p.crop,climateId[g.climate],at):c.Homestead.waterInterval(p.crop,at))):0n,
        p.mature&&!p.dead?sickleLeft(ctx,at):0n,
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
      if(mature||p.dead)return terminal(p.dead,current.clock.duration,current.clock.progress/10000n,current.droughtDamaged,left)
      if(cycle){
        care=cropCare(current.clock.duration)
        check(care.reminder===limit)
      }
      const result=await readGrowth(c,account,current,at)
      if(!live()||busy)return
      bed=current
      interval=limit
      rates=result
      lastRead=bed.clock.lastBlock
      const rain=rainNow(state)
      const reason=rain?'Automatic watering · No tool wear.'+(bed.watered?'':' Your first manual +10% base boost is still available after rain.'):waterRequirement(held,uses)
      guidance.textContent=reason||(chargeText(uses)+' left · '+(bed.watered?'First watering complete.':'First manual watering adds 10% growth before bonuses.'))
      guidance.className=reason&&!rain?'warn':''
      if(!action)action=button(actions,rain?'Rain · Watered':'Water plot',run('water',{plot}),true)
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
