import {companionKey} from './companion-key.mjs?v=d04b8ba9a86d74f4'
import {readRoute,repairPlan} from './unlock-player.mjs?v=d04b8ba9a86d74f4'
import {getDesign as styleOf} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {panelTabs} from './panel-tabs.mjs?v=d04b8ba9a86d74f4'
import {activeMeal,effectText} from './tavern.mjs?v=d04b8ba9a86d74f4'
import {animalRecord,animalListing,supportsAnimals,planAnimal,voucherStep,lifetime} from './livestock.mjs?v=d04b8ba9a86d74f4'
import {individual,effective} from './pet-profile.mjs?v=d04b8ba9a86d74f4'
import {checkRules,readBreed,duration,feedingTerms,feeInSeed,checkedWear} from './balance.mjs?v=d04b8ba9a86d74f4'
import {readFeeder,readFeedStock,planFeeder} from './feeding.mjs?v=d04b8ba9a86d74f4'
export {planFeeder}
import {realms,scoutReady} from './scout.mjs?v=d04b8ba9a86d74f4'
import {renderExpansion} from './expansion.mjs?v=d04b8ba9a86d74f4'
import {realSeconds,rainNow,rainAtFarm} from './clock.mjs?v=d04b8ba9a86d74f4'
// Positions in Wildlife are fixed. Position 0 remains empty if its occupant leaves.
const breeds = ['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const slots = [0,1,2]
const amount = n => BigInt(n) * 10n ** 18n
const check = (ok, message = 'This position changed. Refresh your ranch.') => {
  if (!ok) throw Error(message)
}
const valid = (n, end) => Number.isInteger(n) && n >= 0 && n < end
const perCent = bps => Number(bps) / 100 + '%'
const step = (method, ...args) => ({target:'Wildlife',method,args})
const work = (method, ...args) => ({target:'Workshop',method,args})
const same = (a,b) => String(a).toLowerCase() === String(b).toLowerCase()
const display = (rows,group,id) => rows.find(r => r.collection === group && Number(r.id) === id)
const title = (rows,id) => display(rows,'Farm',id)?.name || 'Item #' + id
const holding=(ctx,id)=>ctx.heldItem?.()===id
const selectHint=name=>'Select '+name+' in the hotbar.'
const requireItem=(ctx,id,name)=>check(holding(ctx,id),selectHint(name))
function assignedFarm(state,key){
  const id=state.farmRoster.owned?.find(row=>row.tokens?.includes(key))?.id
  const name=state.farmRoster.types.find(t=>t.id===id)?.name||'Farm'
  return name+' #'+key
}

// Only the visual preference belongs to this browser. All bonuses and ownership
// come from Habitat, including holdings transferred since the last visit.
function companions(key,pets,limit) {
  let ids=[]
  try { ids=(localStorage.getItem(key)||'').split(',') } catch {}
  return [...new Set(ids)].map(id=>pets.find(p=>p.active&&!p.away&&String(p.id)===id)).filter(Boolean)
    .slice(0,limit).map(p=>({id:String(p.id),species:p.species-1,name:p.name,image:p.image,filter:p.traits.filter,shimmer:p.traits.shimmer}))
}

function formatTime(ticks,speed) {
  const value = realSeconds(ticks,speed)
  const h = Math.floor(value / 3600), m = Math.floor((value % 3600) / 60), s = value % 60
  return h ? h+'h '+m+'m' : m ? m+'m '+s+'s' : s+'s'
}

// A full pen shares one schedule until it is emptied. Two pens of the
// same breed can therefore have different clocks, meals and water rates.
async function readPenRules(c,account,slot,at={}) {
  const [period,thirst,food,amount,factor,units]=await c.Workshop.penRules(account,slot,at)
  check(period>0n && thirst>0n && food<16n && amount>0n && factor>0n && units>0n)
  return {period:Number(period),thirst:Number(thirst),food:Number(food),
    amount:Number(amount),factor:Number(factor),units:Number(units)}
}

async function readPen(who,slot,at,c,occupied,water,opened) {
  const [level,rate] = water
  const pen = {slot,level:Number(level),rate:Number(rate),animal:null,species:'',count:0,animals:[]}
  const [records,rules] = occupied ? await Promise.all([
    Promise.all(slots.map(i => c.Wildlife.animalAt(who,slot,i,at))),readPenRules(c,who,slot,at)
  ]) : [[]]
  pen.rules=rules
  const [[hungryAfter,dieAfter,capacity,evaporation],unlocked,terms]=await Promise.all([
    c.Workshop.penCare(who,slot,at),opened&&c.FarmBalance.feederUnlocked(who,slot,at),
    occupied&&c.FarmBalance.penFeeding(who,slot,at),
  ])
  pen.feeder=unlocked
  if(occupied){
    pen.care=feedingTerms(terms)
    if(unlocked){
      pen.stock=await readFeedStock(c,who,slot,at)
      check(pen.stock.meals<=pen.care.mealCapacity)
    }
    check(pen.care.hungryAfter===Number(hungryAfter)&&pen.care.dieAfter===Number(dieAfter)&&rules.period<pen.care.hungryAfter)
  }
  check(capacity>0n&&evaporation>0n&&typeof unlocked==='boolean')
  Object.assign(pen,{capacity:Number(capacity),evaporation:Number(evaporation),hungryAfter:Number(hungryAfter),dieAfter:Number(dieAfter)})
  pen.animals = await Promise.all(slots.map(async position => {
    const [breed,present,ready] = records[position] || []
    if (!present) return {position,occupied:false,ready:0}
    check(valid(Number(breed),11) && (pen.animal == null || pen.animal === Number(breed)))
    pen.animal = Number(breed)
    pen.species = breeds[pen.animal]
    pen.count++
    const [o,feeding]=await Promise.all([
      c.Wildlife.animalOutcome(who,slot,position,at),readFeeder(c,who,slot,position,at),
    ])
    let individual
    if(supportsAnimals(c)){
      const serial=await c.RoundPolicy.serialAt(who,slot,position,at)
      individual=await animalRecord(c,serial,at)
      check(individual&&same(individual.owner,who)&&individual.breed===Number(breed)&&
        individual.slot===slot&&individual.position===position)
      individual.listing=await animalListing(c,individual,at)
    }
    const dead=individual?.dead??o.dead
    check(dead||Number(o.lastFed)===feeding.lastFed&&feeding.stage<4)
    if(!dead&&feeding.nextMeal)check(!o.dead&&pen.stock?.meals&&(pen.stock.eligible&(1<<position))&&
      feeding.nextMeal===feeding.lastFed+(ready?pen.care.hungryAfter:pen.care.criticalAfter))
    return {position,occupied:true,ready:Number(ready),...feeding,hungry:o.hungry,individual,
      resolved:dead||o.resolved,dead,units:dead?0:Number(o.units)}
  }))
  if(pen.stock){
    const due=pen.animals.filter(p=>p.nextMeal)
    check(due.length<=pen.stock.meals)
    for(const p of pen.animals)if(pen.stock.eligible&(1<<p.position))check(p.occupied&&(!p.dead||p.individual?.dead))
  }
  return pen
}

async function readVisit(c,a,account,at,visit,rows) {
  const v = {stage:Number(visit.stage),species:Number(visit.species),attempts:Number(visit.attempts),
    deadline:Number(visit.deadline),request:visit.request,chance:visit.chance,meal:[]}
  if (v.species) {
    const asset = display(rows,'Wildlife',v.species)
    v.name = asset?.name || 'Wild visitor'
    v.image = asset?.image
  }
  if (v.stage === 1 || v.stage === 3) {
    const key = await c.RoundRandomness.vrfId(a.Wildlife,v.request,at)
    const r = await c.RoundRandomness.requests(key,at)
    check(same(r.consumer,a.Wildlife) && r.localId === v.request, 'Unexpected request. Refresh the camp.')
    v.cached = Number(r.state) === 2
    v.key = key
  }
  if (v.stage === 2) {
    // The visitor keeps its arrival terms when the species catalog changes.
    const [terms,limit]=await Promise.all([c.Habitat.visitMeal(account,at),
      managed(c)?c.Habitat.visitLimit(account,at):3])
    const [food,chance]=terms
    v.limit=Number(limit)
    check(v.limit>=1&&v.limit<=5,'Unexpected meal limit. Refresh the camp.')
    v.meal = [[Number(food.crop),food.units]]
    if (food.extraUnits) v.meal.push([Number(food.extra),food.extraUnits])
    v.chance = v.stage===3?visit.chance:await c.GameEngine.tamingChance(account,chance,at)
  }
  return v
}

// RC4 only exposed a prefix of three-slot-era eligibility. New rule sets can skip any species.
const managed=c=>!!c.Habitat.interface?.hasFunction('spawnRule')

const scoutPeriod=300
const crossingName=region=>region===1?'skiff':'bridge'
// Wildlife and Habitat use region IDs 1..3. World scenes use indices 0..2.
async function crossingTerms(c,account,region,at,selected){
  if(c.UnlockCatalog)return readRoute(c,account,region,selected,at)
  check(valid(region,3),'Unknown farm region. Refresh your farm.')
  const [repaired,price]=await Promise.all([
    c.Habitat.repaired(account,region+1,at),c.Habitat.repairPrice(at)
  ])
  check(typeof repaired==='boolean'&&typeof price==='bigint'&&price>0n&&price<=9999n,'Unexpected repair terms. Refresh your farm.')
  return {repaired,repairPrice:Number(price)}
}
async function scoutTerms(c,account,at,conditions){
  const w=c.Wildlife
  const [pause,until,period,chance,pool,revision]=await Promise.all([
    c.RoundPolicy.paused(6,at),w.cooldown(account,at),w.nextPeriod(account,at),c.TalentLogic.encounterBps(account,at),
    managed(c)?c.Habitat.scoutPool(account,at):null,
    c.Habitat.petRevision?.(at)
  ])
  const mask=pool?Number(pool[0]):(1<<Number(conditions.eligible))-1
  check(valid(mask,32)&&mask.toString(2).split('1').length-1===Number(conditions.eligible),
    'The visitor pool changed. Refresh your farm.')
  return {pause,until:Math.max(Number(until),Number(period)*scoutPeriod),chance,mask,weights:pool?.[1],revision}
}

// Poll only encounter reads between full game snapshots. An arrival or a changed pool
// asks the shell to reload its pinned snapshot, never to sign a transaction.
export async function scoutChanged({c,account,state},frame){
  const {camp,pets}=state.ranch,w=c.Wildlife
  const at={blockTag:frame.blockTag}
  const [latest,team,limit]=await Promise.all([w.encounter(account,at),c.Habitat.equipped(account,at),c.Habitat.equipLimit(at)])
  if(Number(limit)!==camp.slots||team.length!==pets.filter(p=>p.active).length||
    team.some((x,i)=>!pets.some(p=>p.id===x.id&&p.slot===i)))return true
  if(state.farmRoster){
    const assigned=await Promise.all(team.map(x=>c.Habitat.petFarm(x.id,at)))
    if(assigned.some((key,i)=>!pets.some(p=>p.slot===i&&p.farmKey===Number(key))))return true
  }
  const v=camp.visit
  if(Number(latest.stage)!==v.stage||latest.request!==v.request||Number(latest.attempts)!==v.attempts||
    Number(latest.species)!==v.species||Number(latest.deadline)!==v.deadline)return true
  if(v.stage===1||v.stage===3){
    const next=await c.RoundRandomness.requests(v.key,at)
    return (Number(next.state)===2)!==v.cached
  }
  if(v.stage!==0)return false
  const [conditions,held,route]=await Promise.all([
    w.conditions(account,at),w.balanceOf(account,at),crossingTerms(c,account,camp.region,at,state.farmRoster?.active)
  ])
  if(Object.keys(route).some(k=>route[k]!==camp[k])||Number(conditions.region)!==camp.region+1)return true
  if(Number(held)!==pets.length||Number(conditions.eligible)!==camp.eligible||
    Number(conditions.harvests)!==camp.harvests||Number(conditions.kinds)!==camp.kinds||
    conditions.farmId!==camp.farmId)return true
  if(!camp.eligible)return false
  const next=await scoutTerms(c,account,at,conditions)
  return Object.keys(next).some(k=>next[k]!==camp[k])
}

export async function readRanch({c,a,account,at,state,rows}) {
  const garden = state.journey?.garden
  if (!state.playing || !garden) return {pens:[],pets:[],follower:null}
  const w = c.Wildlife
  const [tick,occupied,visit,holdings,party,limit,tuning] = await Promise.all([
    c.Homestead.gameTick(at),w.occupiedPens(account,at),w.encounter(account,at),c.Habitat.holdings(account,at),c.Habitat.equipped(account,at),c.Habitat.equipLimit(at),c.Habitat.petTuning(at),
  ])
  const waters=await Promise.all(slots.map(i=>i<garden.unlockedPens?c.Workshop.trough(account,i,at):[0n,0n]))
  const ids = breeds.map((_,i)=>5000+i)
  const [animals,feed,allowance,conditions] = await Promise.all([
    c.Farm.balanceOfBatch(ids.map(()=>account),ids,at),c.Items.balanceOf(account,7001,at),
    c.Seed.allowance(account,a.Wildlife,at),w.conditions(account,at),
  ])
  const pens = []
  for (const slot of slots) {
    // Death and empty troughs must never make an occupied pen look free.
    const used = occupied>0n && slot<garden.unlockedPens && (await w.pens(account,slot,at))[1]
    const pen=await readPen(account,slot,at,c,used,waters[slot],slot<garden.unlockedPens)
    pen.locked=slot>=garden.unlockedPens
    if(pen.animals.some(p=>p.dead)){
      const fee=await w.disposalFee(pen.animal,at)
      check(fee===expectedDisposalFee(state.rules.breeds[pen.animal].cost,state.rules.disposal),'Unexpected disposal fee. Refresh the ranch.')
      pen.disposalFee=fee
    }
    pens.push(pen)
  }
  check(BigInt(pens.filter(p=>p.count).length) === occupied,'The ranch changed. Refresh the farm.')
  const pets = await Promise.all(holdings.map(async held => {
    const [info,identity]=await Promise.all([w.pets(held.id,at),c.Habitat.individual(held.id,at)])
    const species=Number(info.species),slot=party.findIndex(x=>x.id===held.id)
    const farmKey=state.farmRoster&&slot>=0?Number(await c.Habitat.petFarm(held.id,at)):undefined
    const away=farmKey!==undefined&&farmKey!==state.farmRoster.active
    const traits=individual(identity.appearance,identity.talentValue)
    const [t,plains,highlands]=await Promise.all([w.traits?.(held.id,at),...[1,3].map(i=>
      c.Habitat.terrain?.(held.generation,held.design,2n**64n-1n,i,at))])
    const points=[...(t?.bonuses||[info.bonus,0,0,0,0,0]),...(t?.special||Array(7).fill(0)),
      effective(Number(plains||0),traits.talentValue),effective(Number(highlands||0),traits.talentValue)]
    const labels=['Growth','First watering','Fertilizing','Coastal growth','Taming','Pet amplifier',
      'Tropical growth','Lucky harvest','Encounter','Night growth','Flower growth','Wear reduction','Cold growth','Plains growth','Highlands growth']
    const effects=points.flatMap((x,i)=>Number(x)?[labels[i]+' +'+perCent(x)]:[]).join(' · ')||'No bonus'
    const asset = display(rows,'Wildlife',species)
    return {id:held.id,species,generation:Number(held.generation),design:Number(held.design),
      active:slot>=0,slot,farmKey,away,effects,traits,serial:identity.serial,tamer:identity.caught?info.tamer:null,born:info.born,bonus:info.bonus,name:asset?.name || 'Pet #'+held.id,image:asset?.image}
  }))
  const key = companionKey(a,account,state.farmRoster?.active)
  const followLimit=Math.min(Number(limit),Number(tuning>>40n))
  const followers=companions(key,pets,followLimit)
  const v = await readVisit(c,a,account,at,visit,rows)
  if(state.farmRoster&&v.stage>0&&v.stage<4){
    v.origin=Number(await c.Habitat.visitFarm(account,at))
    v.away=v.origin!==state.farmRoster.active
  }
  const camp = {level:Number(conditions.level),kinds:Number(conditions.kinds),farmId:conditions.farmId,
    region:Number(conditions.region)-1,slots:Number(limit),mask:0,
    harvests:Number(conditions.harvests),eligible:Number(conditions.eligible),visit:v}
  Object.assign(camp,await crossingTerms(c,account,camp.region,at,state.farmRoster?.active))
  if(v.stage===0&&camp.eligible){
    Object.assign(camp,await scoutTerms(c,account,at,conditions))
    const ids=Array.from({length:5},(_,i)=>i).filter(i=>camp.mask&(1<<i)).map(i=>camp.region*5+i+1)
    camp.visitors=await Promise.all(ids.map(async id=>{
      const pet=display(rows,'Wildlife',id),name=pet?.name||'M'+String(id).padStart(3,'0')
      const [food,window]=await c.Habitat.petRule(id,at)
      const meal=[[Number(food.crop),food.units]]
      if(food.extraUnits)meal.push([Number(food.extra),food.extraUnits])
      return {name,meal,window}
    }))
  }
  return {pens,pets,animals,feed,allowance,disposal:state.rules.disposal,tick:Number(tick),camp,key,
    followLimit,followers,follower:followers[0]||null,breeds:state.rules.breeds,feedBps:state.gearRules.feedBps}
}

// Check the live integer quote against the bound breed schedule before
// displaying it or asking the wallet for a SEED approval.
export function expectedDisposalFee(price,rule){
  const cost=Number(price)
  check(Number.isSafeInteger(cost)&&cost>0,'Missing breed price.')
  return amount(feeInSeed(cost,rule))
}

function feedSpec(ranch,pen,breed,climate,boost) {
  const spec = pen.rules ?? ranch.breeds[breed]
  const cycle = spec.period ?? duration(spec,climate)
  check(cycle > 0, 'This animal needs a different climate.')
  const ticks = boost ? Math.ceil(cycle * (10000-ranch.feedBps) / 10000) : cycle
  return {ticks,water:ticks * 3 * spec.thirst,crop:spec.food,units:spec.amount}
}
const waterLevel=(n,capacity)=>Math.ceil(1000*n/capacity)/10+'%'
const waterSummary=(meal,r)=>waterLevel(meal.water,r.capacity)+' ('+meal.water.toLocaleString('en-US')+' units)'
function penDiffers(pen,spec,climate){
  return pen.rules && (pen.rules.period!==duration(spec,climate)||
    ['food','amount','thirst','units'].some(field=>pen.rules[field]!==spec[field])||
    pen.rules.factor!==spec[climate]||Object.keys(pen.care).some(key=>pen.care[key]!==spec[key]))
}

// Re-read prices, allowances and action-specific slots before opening the wallet.
// A transfer must never silently turn a stable action into a paid purchase.
export async function planPen(ctx,slot,position,kind,breed,voucherId=5000+breed) {
  const {a,c,state,account,rows} = ctx
  const r = state.ranch, garden = state.journey?.garden
  check(state.playing && state.account===account && r && garden && valid(slot,3) && valid(position,3))
  check(slot<garden.unlockedPens&&!r.pens[slot].locked,'Unlock this pen first.')
  const pen = r.pens[slot], p = pen.animals[position]
  const location = 'Pen '+(slot+1)+' · spot '+(position+1)
  const w = c.Wildlife
  const validate=()=>planPen(ctx,slot,position,kind,breed,voucherId)
  if (kind === 'fill') {
    requireItem(ctx,7003,'the bucket')
    check(!rainNow(state)&&!await rainAtFarm(c,state),'Rain keeps the trough full.')
    const [water,charges,owned] = await Promise.all([
      c.Workshop.trough(account,slot), c.Workshop.usesLeft(account,7003), c.Items.balanceOf(account,7003),
    ])
    check(owned > 0n && water[0] < BigInt(pen.capacity),'Check your bucket and water level.')
    check(charges>0n,'Fill your bucket at the farm well first.')
    const wear=await checkedWear(c,state,7003)
    return {title:'Fill trough '+(slot+1),summary:'Use one bucket charge to fill this trough. Base wear · '+wear+' durability.'+(activeMeal(state.meal)?' '+effectText(state.meal):''),
      steps:[work('fillTrough',slot)],validate:async()=>{await planPen(ctx,slot,position,'fill')}}
  }
  const [current,occupied,ready] = await w.animalAt(account,slot,position)
  check(occupied === p.occupied && Number(ready) === p.ready)
  if (!occupied) {
    check(valid(breed,11) && (pen.animal == null || breed === pen.animal))
    check(voucherId===5000+breed||(kind==='stable'&&styleOf(12,voucherId)?.base===5000+breed))
    const spec = r.breeds[breed], name = styleOf(12,voucherId)?.name??title(rows,5000+breed)
    if(kind==='stable')requireItem(ctx,voucherId,name+(supportsAnimals(c)?' voucher':''))
    check(pen.rules || spec[garden.climate] > 0,'This animal needs a different climate.')
    const [summary,held] = await Promise.all([w.pens(account,slot),c.Farm.balanceOf(account,voucherId)])
    check(summary[1]===!!pen.rules && (!summary[1] || Number(summary[0]) === breed))
    if(pen.rules)checkRules(pen.rules,await readPenRules(c,account,slot))
    if(kind==='buy'||!pen.rules)checkRules(spec,await readBreed(c,breed))
    const steps = []
    if (kind === 'buy') {
      const [allowed,balance,paused] = await Promise.all([
        c.Seed.allowance(account,a.Wildlife),c.Seed.balanceOf(account),c.RoundPolicy.paused(4),
      ])
      const cost = amount(spec.cost)
      check(!paused && cost > 0n && balance >= cost && held === 0n,
        'Your inventory, shop or price changed. Refresh the ranch.')
      if (allowed < cost) steps.push({target:'Seed',method:'approve',args:[a.Wildlife,cost]})
      steps.push(step('buyAnimalAtPrice',breed,cost))
      const reserve=balance-cost<amount(55)?' This leaves less than the suggested 55 SEED reserve. You can still buy.':''
      const voucher=supportsAnimals(c)
      return {title:'Buy '+name+(voucher?' voucher':''),summary:'Pay '+spec.cost+' SEED to put one '+name+
        (voucher?' voucher in your bag. Redeem at the ranch to start its lifespan.':' in your bag. Move it into a pen when you are ready.')+reserve,steps,
        validate:async()=>check((await validate()).steps.length===steps.length,'The allowance changed. Check the purchase again.')}
    } else check(kind === 'stable' && held > 0n,'No matching animal in your bag.')
    if(supportsAnimals(c)){
      const {step:adopt,life}=await voucherStep(ctx,slot,position,breed,voucherId)
      return {title:'Adopt '+name,summary:'Redeem one voucher directly into '+location+'. Its maximum lifespan of '+
        lifetime(life,state.speed)+' starts now. Hunger can kill it sooner.',steps:[adopt],
        validate:async()=>check((await validate()).steps[0].args[4]===adopt.args[4],'Adoption terms changed. Review the voucher again.')}
    }
    steps.push(step('stableAnimalAt',slot,position,breed))
    const summaryText = 'Move one '+name+' from your bag'
    return {title:'House '+name,summary:summaryText+' in '+location+'. Unequipping the farm moves animals back to your bag.',steps,validate}
  }
  check(Number(current) === pen.animal)
  if(p.individual){
    check(await c.RoundPolicy.serialAt(account,slot,position)===p.individual.id)
    if(kind==='clear')return planAnimal(ctx,p.individual,'dispose',{fee:pen.disposalFee})
    if(kind==='remove')return planAnimal(ctx,p.individual,'withdraw')
    check(!p.dead,'This animal is dead.')
  }
  const status = await w.animalOutcome(account,slot,position)
  check(Number(status.lastFed)===p.lastFed&&status.resolved===p.resolved&&status.dead===p.dead)
  const foodReturn=pen.stock?.meals?(pen.count===1?' Unused meals return to your bag.':' Unused meals stay in this pen.'):''
  if (kind === 'clear') {
    check(p.dead && p.resolved,'Only dead animals can be cleared.')
    const [fee,allowed,balance,playing]=await Promise.all([
      w.disposalFee(pen.animal),c.Seed.allowance(account,a.Wildlife),c.Seed.balanceOf(account),
      c.Homestead.canPlay(account),
    ])
    check(playing&&fee===pen.disposalFee&&fee===expectedDisposalFee(r.breeds[pen.animal].cost,r.disposal),
      'The disposal quote changed. Refresh your ranch.')
    const price=(fee/amount(1))+' SEED'
    check(balance>=fee,'You need '+price+' to clear this spot.')
    const steps=[]
    if(allowed<fee)steps.push({target:'Seed',method:'approve',args:[a.Wildlife,fee]})
    steps.push(step('clearDeadAnimalAt',slot,position,fee))
    const summary=location+' · '+title(rows,5000+pen.animal)+' has died. '+
      (allowed<fee?'Approve Wildlife for exactly '+price+'. ':'')+
      'Pay '+price+' to remove the animal and free this spot. No animal or produce will be returned.'+foodReturn
    return {title:'Clear a dead animal',summary,steps,validate:async()=>{
      const live=await planPen(ctx,slot,position,'clear')
      check(live.steps.length===steps.length&&live.steps.at(-1).args[2]===fee,
        'The allowance or fee changed. Review the disposal again.')
    }}
  }
  check(!p.dead,'Clear this dead animal first.')
  if (kind === 'collect') {
    check(p.resolved && Number(status.units) === p.units)
    return {title:p.units?'Collect produce':'Clear finished cycle',summary:location+
      (p.units?' · Collect '+p.units+' × '+title(rows,6000+pen.animal)+'.':' · End this cycle with no produce. Feeding can restart production.'),
      steps:[step('collectAt',slot,position)],validate}
  }
  check(!p.ready&&!p.resolved)
  if (kind === 'remove') return {title:'Return to bag',summary:location+' · Return this animal to your bag.'+foodReturn,
    steps:[step('removeAnimalAt',slot,position)],validate}
  check(kind === 'feed' || kind === 'boost')
  const boost = kind === 'boost'
  const meal = feedSpec(r,pen,pen.animal,garden.climate,boost)
  // Boosted feeding spends the selected Feed plus the animal's normal crop ration.
  requireItem(ctx,boost?7001:4000+meal.crop,boost?'Feed':title(rows,4000+meal.crop))
  checkRules(pen.rules,await readPenRules(c,account,slot))
  if(boost)check(r.feedBps>0&&Number(await c.TalentLogic.effectBps(7001))===r.feedBps,'The Feed bonus changed. Refresh the ranch.')
  const [trough,food,extra] = await Promise.all([
    c.Workshop.trough(account,slot),c.Farm.balanceOf(account,4000+meal.crop),
    boost ? c.Items.balanceOf(account,7001) : 0n,
  ])
  check(trough[0] >= BigInt(meal.water),'Refill this trough to at least '+waterSummary(meal,pen)+'.')
  check(food >= BigInt(meal.units) && (!boost || extra > 0n),'Your bag no longer contains this meal.')
  return {title:boost?'Feed and speed up':'Feed animal',summary:location+' · Spend '+meal.units+' × '+
    title(rows,4000+meal.crop)+(boost?' and one Feed':'')+'. Production takes '+formatTime(meal.ticks,state.speed)+'. Minimum water level · '+waterSummary(meal,pen)+'.',
    steps:[step(boost?'feedAcceleratedAt':'feedAnimalAt',slot,position)],validate}
}

export async function planCamp(ctx,kind) {
  const {c,state,account,rows,a} = ctx
  const v = state.ranch.camp.visit, w = c.Wildlife
  const [latest,tick] = await Promise.all([w.encounter(account),c.Homestead.gameTick()])
  check(companionKey(a,account,state.farmRoster?.active)===state.ranch.key &&
    Number(latest.stage) === v.stage && latest.request === v.request && Number(latest.species) === v.species &&
    Number(latest.deadline) === v.deadline && Number(latest.attempts) === v.attempts,
    'The encounter changed. Refresh the camp.')
  if (typeof kind==='object' && kind?.pet) {
    const pet=kind.pet,enable=!pet.active
    const [owner,team,limit]=await Promise.all([w.ownerOf(pet.id),c.Habitat.equipped(account),c.Habitat.equipLimit()])
    check(same(owner,account)&&team.some(x=>x.id===pet.id)===pet.active&&Number(limit)===state.ranch.camp.slots,
      'Your party changed. Refresh Camp.')
    if(!enable&&state.farmRoster)check(Number(await c.Habitat.petFarm(pet.id))===pet.farmKey,'Your party changed. Refresh Camp.')
    check(!enable||team.length<Number(limit),'Unequip another pet first.')
    return {title:(enable?'Equip ':'Unequip ')+pet.name+' #'+pet.id,
      summary:pet.effects+' · '+(team.length+(enable?1:-1))+' / '+limit+' equipped. Ownership stays with you.',
      steps:[{target:'Habitat',method:'setEquipped',args:[pet.id,enable]}],validate:()=>planCamp(ctx,kind)}
  }
  check(!v.away,'Return to the farm where this visit began.')
  if (kind === 'repair') {
    const camp=state.ranch.camp
    const changed='The route or repair terms changed. Refresh your farm.'
    check(state.playing&&a.Habitat&&v.stage===0&&!camp.repaired,changed)
    if(c.UnlockCatalog)return repairPlan(ctx)
    const [conditions,playing,route,balance,allowance]=await Promise.all([
      w.conditions(account),c.Homestead.canPlay(account),crossingTerms(c,account,camp.region,{}),
      c.Seed.balanceOf(account),c.Seed.allowance(account,a.Habitat)
    ])
    check(playing&&conditions.farmId===camp.farmId&&Number(conditions.region)===camp.region+1&&
      !route.repaired&&route.repairPrice===camp.repairPrice,changed)
    const price=BigInt(route.repairPrice),cost=amount(price),steps=[]
    check(balance>=cost,'You need '+price+' SEED for this repair.')
    if(allowance<cost)steps.push({target:'Seed',method:'approve',args:[a.Habitat,cost]})
    steps.push({target:'Habitat',method:'repair',args:[camp.region+1,price]})
    return {title:'Repair '+crossingName(camp.region)+' · '+realms[camp.region],
      summary:(allowance<cost?'Approve Habitat for exactly '+price+' SEED. ':'')+
        'Pay '+price+' SEED once for this region. Scouting is a separate action.',
      steps,validate:async()=>{
        const fresh=await planCamp(ctx,'repair')
        check(fresh.steps.length===steps.length&&fresh.steps.at(-1).args[0]===camp.region+1&&
          fresh.steps.at(-1).args[1]===price,changed)
      }}
  }
  if (kind === 'scout') {
    const camp = state.ranch.camp
    const changed='Scouting conditions changed. Refresh the camp.'
    check(camp.repaired&&scoutReady(camp,state.ranch.pets.length,tick),changed)
    const [conditions,playing,repaired]=await Promise.all([
      w.conditions(account),c.Homestead.canPlay(account),
      c.Habitat.repaired(account,camp.region+1)
    ])
    check(playing&&repaired&&Number(conditions.region)===camp.region+1&&camp.farmId===conditions.farmId&&
      Number(conditions.eligible)===camp.eligible,changed)
    const next=await scoutTerms(c,account,{},conditions)
    check(Object.keys(next).every(k=>next[k]===camp[k]),changed)
    return {title:'Scout · '+realms[camp.region],summary:perCent(camp.chance)+
      ' chance of a visit. Full equipment slots do not block captures. Return to this farm for the encounter. Gas applies even if no pet appears.',
      steps:[step('scout')],validate:()=>planCamp(ctx,'scout')}
  }
  if (kind === 'claim') {
    check(v.stage === 4)
    return {title:'Welcome '+v.name,summary:'Claim this pet and bring it to camp.',steps:[step('claimPet')]}
  }
  if (kind === 'deliver') {
    check((v.stage === 1 || v.stage === 3) && v.cached && v.key > 0n)
    const r = await c.RoundRandomness.requests(v.key)
    check(same(r.consumer,a.Wildlife) && r.localId === v.request && Number(r.state) === 2)
    return {title:'Reveal result',summary:'Finish the pending encounter using its existing result.',
      steps:[{target:'RoundRandomness',method:'deliver',args:[v.key]}]}
  }
  check(v.stage === 2)
  if (kind === 'expire') {
    check(tick >= latest.deadline)
    return {title:'End visit',summary:'Close this expired visit to scout again.',steps:[step('expire',account)]}
  }
  check(kind === 'tame' && tick < latest.deadline && Number(latest.attempts)<v.limit,'The feeding window has closed.')
  const primary=4000+v.meal[0][0]
  requireItem(ctx,primary,title(rows,primary))
  const [meal,chance]=await c.Habitat.visitMeal(account)
  check(await c.GameEngine.tamingChance(account,chance)===v.chance,
    'The visitor changed. Refresh the camp.')
  check(meal.crop === BigInt(v.meal[0][0]) && meal.units === v.meal[0][1] &&
    (meal.extraUnits === 0n ? v.meal.length === 1 : v.meal.length === 2 &&
      meal.extra === BigInt(v.meal[1][0]) && meal.extraUnits === v.meal[1][1]))
  const portions = v.meal.map(([crop,units])=>units+' × '+title(rows,4000+crop))
  const held=await Promise.all(v.meal.map(([crop])=>c.Farm.balanceOf(account,4000+crop)))
  check(held.every((n,i)=>n>=v.meal[i][1]),'Your bag no longer contains this meal.')
  return {title:'Feed '+v.name,summary:'Spend '+portions.join(' and ')+' for a '+perCent(v.chance)+' chance. The meal is consumed even if taming fails.',
    steps:[step('feed')],validate:()=>planCamp(ctx,'tame')}
}

const element = (parent,tag,copy,style) => {
  const el = document.createElement(tag)
  if (copy != null) el.textContent = copy
  if (style) el.className = style
  parent.append(el)
  return el
}
const note = (target,copy) => element(target,'p',copy,'muted')
const row = target => element(target,'div',null,'row')
function portrait(parent,url,alt) {
  if (!url) return
  const img = element(parent,'img')
  img.alt = alt
  img.width = img.height = 56
  img.style.objectFit = 'contain'
  img.style.imageRendering = 'pixelated'
  img.src = url
}
function quantity(parent,value,max,label='Trough level') {
  const meter = element(parent,'progress')
  meter.max = max
  meter.value = value
  meter.setAttribute('aria-label',label)
  return meter
}
function button(parent,text,run,disabled=false,primary=true) {
  const el = element(parent,'button',text,primary?'action':'')
  el.type = 'button'
  el.disabled = !!disabled
  el.onclick = event=>{if(!el.disabled&&el.isConnected!==false)return run(event)}
  return el
}

export function renderRanch(host,ctx) {
  const seconds=ticks=>formatTime(ticks,ctx.state.speed)
  const {state,rows,section,detail={},refresh,send} = ctx
  const r = state.ranch
  host.replaceChildren()
  if (!state.playing || !r?.camp) {
    note(host,'Equip a character, house and farm to visit the ranch and camp.')
    return
  }
  const alert = note(host,'')
  alert.hidden = true
  alert.setAttribute('role','status')
  let busy = false
  async function act(run) {
    if (busy || !host.contains(alert)) return
    busy = true
    const buttons = [...host.querySelectorAll('button:not(:disabled)')]
    buttons.forEach(b=>{ b.disabled = true })
    alert.hidden = false
    alert.textContent = 'Checking your farm…'
    try {
      await run()
      alert.hidden = true
    } catch(error) {
      alert.textContent = error.shortMessage || error.message || 'Refresh and try again.'
    } finally {
      busy = false
      buttons.forEach(b=>{ b.disabled = false })
    }
  }
  const submit = build => act(async()=>{
    const selection=ctx.heldItem?.()
    const tx = await build()
    check(selection===ctx.heldItem?.(),'Hotbar selection changed. Review this action again.')
    if (host.isConnected!==false&&host.contains(alert)) await send(tx)
  })
  const update = ()=>act(()=>refresh())
  if (section === 'camp') {
    const {camp,pets} = r, v = camp.visit
    const now=Number(state.live?.tick??r.tick)
    const countdown=(deadline,label)=>{
      const timer=note(book,label(seconds(deadline-now)))
      ctx.onClock?.(frame=>{timer.textContent=label(seconds(deadline-Number(frame.tick)))})
    }
    const {panes}=panelTabs(host,[['explore','Explore'],['pets','My pets']],{
      initial:detail.campTab||'explore',label:'Camp',onChange:key=>{detail.campTab=key}})
    const book = element(panes.explore,'article',null,'tile camp-visit')
    const team=panes.pets
    const realm=realms[camp.region]
    if(detail?.trail&&camp.repaired&&realm){
      const banner=element(book,'img')
      banner.alt=realm
      banner.src='../../editor/art/encounters/'+realm.toLowerCase().replace(' ','-')+'.png'
      banner.style.cssText='display:block;width:100%;height:clamp(95px,19vh,172px);object-fit:cover;image-rendering:pixelated;border:2px solid #8b5935'
      banner.onerror=()=>banner.remove()
    }
    if(!detail.trail)element(book,'h3',realm||'Wildlife')
    const go = kind=>()=>submit(()=>planCamp(ctx,kind))
    if (v.name) {
      const line = row(book)
      portrait(line,v.image,v.name)
      element(line,'strong',v.name)
    }
    if(v.away){
      note(book,'This encounter belongs to '+assignedFarm(state,v.origin)+'. Return there to continue.')
      if(ctx.visitFarm)button(book,'Visit farm',()=>ctx.visitFarm(v.origin,'farm'))
    } else if (v.stage === 0) {
      if(!camp.repaired){
        const name=crossingName(camp.region)
        if(camp.repairOpen===false)note(book,'This repair is off sale.')
        else if(camp.repairPaused)note(book,'Route repairs are paused.')
        else {
          const cost=camp.repairPrice==='0'?'Free':camp.repairPrice+' SEED'
          note(book,'Repair the '+name+' once for this farm · '+cost+'. Scout separately when conditions are met.')
          if(detail?.repair)button(book,'Repair '+name+' · '+cost,go('repair'))
          else if(ctx.walkTrail)button(book,'Walk to the '+name,()=>ctx.walkTrail())
        }
      }else if(detail?.repair){
        note(book,'Route restored. Follow the trail to Scout.')
        if(ctx.walkTrail)button(book,'Follow trail',()=>ctx.walkTrail())
      }
      if(!detail.repair){
        if (!camp.eligible) note(book,'No visitors meet the farm conditions right now. See Collection for crop and time requirements.')
        else if (camp.pause||!Number(camp.chance)) note(book,'Scouting is unavailable right now.')
        else if (camp.until > now) countdown(camp.until,left=>'Scout again in '+left+'.')
        else {
          note(book,(camp.repaired?'Scout ready':'After repair')+' · '+perCent(camp.chance)+' chance of a visit.')
          if(!detail.trail)note(book,'Possible visitors · '+camp.visitors.map(p=>p.name).join(' · '))
          if(detail?.trail){
            const stock=state.journey.garden.stock
            const enough=pet=>pet.meal.every(([crop,n])=>stock[16+crop]>=n)
            const ready=camp.visitors.filter(enough).length
            const list=element(book,'details')
            const summary=element(list,'summary','Meal check · '+ready+' / '+camp.visitors.length+' recipes ready')
            summary.style.cursor='pointer'
            if(!ready)note(book,'No meals ready. Check recipes before scouting.').className='warn'
            note(list,'Bring food before scouting. Each offer uses one meal. A visit starts when the result arrives.')
            for(const pet of camp.visitors){
              const meal=pet.meal.map(([crop,n])=>title(rows,4000+crop)+' '+stock[16+crop]+'/'+n).join(' + ')
              note(list,(enough(pet)?'✓ ':'')+pet.name+' · '+seconds(pet.window)+' · '+meal)
            }
          }
          if(camp.repaired){
            if(detail?.trail)button(book,'Scout',go('scout'))
            else if(ctx.walkTrail)button(book,'Walk to '+realm,()=>ctx.walkTrail())
          }
        }
      }
    } else if (v.stage === 1 || v.stage === 3) {
      if (v.cached) button(book,'Reveal result',go('deliver'))
      else note(book,v.stage === 1 ? 'Scouting in progress. Check back for a visitor.' : 'Meal sent. Waiting for a taming result.')
    } else if (v.stage === 2) {
      if (now >= v.deadline) {
        note(book,'The visitor has left. End this visit to scout again.')
        button(book,'End visit',go('expire'))
      } else {
        countdown(v.deadline,left=>left+' left · '+(v.limit-v.attempts)+' attempts left · '+perCent(v.chance)+' chance per meal')
        const stock = state.journey.garden.stock
        for (const [crop,n] of v.meal) note(book,title(rows,4000+crop)+' · '+stock[16+crop]+' in bag · '+n+' needed')
        const short = v.meal.some(([crop,n])=>stock[16+crop]<n)
        const primary=4000+v.meal[0][0]
        if(holding(ctx,primary))button(book,short?'Gather food':'Offer a meal',go('tame'),short)
        else note(book,selectHint(title(rows,primary)))
      }
    } else if (v.stage === 4) {
      note(book,'A new friend is ready to join you.')
      button(book,'Claim pet',go('claim'))
    }
    const links=row(book)
    if(ctx.open)button(links,'Pet Collection',()=>ctx.open('album',{collection:'Wildlife'}),false,false).className='secondary'
    button(links,'Refresh',update,false,false).className='text'
    if(!v.stage&&!detail.repair)element(book,'small','Farm level '+camp.level+' · '+camp.harvests+' harvests · '+camp.kinds+' crops growing')
    const count=pets.filter(p=>p.active).length
    if(!pets.length){
      note(team,'No pets yet. Scout on the trail to find your first companion.')
      if(ctx.open)button(team,'Pet Collection',()=>ctx.open('album',{collection:'Wildlife'}),false,false).className='secondary'
      return
    }
    const stats=row(team)
    element(stats,'strong',count+' / '+camp.slots+' equipped')
    element(stats,'small',r.followers.length+' / '+r.followLimit+' following')
    button(stats,'Refresh',update,false,false).className='text'
    const list = element(team,'div',null,'grid camp-pets')
    for (const pet of pets) {
      const card = element(list,'article',null,'tile')
      portrait(card,pet.image,pet.name)
      element(card,'strong',pet.name+' #'+pet.id)
      const img=card.querySelector?.('img')
      if(img)img.style.filter=pet.traits.filter
      element(card,'small',pet.effects)
      if(pet.active)element(card,'small','Slot '+(pet.slot+1)+(pet.farmKey!==undefined?' · '+assignedFarm(state,pet.farmKey):''),'gold')
      const traits=element(card,'details',null,'ranch-notes')
      element(traits,'summary','Traits · '+pet.traits.potential)
      note(traits,'Species · '+pet.name+' · Serial Number #'+pet.serial)
      note(traits,'Gender · '+pet.traits.gender+' · Color · '+pet.traits.color+' · Mutation · '+(pet.traits.shimmer?'✦ Shimmer':'None'))
      note(traits,'Birth Tick · '+(pet.tamer?pet.born:'Issued'))
      note(traits,'Potential '+pet.traits.potential+' · Talent Value '+(pet.traits.talentValue/1000).toFixed(3))
      button(card,pet.active?'Unequip':state.farmRoster?'Assign here':'Equip',go({pet}),!pet.active&&count>=camp.slots,!pet.active)
      if(!pet.active||pet.away)continue
      const chosen=r.followers.map(f=>f.id),id=String(pet.id),selected=chosen.includes(id)
      if(!r.followLimit)continue
      button(card,selected?'Stay at camp':'Follow me',()=>act(async()=>{
        const next=selected?chosen.filter(x=>x!==id):[id,...chosen].slice(0,r.followLimit)
        localStorage.setItem(r.key,next.join(','))
        r.followers=companions(r.key,pets,r.followLimit)
        r.follower=r.followers[0]||null
        await refresh()
      }),false,!selected)
    }
    const help=element(team,'details',null,'ranch-notes')
    element(help,'summary','Equipment & following')
    note(help,'Only equipped pets grant bonuses. Full slots never block taming. Following is saved on this device.')
    if(state.farmRoster)note(help,'Pet slots are shared. Each pet only follows and boosts its assigned farm.')
    return
  }

  const index = Number(detail?.pen ?? 0)
  let slot = valid(index,3) ? index : valid(index,9) ? Math.floor(index/3) : 0
  const garden = state.journey.garden
  const bucket = state.tools.find(t=>t.id===7003)
  const vouchers=supportsAnimals(ctx.c)
  const allPens=element(host,'details',null,'ranch-notes ranch-switch')
  element(allPens,'summary','Change pen · '+garden.unlockedPens+' / 3 open')
  const nav = element(allPens,'nav',null,'pen-switch')
  nav.setAttribute('aria-label','Choose a pen')
  const body = element(host,'div',null,'stack care-pane')
  function show(s) {
    if (busy) return
    slot = s
    detail.pen=s
    allPens.open=false
    alert.hidden = true
    nav.replaceChildren()
    body.replaceChildren()
    for (const i of slots) {
      const b = button(nav,'Pen '+(i+1)+' · '+(r.pens[i].locked?'Locked':r.pens[i].count+'/3'),()=>ctx.open?ctx.open('pen',{...detail,pen:i}):show(i),false,i===s)
      b.setAttribute('aria-pressed',String(s===i))
    }
    const pen = r.pens[s]
    const accounts=parent=>{
      if(vouchers&&ctx.open)button(parent,pen.locked||pen.count===3?'My animals':'Choose animal from bag',()=>ctx.open('market',{animalTab:'mine'}),false,false).className='secondary'
      const reserve=element(parent,'details',null,'ranch-notes')
      element(reserve,'summary','Ranch costs & reserve')
      const occupiedLosses=r.pens.filter(p=>p.disposalFee!=null)
      const due=occupiedLosses.reduce((sum,p)=>sum+p.disposalFee*BigInt(p.animals.filter(a=>a.occupied&&a.dead).length),0n)
      if(due)note(reserve,'Optional disposal for all dead animals · '+(due/amount(1))+' SEED total. Clear one spot at a time.')
      note(reserve,'Tip · Keep at least 55 SEED in reserve when starting out and 135 SEED on a full ranch. Clearing nine dead animals can cost up to '+(9*r.disposal.maxFee)+' SEED in total. No minimum balance is required to keep animals.')
    }
    if(pen.locked){
      const unlock=element(body,'article',null,'tile unlock-cost')
      accounts(body)
      return renderExpansion(unlock,ctx,true,s)
    }
    const hasBucket=holding(ctx,7003)
    const {panes,select:changeTab}=panelTabs(body,[['animals','Animals'],['water','Water'],['feeder','Feeder']],{
      initial:detail.penTab||(hasBucket?'water':'animals'),label:'Pen '+(s+1),onChange:key=>{detail.penTab=key}})
    const go = (position,kind,breed)=>()=>submit(()=>planPen(ctx,s,position,kind,breed))
    const water = element(panes.water,'article',null,'tile trough-card')
    const waterLabel=element(water,'strong')
    const meter=quantity(water,pen.level,pen.capacity)
    meter.className='water-gauge'
    const waterHint=note(water,'')
    const refill=hasBucket&&button(row(water),'Fill trough',go(0,'fill'),true)
    let now=r.tick,level=pen.level,timers=[],checking=false
    function updateTimers(frame){
      if(busy||checking||!host.contains(water))return
      now=Number(frame?.tick??r.tick)
      const rain=rainNow(state)
      const drain=pen.rate||pen.evaporation
      level=rain?pen.capacity:Math.max(0,pen.level-Math.max(0,now-r.tick)*drain)
      meter.value=level
      waterLabel.textContent='Trough · '+Math.floor(level*1000/pen.capacity)/10+'% full · '+level.toLocaleString('en-US')+' / '+pen.capacity.toLocaleString('en-US')
      waterHint.className=rain?'rain-note':level?'muted':'warn'
      waterHint.textContent=(rain?'Rain keeps this trough full · No tool wear':!level?'Empty':
        (pen.rate?'Water for ':'Evaporates in ')+seconds(Math.ceil(level/drain)))
      if(refill){
        waterHint.textContent+=' · Bucket '+(bucket?.uses||0)+' charges'
        const reason=rain?'Rain · Trough full':level>=pen.capacity?'Trough full':
          !bucket?.held?'Get a bucket at the Workshop':!bucket.uses?'Fill your bucket at the farm well':''
        if(!reason)waterHint.textContent+=' · Base wear '+state.rules.wear[7003]+' durability'+(activeMeal(state.meal)?' · '+effectText(state.meal):'')
        refill.textContent=reason||'Fill trough'
        refill.disabled=!!reason
      }else if(!rain&&level<pen.capacity)waterHint.textContent+=' · '+(bucket?.held?selectHint('the bucket'):'Get a bucket at the Workshop.')
      let changed=false
      for(const update of timers)changed=update()||changed
      if(changed&&ctx.refresh){
        checking=true
        Promise.resolve(ctx.refresh()).finally(()=>{checking=false})
      }
    }
    const selectedVoucher=()=>{
      const id=ctx.heldItem?.()
      return vouchers&&typeof id==='bigint'&&rows.find(row=>row.kind===12&&BigInt(row.id)===id&&state.styleStock?.['Farm:'+row.id]>0n)
    }
    let breed = pen.animal
    const animalList = r.breeds.flatMap((spec,i)=>spec[garden.climate]>0 ? [i] : [])
    if (breed == null) {
      const heldBase=selectedVoucher()?.base
      breed = animalList.find(i=>holding(ctx,5000+i)||heldBase===5000+i) ?? animalList.find(i=>r.animals[i]>0n) ?? animalList[0]
      const label = element(panes.animals,'label','Choose a breed ')
      const select = element(label,'select')
      for (const i of animalList) {
        const option = element(select,'option',title(rows,5000+i)+' · '+r.animals[i]+(vouchers?' vouchers · ':' owned · ')+r.breeds[i].cost+' SEED')
        option.value = String(i)
        option.selected = i===breed
      }
      select.onchange = ()=>{ if (!busy) {breed=Number(select.value); drawSlots()} }
    }
    const details = element(panes.animals,'div',null,'stack')
    const waterNeeds=element(panes.water,'div',null,'stack')
    const links=row(body)
    accounts(links)
    button(links,'Refresh',update,false,false).className='text'
    function drawSlots() {
      timers=[]
      details.replaceChildren()
      waterNeeds.replaceChildren()
      panes.feeder.replaceChildren()
      if (!valid(breed,11)){
        note(details,'No breeds currently suit this farm.')
        note(panes.feeder,'No breeds currently suit this farm.')
        return updateTimers(state.live||state)
      }
      const spec = r.breeds[breed], name = title(rows,5000+breed), product = title(rows,6000+breed)
      const rules=pen.rules??spec
      const meal = feedSpec(r,pen,breed,garden.climate,false), boosted = feedSpec(r,pen,breed,garden.climate,true)
      const care=pen.care??spec
      const {hungryAfter,stopAfter,criticalAfter,dieAfter}=care
      const stock = garden.stock[16+meal.crop]
      const card = element(details,'div',null,'tile breed-card')
      const line = row(card)
      portrait(line,display(rows,'Farm',5000+breed)?.image,name)
      const intro=element(line,'div',null,'grow')
      element(intro,'strong',name+' → '+rules.units+' × '+product+' · '+seconds(meal.ticks))
      const foodName=title(rows,4000+meal.crop)
      const hasCrop=holding(ctx,4000+meal.crop)
      const hasBoost=holding(ctx,7001)&&r.feed>0n&&boosted.ticks<meal.ticks
      const mealHint=element(intro,'small','Meal · '+meal.units+' × '+foodName+' · '+stock+' in bag')
      if(stock<BigInt(meal.units))mealHint.className='warn'
      else if(!hasCrop&&!hasBoost&&pen.animals.some(p=>p.occupied&&!p.dead&&!p.resolved&&!p.ready))
        element(intro,'small',selectHint(foodName))
      portrait(line,display(rows,'Farm',6000+breed)?.image,product)
      if(penDiffers(pen,spec,garden.climate))note(card,'This pen keeps its original care and production rules until empty.')
      const threshold=button(card,'',()=>changeTab('water',true),false,false)
      const required=element(waterNeeds,'strong',name+' · Minimum water '+waterLevel(meal.water,pen.capacity)+(boosted.ticks<meal.ticks?' or '+waterLevel(boosted.water,pen.capacity)+' with Feed':''))
      required.className='water-ready'
      timers.push(()=>{
        const suffix=level>=meal.water?'Water sufficient':level>=boosted.water&&r.feed>0n?'Only with Feed':'Refill needed'
        threshold.textContent='Trough '+Math.floor(level*1000/pen.capacity)/10+'% · '+suffix+' ›'
        threshold.className='text ranch-water '+(level>=meal.water?'water-ready':'warn')
      })
      const careGuide=element(waterNeeds,'details',null,'ranch-notes')
      element(careGuide,'summary','Care schedule & water use')
      note(careGuide,'Each animal drinks '+(900*rules.thirst).toLocaleString('en-US')+' water units per game day.')
      note(careGuide,'Minimum trough level · '+waterSummary(meal,pen)+' to feed'+
        (boosted.ticks<meal.ticks?' · '+waterSummary(boosted,pen)+' with Feed':'')+'. This covers three animals. They drink over time.')
      note(careGuide,'Hunger starts after '+seconds(hungryAfter)+' and can reduce yield. Production stops after '+seconds(stopAfter)+
        '. An animal becomes critical after '+seconds(criticalAfter)+' and dies after '+seconds(dieAfter)+' without food.')
      note(careGuide,'Feed by hand to start production. Clear any finished cycle first. '+
        (vouchers?'Animals in your bag continue aging without food or water. ':'An animal in your bag needs no care. ')+
        'Emptying the pen returns all unused food.')
      if(vouchers&&pen.count<3){
        const info=element(card,'small','Checking voucher lifespan…')
        Promise.resolve(ctx.c.RoundPolicy.maxLifespan(5000+breed)).then(t=>{
          info.textContent='Lifespan from adoption · '+lifetime(t,state.speed)
        }).catch(()=>{info.textContent='Refresh to check adoption terms.'})
      }
      const fee=expectedDisposalFee(spec.cost,r.disposal)
      note(careGuide,'A dead '+name+' keeps its spot until moved or cleared. '+(fee?'Clearing costs '+fee/amount(1)+' SEED.':'No SEED fee applies.'))
      const feeder=element(panes.feeder,'section',null,'feeder-panel')
      const price=state.rules.feederPrice
      const feederAction=(kind,meals)=>()=>submit(()=>planFeeder(ctx,s,kind,meals))
      if(!pen.feeder){
        const controls=row(feeder)
        element(controls,'strong','Automatic feeder')
        const short=state.balance<amount(price)
        button(controls,'Unlock · '+price+' SEED',feederAction('unlock'),short||state.trade)
        element(feeder,'small',(state.trade?'Shop paused. ':short?'Not enough SEED. ':'')+
          'Optional · One shared feeder for all 3 spots. Manual feeding needs food and water only.')
      }else if(!pen.count){
        element(feeder,'strong','Shared feeder · Unlocked')
        element(feeder,'small','Move an animal into this pen before adding food.')
      }else{
        const {meals,eligible}=pen.stock
        const room=care.mealCapacity-meals
        const max=Math.min(room,Number(stock/BigInt(meal.units)))
        const header=row(feeder)
        element(header,'strong','Shared feeder · '+meals+' / '+care.mealCapacity+' meals')
        element(header,'small',meals*meal.units+' × '+foodName+' stored')
        quantity(feeder,meals,care.mealCapacity,'Shared food reserve').className='food-gauge'
        const controls=element(feeder,'div',null,'feeder-controls')
        if(!eligible)element(controls,'small','No animal can eat automatically yet. Check the Animals tab.')
        else if(!max)element(controls,'small',room?'Need '+meal.units+' × '+foodName+' in your bag.':'Feeder full.')
        else if(!hasCrop)element(controls,'small',selectHint(foodName))
        else{
          const count=element(controls,'select')
          count.setAttribute('aria-label','Meals for pen '+(s+1))
          for(let n=1;n<=max;n++)element(count,'option',n+' meal'+(n===1?'':'s')+' · '+(n*meal.units)+' × '+foodName).value=String(n)
          count.value='1'
          button(controls,'Store meals',()=>feederAction('deposit',Number(count.value))())
        }
        if(meals)button(controls,'Withdraw unused',feederAction('withdraw'),false,false).className='secondary'
        element(feeder,'small','Each animal eats every '+seconds(hungryAfter)+' until collection and every '+seconds(criticalAfter)+' while idle. Count from its last meal.')
        const help=element(feeder,'details',null,'ranch-notes')
        element(help,'summary','How meals are shared')
        note(help,'The earliest meal goes first. If there is too little food for a tie, priority starts at spot 1 and rotates to the spot after the last animal fed.')
        note(help,'Missed meals cannot be made up. Feed by hand to start a cycle. Collect by hand to save food. Weather can still affect production.')
      }
      const boxes = pen.count&&element(details,'div',null,'grid pen-spots')
      for (const p of pen.animals) {
        if(!p.occupied)continue
        const box = element(boxes,'article',null,'tile pen-spot '+(p.dead?'lost':p.resolved?'ready':'occupied'))
        const pos = p.position
        const listed=p.individual?.listing?.open
        element(box,'strong','Spot '+(pos+1)+' · '+name+(p.individual?' #'+p.individual.id:''))
        let extra
        const more=()=>{
          if(!extra){
            extra=element(box,'details',null,'ranch-notes ranch-animal')
            element(extra,'summary','Manage')
          }
          return extra
        }
        if(p.individual){
          const x=p.individual
          const limit=element(more(),'small')
          const expiry=element(box,'small','','warn')
          const maximum=seconds(Number(x.expiresAt-x.born))
          const remaining=()=>{
            const left=Number(x.expiresAt)-now
            limit.textContent='Max life '+maximum+(p.dead?'':' · '+seconds(left)+' left')
            expiry.hidden=p.dead||left>dieAfter
            if(!expiry.hidden)expiry.textContent='Lifetime left · '+seconds(left)
            return !p.dead&&left<=0
          }
          remaining()
          timers.push(remaining)
          if(listed)note(box,'Listed · Cancel the listing before moving or clearing this animal.')
          if(ctx.open)button(more(),'Animal market · #'+x.id,()=>ctx.open('market',{animalTab:'mine',animalSerial:x.id}),false,false).className='secondary'
        }
        if(!p.dead){
          const message=note(box,'')
          // A shared reserve can cover another spot first. Trust the next
          // meal from the contract, never assign the entire reserve to this animal.
          const scheduled=p.nextMeal>0
          const span=scheduled?p.nextMeal-p.lastFed:dieAfter
          const life=quantity(box,0,span,scheduled?'Time to next automatic meal':'Time to starvation without food')
          const deadlines=[hungryAfter,stopAfter,criticalAfter,dieAfter]
          const stageName=['Healthy','Hungry','Production paused','Critical']
          timers.push(()=>{
            const until=p.lastFed+span-now
            const remaining=p.lastFed+deadlines[p.stage]-now
            life.value=Math.max(0,until)
            const change=remaining<=0||until<=0
            const urgent=!scheduled&&p.stage>0
            life.className=urgent?'care-life urgent':'care-life'
            message.className=urgent?'warn':'muted'
            const stage=p.stage===0&&!scheduled?'Hungry in '+seconds(remaining):stageName[p.stage]
            message.textContent=change?'Checking care…':stage+(scheduled?' · Meal in ':' · Starvation in ')+seconds(until)
            return change
          })
          if(pen.feeder&&!scheduled){
            const eligible=pen.stock.eligible&(1<<pos)
            const hint=eligible?
              (pen.stock.meals>=care.mealCapacity?'No meal scheduled. Collect produce to stretch the shared stock.':'No meal scheduled. Add food to the shared feeder.'):
              p.ready?'Finish this cycle to resume automatic feeding.':'Feed by hand to resume automatic feeding.'
            element(box,'small',hint,'warn')
          }
        }
        if (p.dead) {
          const fee=pen.disposalFee,price=(fee/amount(1))+' SEED'
          const short=state.balance<fee
          element(box,'p','Dead · Spot occupied','warn')
          note(box,(fee?'Disposal costs '+price+'.':'No SEED fee to dispose.')+' Disposal permanently removes the animal.')
          if(short)element(box,'small','Not enough SEED. Refresh after topping up.','warn')
          if(!listed)button(box,fee?'Clear spot · '+price:'Clear spot · No SEED fee',go(pos,'clear'),short)
        } else if (p.resolved) {
          element(box,'b',p.units?p.units+' × '+product+' ready':'No produce this cycle')
          note(box,p.units?'Collect before feeding again.':'Clear the cycle, then feed again.')
          button(box,p.units?'Collect':'Clear cycle',go(pos,'collect'))
        } else if (p.ready) {
          const progress=note(box,'')
          const elapsed=quantity(box,0,Math.max(1,p.ready-p.lastFed),'Production progress')
          elapsed.className='care-production'
          timers.push(()=>{
            elapsed.value=Math.min(elapsed.max,Math.max(0,now-p.lastFed))
            progress.textContent=p.ready<=now?'Checking production…':'Producing · '+seconds(p.ready-now)+' left'
            return p.ready<=now
          })
        } else {
          if(hasCrop||hasBoost){
            const label=hasBoost?'Use 1 Feed · '+seconds(boosted.ticks):'Feed'
            const feed=button(box,label,go(pos,hasBoost?'boost':'feed'),true)
            const required=hasBoost?boosted:meal
            timers.push(()=>{
              const blocked=stock<BigInt(required.units)?'Need food':level<required.water?'Fill trough first':''
              feed.textContent=blocked||label
              feed.disabled=!!blocked
            })
          }
          if(!listed&&!p.individual)button(more(),'Return to bag',go(pos,'remove'),false,false).className='secondary'
        }
        if(!listed&&p.individual)button(more(),'Return to bag',go(pos,'remove'),false,false).className='secondary'
      }
      // A purchase always goes to the bag. Ask for a spot only when moving in.
      const empty=pen.animals.filter(p=>!p.occupied)
      if(empty.length){
        const choice=ctx.heldItem?.()
        const voucher=selectedVoucher()
        const selectedStyle=voucher?.base===5000+breed?voucher:null
        const have=!!selectedStyle||r.animals[breed]>0n
        const add=element(details,'div',null,'row ranch-adopt')
        element(add,'small',empty.length+' / 3 spots free')
        if(have&&!selectedStyle&&!holding(ctx,5000+breed)){
          element(add,'small',selectHint(name+(vouchers?' voucher':'')))
        }else if(have){
          let position=empty[0].position
          if(empty.length>1){
            const spot=element(add,'select')
            spot.setAttribute('aria-label','Placement')
            for(const p of empty)element(spot,'option','Spot '+(p.position+1)).value=String(p.position)
            spot.onchange=()=>{position=Number(spot.value)}
          }
          if(selectedStyle)button(add,'Redeem '+selectedStyle.name,()=>submit(()=>planPen(ctx,s,position,'stable',breed,choice)))
          else button(add,vouchers?'Redeem voucher':'Move from bag',()=>go(position,'stable',breed)())
        }else{
          const reason=state.trade?'Shop paused':state.balance<amount(spec.cost)?'Low SEED':''
          button(add,(vouchers?'Buy voucher':'Buy for bag')+' · '+spec.cost+' SEED',go(empty[0].position,'buy',breed),!!reason)
          if(reason)element(add,'small',reason,'warn')
        }
      }
      updateTimers(state.live||state)
    }
    drawSlots()
    ctx.onClock?.(updateTimers)
  }
  show(slot)
}
