import {estimateGrowth} from './growth.mjs?v=c48500a5f82c8acc'

export function cropCare(duration,rule) {
  if(!(duration>0n))throw Error('Missing crop duration.')
  // Each deadline is rounded up independently at sowing.
  const due=bps=>(duration*BigInt(bps)+9999n)/10000n
  return {reminder:due(rule.intervalBps),damage:due(rule.damageBps),death:due(rule.deathBps)}
}

// A full gauge is one uninterrupted dry spell to the NEXT loss, starting
// at full hydration. A threshold reached on the maturity tick still counts.
export function soilState({care,elapsed,remaining,rain,damaged,expiresIn}){
  if(!care||!(remaining>0)||elapsed<0)return
  const limit=BigInt(damaged?care.death:care.damage)
  if(limit<=0n)return
  const dry=rain?0n:BigInt(elapsed)
  const left=limit-dry
  return {
    percent:left<=0n?0:Number((100n*left+limit-1n)/limit),
    low:dry>=care.reminder,damaged:!!damaged,
    safe:left>remaining&&(expiresIn==null||expiresIn>remaining),
  }
}

// Deduplicate rates and epoch reads across plots in a single pinned batch.
// Never use cached rates for another block, account or farm.
const batches=new WeakMap()
function rates(c,account,bed,at){
  let batch=batches.get(at)
  if(!batch||batch.c!==c||batch.account!==account||batch.block!==at.blockTag){
    batch={c,account,block:at.blockTag,epoch:c.Homestead.epochBlock(at),tags:new Map()}
    batches.set(at,batch)
  }
  const key=bed.tags+'/'+bed.talentVersion
  if(!batch.tags.has(key))batch.tags.set(key,c.TalentLogic.ratesForTags(account,bed.tags,bed.talentVersion,at))
  return Promise.all([batch.epoch,batch.tags.get(key)])
}

async function inspectSoil(c,account,i,at,bed){
  const {duration,progress,lastBlock}=bed.clock
  if(lastBlock==null||bed.hydratedAt==null||bed.intervalBps==null||bed.damageBps==null||bed.deathBps==null)return
  const care=cropCare(duration,bed)
  const elapsed=lastBlock-bed.hydratedAt,damaged=bed.droughtDamaged
  // Base speed is the slowest possible growth. Only look up bonuses
  // when they could turn a marginal crop into a safe one.
  let remaining=duration-progress/10000n
  if((damaged?care.death:care.damage)-elapsed<=remaining){
    try{
      const [epoch,[day,night]]=await rates(c,account,bed,at)
      remaining=estimateGrowth(bed,epoch,day,night).remaining
    }catch{
      // A missing optional rate must not block the farm or promise safety.
    }
  }
  const soil=soilState({care,elapsed,damaged,remaining})
  if(soil?.safe&&c.Homestead.cropExpiresAt){
    try{soil.safe=await c.Homestead.cropExpiresAt(account,i,at)>lastBlock+remaining}
    catch{soil.safe=false}
  }
  return soil
}

// Shared by the initial garden, the RC7 transaction refresh and visible beds.
// Never use the one-time manual bonus flag as a soil reading.
export async function readPlot(c,account,i,at,showSoil=true){
  const [bed,mature]=await c.Homestead.inspect(account,i,at)
  const {duration,progress}=bed.clock
  if(!(duration>=0n&&progress>=0n&&progress<=duration*10000n&&bed.crop>=0n&&bed.crop<16n))
    throw Error('Unable to verify this farm update.')
  const dead=bed.dead||bed.weatherDead
  const plot={used:duration>0n,crop:Number(bed.crop),mature,dead,
    plantedAt:bed.plantedAt,watered:bed.watered,hydratedAt:bed.hydratedAt,waterCost:bed.waterCost,
    percent:duration?Number(progress*100n/(duration*10000n)):0}
  if(showSoil&&plot.used&&!mature&&!dead)plot.soil=await inspectSoil(c,account,i,at,bed)
  return plot
}
