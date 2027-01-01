import {getDesign} from './catalog-definitions.mjs?v=d04b8ba9a86d74f4'
import {beerId,beerTraits} from './beer.mjs?v=d04b8ba9a86d74f4'
import {demand,duration,dueTicks,feeInSeed,readBreed,readCrop,readGearRules,readRecipes} from './balance.mjs?v=d04b8ba9a86d74f4'

import {scoutTraits,cropName} from './scout-rules.mjs?v=d04b8ba9a86d74f4'
import {realSeconds} from './clock.mjs?v=d04b8ba9a86d74f4'
import {lifetime} from './livestock.mjs?v=d04b8ba9a86d74f4'

// NFT appearance comes from Studio. Numerical game rules are read at the
// wallet snapshot block, including for designs the player does not own.
export async function liveTraits(ctx,card,traits) {
  const {c,a,state,talents}=ctx
  const at={blockTag:state.blockTag}, id=card.pet?.design??card.character?.design??Number(card.id), generation=card.pet?.generation??card.character?.generation??
    ((card.kind===1||card.kind===2)&&getDesign(card.kind+6,id)?
      Number((await c.Homestead.propertyInfo(card.kind,id,at))[1]):1)
  if(card.collection==='Farm'&&id===beerId)
    return state.beer?[...new Map([...traits,...beerTraits(state.beer.rules)])]:traits
  const category=card.kind<3?card.kind:card.collection==='Wildlife'?3:null
  if(category!=null){
    const revision=await c.AttributeRegistry.talentRevision(at)
    const [profile,extra]=await Promise.all([
      c.AttributeRegistry.profileAt(category,generation,id,revision,at),
      c.TalentLogic.specialAt(category,generation,id,revision,at)
    ])
    const bonuses={...talents.flatten(extra)}
    for(const key of talents.bonusFields)bonuses[key]=Number(profile.bonuses[key])
    const attributes=traits.map(([trait_type,value])=>({trait_type,value}))
    const result=new Map(talents.withTalents({attributes},bonuses,category===3).attributes.map(t=>[t.trait_type,t.value]))
    if(category===0&&c.PaidDraw?.characterName){
      const token=BigInt(card.character?.id??card.id)
      const [name,used]=await Promise.all([c.PaidDraw.characterName(token,at),c.PaidDraw.everEquipped(token,at)])
      if(typeof name!=='string'||name&&!/^[a-zA-Z0-9]{1,10}$/.test(name)||typeof used!=='boolean')throw Error('Invalid character traits.')
      result.set('Character Name',name||card.name||'Character #'+token)
      result.set('Name Status',name?'Named':'Unnamed')
      result.set('Renamed',name?'Yes':'No')
      result.delete('Renames Remaining')
      result.set('Free Renames Remaining',name?'0':'1')
      result.set('Ever Equipped',used?'Yes':'No')
    }
    if(category===3){
      // A species is keyed by its Genesis design, not the ERC-721 token ID.
      // A previously arrived visitor keeps the terms locked for that visit.
      const modern=typeof c.Habitat.spawnRule==='function'
      const [[meal,window,chance],rule,rate,cooldown]=await Promise.all([
        c.Habitat.petRule(id,at),
        modern?c.Habitat.spawnRule(id,at):null,
        modern&&c.FarmBalance?.encounterRate?c.FarmBalance.encounterRate(at):null,
        modern&&c.Habitat.scoutCooldown?c.Habitat.scoutCooldown(at):null
      ])
      if(modern){
        result.set('Rule source','On-chain · block '+state.blockTag)
        for(const [name,value] of Object.entries(scoutTraits(rule)))result.set(name,value)
        if(rate!=null)result.set('Base scout rate',Number(rate)/100+'% · any eligible visitor')
        const atSpeed=ticks=>realSeconds(ticks,state.speed)+'s at '+state.speed+'×'
        if(cooldown!=null)result.set('Scout cooldown',cooldown+' ticks'+(state.speed?' · '+atSpeed(cooldown):''))
        if(state.speed)result.set('Visit duration',atSpeed(window))
      }
      const name=n=>modern?cropName(n):'Farm #'+(4000+Number(n))
      const ingredients=meal.units+' × '+name(meal.crop)
      result.set('Visitor meal',ingredients+(meal.extraUnits?' + '+meal.extraUnits+' × '+name(meal.extra):''))
      result.set('Visit window (ticks)',String(window))
      result.set('Base taming chance',Number(chance)/100+'%')
      result.set('Applies to',modern?'New scouts and visits':'New visits')
    }
    return [...result]
  }
  const values=new Map(traits)
  const set=(key,value)=>values.set(key,String(value))
  if(card.collection==='Farm'&&((id>=3000&&id<3016)||(id>=5000&&id<5011))){
    const seed=id<4000,index=id%1000
    const spec=seed?state.rules?.crops[index]??await readCrop(c,index,at):
      state.rules?.breeds[index]??await readBreed(c,index,at)
    set('Applies to',seed?'New plantings':'New pens')
    if(seed&&spec.harvestLimit){
      set('Maximum harvests',spec.harvestLimit)
      if(spec.harvestLimit>1)set('Regrowth time',spec.durationBps/100+'% of base duration, original lifespan')
    }
    const modern=typeof c.RoundPolicy?.maxLifespan==='function'
    if(modern){
      const limit=await c.RoundPolicy.maxLifespan(id,at)
      set('Maximum Lifespan (ticks)',limit)
      if(state.speed)set('Maximum lifespan at '+state.speed+'×',lifetime(limit,state.speed))
      set('Age begins',seed?'At planting. Harvest before expiry.':'At adoption in a pen. Feeding and transfer never reset age.')
      if(!seed){
        set('Mint route','Animal adoption voucher')
        set('Applies to','New adoptions. Each occupied pen keeps its care schedule.')
        set('Hunger (ticks)',spec.hungryAfter)
        set('Production stop (ticks)',spec.stopAfter)
        set('Critical (ticks)',spec.criticalAfter)
        set('Starvation (ticks)',spec.dieAfter)
        if(state.speed){
          set('Feeder while producing',lifetime(spec.hungryAfter,state.speed)+' since last meal')
          set('Feeder while idle',lifetime(spec.criticalAfter,state.speed)+' since last meal')
          set('Starvation without food',lifetime(spec.dieAfter,state.speed)+' since last meal')
        }
      }
    }
    set('Shop price (SEED)',seed?spec.seedCost:spec.cost)
    values.delete('Base duration (blocks)')
    values.delete('Water per block')
    set('Base duration (ticks)',seed?spec.baseBlocks:spec.blocks)
    if(seed){
      set('Base harvest (units)',spec.units)
      set('Water demand',demand(spec.water))
      set('Water per plot',spec.water)
      set('Water capacity',dueTicks(spec.baseBlocks,spec.intervalBps))
      set('Crop tags',['Tropical','Flower','Cold'].filter((_,i)=>spec.tags&(1<<i)).join(' / ')||'None')
    }else{
      set('Base production (units)',spec.units)
      set('Feed item ID',4000+spec.food)
      set('Feed units',spec.amount)
      set('Care basis',modern?'Time since adoption or last meal. In a bag the clock runs without food or water.':
        'Game ticks since entry or last meal, independent of climate and production boosts')
      values.delete('Feeder capacity (meals)')
      set('Feeder capacity per pen (meals)',spec.mealCapacity)
      set('Feeder unlock per pen (SEED)',state.rules?.feederPrice??await c.FarmBalance.feederPrice(at))
      set('Water per tick',spec.thirst)
      set('Water per game day',900*spec.thirst)
      set('Disposal fee (SEED)',state.rules?feeInSeed(spec.cost,state.rules.disposal):await c.FarmBalance.disposal(spec.cost,at))
    }
    for(const region of ['Plains','Coast','Highlands']){
      const ticks=duration(spec,region.toLowerCase())
      const add=(key,n)=>set(region+' '+key+' (ticks)',ticks?n:'Unavailable')
      values.delete(region+' duration (blocks)')
      add('duration',ticks)
      if(seed){
        add('watering due',dueTicks(ticks,spec.intervalBps))
        add('drought damage',dueTicks(ticks,spec.damageBps))
        add('withering',dueTicks(ticks,spec.deathBps))
      }else{
        add('hunger',spec.hungryAfter)
        add('production stop',spec.stopAfter)
        add('critical',spec.criticalAfter)
        add('starvation',spec.dieAfter)
        set(region+' minimum water',ticks?3*ticks*spec.thirst:'Unavailable')
      }
    }
  }else if(card.collection==='Items'){
    const gear=state.gearRules??await readGearRules(c,at)
    if(id===7000||id===7001){
      set('Bonus (bps)',id===7000?gear.fertilizerBps:gear.feedBps)
      const inputs=(await readRecipes(c,at)).filter(r=>r.output===card.id)
      set('Recipe',inputs.map(r=>r.amount+' × Farm #'+r.input).join(' or ')||'Unavailable')
    }else{
      set('Durability',gear.limits[id])
      if([7002,7003,7006].includes(id)){
        const points=state.rules?.wear[id]??await c.FarmBalance.actionWear(id,at)
        set('Base wear per action',points)
        if(id===7006)set('Condition','Harvest or clear a plot with '+points+' sickle durability')
      }
      if(id===7002||id===7003){
        const spec=id===7002?gear.can:gear.bucket
        set('Well cost (bps)',spec.costBps)
        set('Uses per fill',spec.uses)
        if(id===7002)set('First watering (bps)',gear.wateringBps)
      }
      if(id===7005)set('Condition','Spend hammer durability and SEED to open three spots')
    }
  }else if(card.collection==='Farm'){
    const cost=await c.TalentLogic.materialCost(id,at)
    set(id<5000?'Units to craft Feed':'Units to craft Fertilizer',cost||'Unavailable')
  }
  if(c.Monetary&&card.collection==='Farm'&&[4,6].includes(Math.floor(id/1000))){
    const [stock,reserve]=await c.Monetary.pools(id,at)
    set('Pool stock',stock)
    set('Pool reserve',ctx.formatEther(reserve*10n**16n)+' SEED')
    for(const buy of [true,false]){
      const label=buy?'Official sale':'Official buyback'
      if(buy&&stock<=1n){set(label,'Unavailable');continue}
      try{
        const [,,total]=await c.Monetary.quote(id,buy,1n,at)
        set(label,ctx.formatEther(total)+' SEED · 1 unit, tax included')
      }catch{set(label,'Unavailable')}
    }
  }else if(card.collection==='Items'||(card.collection==='Farm'&&[4,6].includes(Math.floor(id/1000)))){
    const [,,terms]=await c.OfficialStore.quote(a[card.collection],id,at)
    const price=value=>value?ctx.formatEther(value)+' SEED':'Unavailable'
    set('Official sale',price(terms.sale))
    set('Official buyback',price(terms.enabled&&terms.buyback))
  }
  return [...values]
}
