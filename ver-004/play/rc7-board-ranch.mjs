// RC7 uses the same pinned-block checks as readRanch, split by changed subsystem.
// The shared ranch module is also used by older releases and the editor.
import {animalRecord,animalListing,supportsAnimals} from './livestock.mjs?v=3dbdbf28b02f0a67'
import {individual,effective} from './pet-profile.mjs?v=3dbdbf28b02f0a67'
import {feedingTerms} from './balance.mjs?v=3dbdbf28b02f0a67'
import {readFeeder,readFeedStock} from './feeding.mjs?v=3dbdbf28b02f0a67'
import {expectedDisposalFee} from './ranch.mjs?v=3dbdbf28b02f0a67'

// Positions in Wildlife are fixed. Position 0 remains empty if its occupant leaves.
const breeds = ['chicken','cow','sheep','pig','duck','bee','peacock','buffalo','alpaca','yak','reindeer']
const slots = [0,1,2]
const check = (ok, message = 'This position changed. Refresh your ranch.') => {
  if (!ok) throw Error(message)
}
const valid = (n, end) => Number.isInteger(n) && n >= 0 && n < end
const perCent = bps => Number(bps) / 100 + '%'
const same = (a,b) => String(a).toLowerCase() === String(b).toLowerCase()
const display = (rows,group,id) => rows.find(r => r.collection === group && Number(r.id) === id)
const companionKey = (a,account,key) => 'blockshire:ver-004-rc4:companion:' + a.Wildlife.toLowerCase() + ':' + account.toLowerCase() + (key===undefined?'':':'+key)

// Only the visual preference belongs to this browser. All bonuses and ownership
// come from Habitat, including holdings transferred since the last visit.
function companions(key,pets,limit) {
  let ids=[]
  try { ids=(localStorage.getItem(key)||'').split(',') } catch {}
  return [...new Set(ids)].map(id=>pets.find(p=>p.active&&!p.away&&String(p.id)===id)).filter(Boolean)
    .slice(0,limit).map(p=>({id:String(p.id),species:p.species-1,name:p.name,image:p.image,filter:p.traits.filter,shimmer:p.traits.shimmer}))
}

// A full pen shares one schedule until it is emptied. Two pens of the
// same breed can therefore have different clocks, meals and water rates.
async function readPenRules(c,account,slot,at={}) {
  const [period,thirst,food,amount,factor,units]=await c.Workshop.penRules(account,slot,at)
  check(period>0n && thirst>0n && food<16n && amount>0n && factor>0n && units>0n)
  return {period:Number(period),thirst:Number(thirst),food:Number(food),
    amount:Number(amount),factor:Number(factor),units:Number(units)}
}

async function readResident(c,who,slot,position,breed,at){
  if(!supportsAnimals(c))return
  const serial=await c.RoundPolicy.serialAt(who,slot,position,at)
  const individual=await animalRecord(c,serial,at)
  check(individual&&same(individual.owner,who)&&individual.breed===Number(breed)&&
    individual.slot===slot&&individual.position===position)
  individual.listing=await animalListing(c,individual,at)
  return individual
}

