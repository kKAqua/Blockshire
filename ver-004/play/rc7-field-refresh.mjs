import {readPlanting} from './starter.mjs?v=3dbdbf28b02f0a67'
import {readVitals} from './vitality.mjs?v=3dbdbf28b02f0a67'

const check=ok=>{if(!ok)throw Error('Unable to verify this farm update.')}
export async function readPlot(c,account,i,at){
  const [bed,mature]=await c.Homestead.inspect(account,i,at)
  const {duration,progress}=bed.clock
  check(duration>=0n&&progress>=0n&&progress<=duration*10000n&&bed.crop>=0n&&bed.crop<16n)
  return {used:duration>0n,crop:Number(bed.crop),mature,dead:bed.dead||bed.weatherDead,
    plantedAt:bed.plantedAt,watered:bed.watered,hydratedAt:bed.hydratedAt,waterCost:bed.waterCost,
    percent:duration?Number(progress*100n/(duration*10000n)):0}
}

// Build one pinned ERC-1155 read per contract, including tools. Keep the
// common single-token action on balanceOf and validate before publishing.
export function readHoldings(contract,account,ids,at){
  const keys=[...new Set(ids)]
  let batch
  return async id=>{
    const i=keys.indexOf(id)
    check(i>=0)
    let value
    if(keys.length===1)value=await contract.balanceOf(account,id,at)
    else {
      batch??=contract.balanceOfBatch(keys.map(()=>account),keys,at)
      const values=await batch
      check(values.length===keys.length)
      value=values[i]
    }
    check(typeof value==='bigint'&&value>=0n)
    return value
  }
}

export async function readTool(c,account,id,at,prior,includeClaim=false,holding){
  const [held,wear,uses,claimed]=await Promise.all([
    holding??c.Items.balanceOf(account,id,at),c.Workshop.wear(account,id,at),
    id<7004?c.Workshop.usesLeft(account,id,at):0n,
    includeClaim?c.Workshop.claimed(account,id,at):prior.claimed
  ])
  return {...prior,id,held,wear,uses,claimed}
}

// Only the encounter pool depends on crops. A new eligible species can
// change the scouting offer without changing any of the livestock or pets.
async function fieldCamp(c,account,at,prior,rows){
  const info=await c.Wildlife.conditions(account,at)
  check(info.farmId===prior.farmId&&Number(info.region)===prior.region+1)
  const camp={...prior,level:Number(info.level),kinds:Number(info.kinds),
    harvests:Number(info.harvests),eligible:Number(info.eligible)}
  if(camp.visit.stage!==0||!camp.eligible)return {...camp,mask:0,visitors:[]}
  const [[mask,weights],revision]=await Promise.all([
    c.Habitat.scoutPool(account,at),c.Habitat.petRevision(at)
  ])
  check(mask<32n&&mask.toString(2).split('1').length-1===camp.eligible)
  if(Number(mask)===prior.mask&&weights===prior.weights&&revision===prior.revision&&prior.visitors?.length===camp.eligible)return camp
  const ids=[0,1,2,3,4].filter(i=>Number(mask)&(1<<i)).map(i=>camp.region*5+i+1)
  const [pause,cooldown,period,chance,visitors]=await Promise.all([
    c.RoundPolicy.paused(6,at),c.Wildlife.cooldown(account,at),c.Wildlife.nextPeriod(account,at),
    c.TalentLogic.encounterBps(account,at),Promise.all(ids.map(async id=>{
      const [food,window]=await c.Habitat.petRule(id,at)
      const name=rows.find(r=>r.collection==='Wildlife'&&Number(r.id)===id)?.name||'M'+String(id).padStart(3,'0')
      const meal=[[Number(food.crop),food.units]]
      if(food.extraUnits)meal.push([Number(food.extra),food.extraUnits])
      return {name,meal,window}
    }))
  ])
  return {...camp,pause,until:Math.max(Number(cooldown),Number(period)*300),chance,
    mask:Number(mask),weights,revision,visitors}
}

