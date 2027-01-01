// The launch file holds the original economic settings. Use the active rules
// for new plantings, purchases and admissions, and each occupant's snapshot
// for existing plots and pens. Ticks, amounts and prices are bounded integers.
const cache = new WeakMap()
const climates = ['plains','coast','highlands']
const read = (value,fields) => Object.fromEntries(fields.map(name=>{
  const n=Number(value[name])
  if (!Number.isSafeInteger(n) || n<0) throw Error('Unable to read the current farm rules.')
  return [name,n]
}))
export const demand = cost => ['','Low','Medium','High'][Number(cost)]
export const canUnits = n => n+' water unit'+(Number(n)===1?'':'s')
export const duration = (spec,region) => Math.ceil((spec.baseBlocks??spec.blocks)*spec[region]/10)

export async function readCrop(c,id,at={}) {
  const [spec,water]=await c.FarmBalance.cropRule(id,at)
  const [intervalBps,damageBps,deathBps,tags]=await c.FarmBalance.cropCare(id,at)
  const cycles=await c.FarmRoster?.regrowth?.(id,at)
  const repeat=cycles?read({harvestLimit:cycles[0],durationBps:cycles[1]},['harvestLimit','durationBps']):{}
  if(cycles&&(repeat.harvestLimit<1||repeat.harvestLimit>8||repeat.durationBps<5000||repeat.durationBps>20000))
    throw Error('Invalid crop regrowth schedule.')
  if (!demand(water)) throw Error('Invalid crop water requirement.')
  return {...repeat,...read(spec,['baseBlocks','seedCost','buyback','units',...climates]),water:Number(water),
    ...read({intervalBps,damageBps,deathBps,tags},['intervalBps','damageBps','deathBps','tags'])}
}
export function feedingTerms([hungryAfter,stopAfter,criticalAfter,dieAfter,mealCapacity]){
  const result=read({hungryAfter,stopAfter,criticalAfter,dieAfter,mealCapacity},
    ['hungryAfter','stopAfter','criticalAfter','dieAfter','mealCapacity'])
  const {hungryAfter:h,stopAfter:s,criticalAfter:c,dieAfter:d,mealCapacity:m}=result
  if(!h||h>=s||s>=c||c>=d||d>31536000||m<1||m>144)throw Error('Invalid animal care schedule.')
  return result
}
export async function readBreed(c,id,at={}) {
  const [spec,thirst,units]=await c.FarmBalance.breedRule(id,at)
  const care=feedingTerms(await c.FarmBalance.animalCare(id,at))
  return {...read(spec,['cost','blocks','food','amount',...climates]),
    ...read({thirst,units},['thirst','units']),...care}
}
export async function readFarmRules(c,at) {
  const revision=await c.FarmBalance.balanceRevision(at)
  const prior=cache.get(c.FarmBalance)
  // Regrowth changes independently of the balance catalog.
  if (prior?.revision===revision&&!c.FarmRoster?.regrowth) return prior
  const crops=[],breeds=[]
  // Only the first load of a revision needs the full catalog. Limit concurrent
  // requests on injected wallets. Do not cache incomplete reads.
  for(let first=0;first<27;first+=5){
    await Promise.all(Array.from({length:Math.min(5,27-first)},async(_,i)=>{
      const id=first+i
      if(id<16)crops[id]=await readCrop(c,id,at)
      else breeds[id-16]=await readBreed(c,id-16,at)
    }))
  }
  const [[bps,minFee,maxFee],[capacity,evaporation],...wear]=await Promise.all([
    c.FarmBalance.disposalRule(at),c.FarmBalance.troughRule(at),
    ...[7002,7003,7006].map(id=>c.FarmBalance.actionWear(id,at)),
  ])
  const disposal=read({bps,minFee,maxFee},['bps','minFee','maxFee'])
  const trough=read({capacity,evaporation},['capacity','evaporation'])
  if(!trough.capacity||wear.some(x=>x<=0n))throw Error('Invalid resource schedule.')
  const feederPrice=Number(await c.FarmBalance.feederPrice(at))
  if(!Number.isSafeInteger(feederPrice)||feederPrice<1||feederPrice>65535)throw Error('Invalid feeder price.')
  const result={revision,crops,breeds,disposal,trough,feederPrice,wear:{7002:wear[0],7003:wear[1],7006:wear[2]}}
  cache.set(c.FarmBalance,result)
  return result
}

export function dueTicks(ticks,bps){
  return Math.ceil(ticks*Number(bps)/10000)
}

export function feeInSeed(price,{bps,minFee,maxFee}){
  return Math.max(minFee,Math.min(maxFee,Math.floor(price*bps/10000)))
}
export async function checkedWear(c,state,id,at={}){
  const points=await c.FarmBalance.actionWear(id,at)
  if(points<=0n||points!==state.rules.wear[id])throw Error('Tool wear changed. Refresh and check the current cost.')
  return points
}

export function checkRules(quoted,live) {
  if(!quoted||!live||Object.keys(quoted).some(k=>quoted[k]!==live[k]))
    throw Error('Farm rules changed. Refresh to review the new terms.')
}

const equipment = new WeakMap()
const recipes = new WeakMap()
const gearIds = [7002,7003,7004,7005,7006]
export const materials = Array.from({length:27},(_,i)=>BigInt(i<16?4000+i:6000+i-16))
export async function readFill(c,id,at={}) {
  const [costBps,uses]=await c.TalentLogic.fill(id,at)
  if(!uses||!costBps)throw Error('Missing well settings.')
  return read({costBps,uses},['costBps','uses'])
}
export async function readGearRules(c,at) {
  const t=c.TalentLogic,revision=await t.itemRevision(at)
  const prior=equipment.get(t)
  if(prior?.revision===revision)return prior
  const amounts=await Promise.all(gearIds.map(id=>t.durability(id,at)))
  const [fertilizer,feed,water,can,bucket]=await Promise.all([
    ...[7000,7001,7002].map(id=>t.effectBps(id,at)),readFill(c,7002,at),readFill(c,7003,at)
  ])
  const limits=Object.fromEntries(gearIds.map((id,i)=>[id,amounts[i]]))
  if(amounts.some(n=>n<=0n))throw Error('Unable to read tool durability.')
  const rules={revision,limits,can,bucket,fertilizerBps:Number(fertilizer),feedBps:Number(feed),wateringBps:Number(water)}
  equipment.set(t,rules)
  return rules
}

// Recipe costs are needed only when inspecting supplies or visiting the
// workshop. Query at most five at a time and keep disabled recipes hidden.
export async function readRecipes(c,at) {
  const t=c.TalentLogic,revision=await t.itemRevision(at)
  const prior=recipes.get(t)
  if(prior?.revision===revision)return prior.list
  const list=[]
  for(let i=0;i<materials.length;i+=5){
    const inputs=materials.slice(i,i+5)
    const costs=await Promise.all(inputs.map(input=>t.materialCost(input,at)))
    inputs.forEach((input,j)=>{
      if(costs[j]>0n)list.push({input,amount:costs[j],output:input<5000n?7001n:7000n})
    })
  }
  recipes.set(t,{revision,list})
  return list
}

export function toolGauge({id,wear,limit}) {
  const scale=id<7004?10000n:1n
  const full=limit*scale
  // If the cap fell below recorded wear, the next use can still consume
  // this tool. Never display a negative amount or call the tool missing.
  return {full,left:wear>=full?scale:full-wear,scale}
}