// Start each occupied position's dependent reads as soon as it is known.
// Validate the shared feeding schedule after all pinned reads have settled.
async function readPen(who,slot,at,c,occupied) {
  const pen={slot,animal:null,species:'',count:0,animals:[]}
  const [records,rules,[hungryAfter,dieAfter,capacity,evaporation],feeder,terms]=await Promise.all([
    occupied&&Promise.all(slots.map(async position=>{
      const [breed,present,ready]=await c.Wildlife.animalAt(who,slot,position,at)
      if(!present)return null
      check(valid(Number(breed),11))
      const [o,feeding,individual]=await Promise.all([
        c.Wildlife.animalOutcome(who,slot,position,at),readFeeder(c,who,slot,position,at),
        readResident(c,who,slot,position,breed,at)
      ])
      return {breed,ready,o,feeding,individual}
    })),
    occupied&&readPenRules(c,who,slot,at),
    c.Workshop.penCare(who,slot,at),
    c.FarmBalance.feederUnlocked(who,slot,at).then(async unlocked=>({
      unlocked,stock:occupied&&unlocked?await readFeedStock(c,who,slot,at):undefined
    })),
    occupied&&c.FarmBalance.penFeeding(who,slot,at),
  ])
  pen.rules=occupied?rules:undefined
  pen.feeder=feeder.unlocked
  if(occupied){
    pen.care=feedingTerms(terms)
    if(feeder.unlocked){
      pen.stock=feeder.stock
      check(pen.stock.meals<=pen.care.mealCapacity)
    }
    check(pen.care.hungryAfter===Number(hungryAfter)&&pen.care.dieAfter===Number(dieAfter)&&rules.period<pen.care.hungryAfter)
  }
  check(capacity>0n&&evaporation>0n&&typeof pen.feeder==='boolean')
  Object.assign(pen,{capacity:Number(capacity),evaporation:Number(evaporation),hungryAfter:Number(hungryAfter),dieAfter:Number(dieAfter)})
  pen.animals=slots.map(position=>{
    if(!occupied||!records[position])return {position,occupied:false,ready:0}
    const {breed,ready,o,feeding,individual}=records[position]
    check(pen.animal==null||pen.animal===Number(breed))
    pen.animal=Number(breed)
    pen.species=breeds[pen.animal]
    pen.count++
    const dead=individual?.dead??o.dead
    check(dead||Number(o.lastFed)===feeding.lastFed&&feeding.stage<4)
    if(!dead&&feeding.nextMeal)check(!o.dead&&pen.stock?.meals&&(pen.stock.eligible&(1<<position))&&
      feeding.nextMeal===feeding.lastFed+(ready?pen.care.hungryAfter:pen.care.criticalAfter))
    return {position,occupied:true,ready:Number(ready),...feeding,hungry:o.hungry,individual,
      resolved:dead||o.resolved,dead,units:dead?0:Number(o.units)}
  })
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
// Wildlife and Habitat use region IDs 1..3. World scenes use indices 0..2.
async function crossingTerms(c,account,region,at){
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


// The renderer has one tick anchor for water in all open troughs. Rebase those
// few levels together, but inspect occupants only in pens the player touched.
export async function readPens({c,account,at,state},changed) {
  const open=state.journey.garden.unlockedPens
  const pens=await Promise.all(state.ranch.pens.map(async old=>{
    const {slot}=old
    if(slot>=open)return old
    const [water,pen]=await Promise.all([
      c.Workshop.trough(account,slot,at),
      changed.has(slot)?c.Wildlife.pens(account,slot,at).then(async summary=>{
        const updated=await readPen(account,slot,at,c,summary[1])
        updated.locked=false
        check(!!updated.count===summary[1])
        if(updated.animals.some(p=>p.dead)){
          const fee=await c.Wildlife.disposalFee(updated.animal,at)
          check(fee===expectedDisposalFee(state.rules.breeds[updated.animal].cost,state.rules.disposal),'Unexpected disposal fee. Refresh the ranch.')
          updated.disposalFee=fee
        }
        return updated
      }):old
    ])
    return {...pen,level:Number(water[0]),rate:Number(water[1])}
  }))
  return {pens,tick:Number(state.tick)}
}

async function readPets({c,a,account,state,rows,at},limitRead){
  const w=c.Wildlife
  const [holdings,party,tuning,limit]=await Promise.all([
    c.Habitat.holdings(account,at),c.Habitat.equipped(account,at),c.Habitat.petTuning(at),limitRead
  ])
  check(party.length<=Number(limit)&&party.every(x=>holdings.some(item=>item.id===x.id)))
  const pets = await Promise.all(holdings.map(async held => {
    const slot=party.findIndex(x=>x.id===held.id)
    const [info,identity,home,t,plains,highlands]=await Promise.all([
      w.pets(held.id,at),c.Habitat.individual(held.id,at),
      state.farmRoster&&slot>=0?c.Habitat.petFarm(held.id,at):undefined,
      w.traits?.(held.id,at),...[1,3].map(i=>c.Habitat.terrain?.(held.generation,held.design,2n**64n-1n,i,at))
    ])
    const species=Number(info.species),farmKey=state.farmRoster&&slot>=0?Number(home):undefined
    const away=farmKey!==undefined&&farmKey!==state.farmRoster.active
    const traits=individual(identity.appearance,identity.talentValue)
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
  return {pets,key,followLimit,followers,follower:followers[0]||null}
}

async function readVisitors({c,account,at,rows},conditions,region){
  const pool=await scoutTerms(c,account,at,conditions)
  const ids=[0,1,2,3,4].filter(i=>pool.mask&(1<<i)).map(i=>region*5+i+1)
  pool.visitors=await Promise.all(ids.map(async id=>{
    const pet=display(rows,'Wildlife',id),name=pet?.name||'M'+String(id).padStart(3,'0')
    const [food,window]=await c.Habitat.petRule(id,at)
    const meal=[[Number(food.crop),food.units]]
    if(food.extraUnits)meal.push([Number(food.extra),food.extraUnits])
    return {name,meal,window}
  }))
  return pool
}

async function readEncounter(ctx){
  const {c,a,account,state,rows,at}=ctx
  const [visit,conditions]=await Promise.all([c.Wildlife.encounter(account,at),c.Wildlife.conditions(account,at)])
  const stage=Number(visit.stage),region=Number(conditions.region)-1
  const withOrigin=state.farmRoster&&stage>0&&stage<4
  const [v,origin,crossing,pool]=await Promise.all([
    readVisit(c,a,account,at,visit,rows),
    withOrigin&&c.Habitat.visitFarm(account,at),
    crossingTerms(c,account,region,at),
    stage===0&&Number(conditions.eligible)?readVisitors(ctx,conditions,region):{}
  ])
  if(withOrigin){
    v.origin=Number(origin)
    v.away=v.origin!==state.farmRoster.active
  }
  return {level:Number(conditions.level),kinds:Number(conditions.kinds),farmId:conditions.farmId,
    region,mask:0,...crossing,...pool,
    harvests:Number(conditions.harvests),eligible:Number(conditions.eligible),visit:v}
}

export async function readCamp(ctx,includePets){
  const limitRead=ctx.c.Habitat.equipLimit(ctx.at)
  const [camp,limit,pets]=await Promise.all([
    readEncounter(ctx),limitRead,includePets&&readPets(ctx,limitRead)
  ])
  return {camp:{...camp,slots:Number(limit)},...pets}
}