// Plan reads before starting any of them. A mixed operation is handled by
// the caller unless every leg belongs to this farm/Workshop update.
export async function refreshField({c,a,account,state,rows,at,steps}){
  if(!state.playing||!state.journey?.garden||!steps?.length)return null
  const plots=new Set(),tools=new Set(),claims=new Set(),balances=new Set(),fills=new Set()
  const allow=new Set(),starters=new Set()
  const current=state.journey,g=current.garden,character=current.draws?.[0]?.equipped
  let work=false,pay=false,expand=false,watering=false,scout=false
  for(const {target,method,args,farmKey} of steps){
    if(farmKey!=null&&Number(farmKey)!==state.farmRoster?.active)return null
    const [x,y]=args,i=Number(x),j=Number(y)
    switch(target+'.'+method){
      case 'Seed.approve':
        if(x!==a.Homestead&&x!==a.Workshop)return null
        allow.add(x)
        break
      case 'Homestead.buyAtPrice':
        balances.add(i);pay=true;allow.add(a.Homestead)
        break
      case 'Homestead.plant':
        plots.add(i);balances.add(3000+j);work=scout=true
        if(character!=null)starters.add(character)
        break
      case 'Homestead.water':
        plots.add(i);tools.add(7002);work=watering=true
        break
      case 'Homestead.fertilize':
        plots.add(i);balances.add(7000)
        break
      case 'Homestead.harvest': {
        const p=g.plots[i]
        if(!p?.used)return null
        plots.add(i);tools.add(7006);balances.add(4000+p.crop);work=scout=true
        if(character!=null)starters.add(character)
        // A starter crop can outlive a character switch.
        for(const [id,entry] of Object.entries(current.starters||{}))
          if(entry.pending&&entry.crop===p.crop&&String(entry.farm)===String(g.farmKey??state.farmRoster?.active))starters.add(BigInt(id))
        break
      }
      case 'NpcBoard.recordRain':watering=true;break
      case 'Workshop.drawWater':fills.add(i);break
      case 'Workshop.craftAtCost':
        balances.add(j);balances.add(j<5000?7001:7000)
        break
      case 'Workshop.claimToolAt':tools.add(j);claims.add(j);break
      case 'Workshop.buyToolAt':
        tools.add(j);pay=true;allow.add(a.Workshop)
        break
      case 'Workshop.unlockChecked':
        if(x!==false)return null
        expand=pay=work=true;tools.add(7004);allow.add(a.Workshop);plots.add(j)
        break
      default:return null
    }
  }

  const garden={...g},journey={...current,garden},next={...state,journey}
  const reads=[]
  function patch(object,key,promise){
    reads.push(Promise.resolve(promise).then(value=>{object[key]=value}))
  }
  let camp,scouting
  const refreshPool=()=>scouting??=fieldCamp(c,account,at,state.ranch.camp,rows).then(data=>{camp=data})
  if(plots.size){
    garden.plots=g.plots.slice()
    for(const i of plots)reads.push(readPlot(c,account,i,at).then(plot=>{
      garden.plots[i]=plot
      if(!scout&&state.ranch?.camp&&(plot.mature||plot.dead))return refreshPool()
    }))
  }
  if(expand)patch(garden,'unlockedPlots',c.Workshop.unlockedPlots(account,at).then(Number))
  if(pay)patch(next,'balance',c.Seed.balanceOf(account,at))
  if(allow.has(a.Workshop))patch(next,'allowance',c.Seed.allowance(account,a.Workshop,at))
  if(allow.has(a.Homestead))patch(garden,'approved',c.Seed.allowance(account,a.Homestead,at))
  if(work&&state.vitals)patch(next,'vitals',readVitals(c,account,at).then(v=>{check(v);return v}))
  if(starters.size&&c.PaidDraw?.starterPlanting){
    journey.starters={...current.starters}
    for(const id of starters)patch(journey.starters,id,readPlanting(c,account,id,at))
  }
  if(fills.size){
    patch(garden,'level',c.Workshop.wellLevel(account,at))
    patch(garden,'wellPeriod',c.Workshop.wellPeriod(account,at).then(period=>{check(period>0n);return period}))
  }
  const farmRead=readHoldings(c.Farm,account,[...balances].filter(id=>id<7000),at)
  const itemRead=readHoldings(c.Items,account,[...tools,...[...balances].filter(id=>id>=7000)],at)
  if(tools.size||fills.size){
    next.tools=state.tools.slice()
    for(const id of new Set([...tools,...fills])){
      const index=state.tools.findIndex(t=>t.id===id),prior=state.tools[index]
      check(prior)
      patch(next.tools,index,tools.has(id)?readTool(c,account,id,at,prior,claims.has(id),itemRead(id)):
        c.Workshop.usesLeft(account,id,at).then(uses=>({...prior,uses})))
    }
  }
  if(tools.size||balances.has(7000)||balances.has(7001))next.items=Array.from(state.items)
  for(const id of balances){
    if(id>=7000)patch(next.items,id-7000,itemRead(id))
    else if(id>=6000){
      if(next.goods===state.goods)next.goods=Array.from(state.goods)
      patch(next.goods,11+id-6000,farmRead(id))
    }else{
      if(garden.stock===g.stock)garden.stock=Array.from(g.stock)
      patch(garden.stock,id<4000?id-3000:16+id-4000,farmRead(id))
    }
  }
  const affected=t=>t.water?watering:balances.has(t.item)||tools.has(t.item)
  let slots
  if(state.tasks?.some(affected))
    reads.push(c.NpcBoard.activeTasks(account,at).then(list=>{slots=list}))
  if(scout&&state.ranch?.camp)reads.push(refreshPool())
  await Promise.all(reads)
  for(const t of next.tools)if(tools.has(t.id))next.items[t.id-7000]=t.held
  if(camp||balances.has(7001))next.ranch={...state.ranch,...(camp?{camp}:{}),...(balances.has(7001)?{feed:next.items[1]}:{})}
  if(slots)next.tasks=state.tasks.flatMap(t=>{
    if(!affected(t))return [t]
    const live=slots.find(slot=>slot.day===t.day&&slot.npcId===t.npcId)
    if(!live)return []
    const id=t.item,held=t.water?live.progress:id>=7000?next.items[id-7000]:
      id>=6000?next.goods[11+id-6000]:garden.stock[id<4000?id-3000:16+id-4000]
    return [{...t,progress:live.progress<held?live.progress:held,lastWaterDay:live.lastWaterDay}]
  })
  return next
}
