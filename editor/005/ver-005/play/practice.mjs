import {DAY_TICKS,DROUGHT_MODE,previewRates,previewHarvest,validProduction,cropDurations,validCropRules} from './production-rules.mjs?v=d04b8ba9a86d74f4'
import {practiceWater,cropCareSnapshot,practiceCareTime} from './practice-water.mjs?v=d04b8ba9a86d74f4'
import {practiceBeer,updateBeer} from './beer.mjs?v=d04b8ba9a86d74f4'
import {newVitals,refreshVitals,wakeUp,effort,discountedWear,eatFromBag} from './vitality.mjs?v=d04b8ba9a86d74f4'
import {drawCost,mealBonus} from './tavern.mjs?v=d04b8ba9a86d74f4'
import {createMarket,updateMarket,quote,trade,revenue,advance as marketDay} from './monetary.mjs?v=d04b8ba9a86d74f4'
import {recovery,validCounts,defaultCounts,starterCrops,starterLeft} from './starter.mjs?v=d04b8ba9a86d74f4'
// A disposable training field, independent of accounts and transactions.
// Use the active preview and deterministic example yields. The Editor
// adds per-farm growth effects. No rounding lottery or produce quotas.
export const rules = Object.freeze({
  plotCost: [0,250,500,1200,1800,2500,3400,4500,6000],
  hoeWear: [0,5,10,15,20,25,30,40,55],
  penCost: [120,800,2000],
  toolLife: [100,100,100,1,100], toolCost: [20,20,120,80,20],
  day: DAY_TICKS, period: 1800, reminder: 450, damage: 900, wither: 1350,
  cropLife:864000, animalLife:6048000, feeBps:200, ticksPerBlock:1,
  hunger: 9000, stop: 18000, critical: 540000, death: 1296000,
  feederPrice: 80, mealCapacity: 48, canSize: 3, bucketSize: 1, wellCapacity: 10800,
  thirst: 16, minimum: 86400, capacity: 1036800, seedCost: 5,
  livestock:Object.freeze({units:1,budget:120,dailyCategoryBudget:120}),
  buybackBps:Object.freeze([5000,3500,2000,500,0]),
  chickenCost: 45, clearFee: 2
})
// Only the Editor may supply a Dashboard snapshot. Never copy live usage.
// Region is the local climate index, independent of the selected token.
export const wheatTicks=s=>[1800,2250,3375][s.climate]??rules.period
export const chickenTicks=s=>s.climate===2?2250:rules.period
export const troughMinimum=s=>3*rules.thirst*chickenTicks(s)
const release='ver-005-dev'
const defaultLand=()=>({tiers:rules.plotCost.slice(1).map((price,i)=>[price,rules.hoeWear[i+1]]),life:rules.toolLife[2],price:rules.toolCost[2]})
export const toolPrice=(s,i)=>i===2?s.cultivation.price:rules.toolCost[i]
export const toolLife=(s,i)=>i===2?s.cultivation.life:rules.toolLife[i]
const defaults=()=>({
  cultivation:defaultLand(),
  production:null,cropCare:[],operatingAt:0,starterCounts:[...defaultCounts],regionalRegrowth:{},regrowth:[1,10000],livestock:rules.livestock,buybackBps:rules.buybackBps,
  chickenCost:rules.chickenCost,officialChickenPrice:rules.chickenCost,clearFee:rules.clearFee,
  lifespans:{...Object.fromEntries(cropNames.map((_,i)=>[3000+i,rules.cropLife])),5000:rules.animalLife},feederPrice:rules.feederPrice,
  care:{hunger:rules.hunger,stop:rules.stop,critical:rules.critical,death:rules.death,mealCapacity:rules.mealCapacity}
})
const amount=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max
function previewTerms(record){
  if(record?.schema!==1||record.release!==release||!amount(record.savedAt,1))return
  const {lifespans,animalCategoryBudget,feederPrice}=record
  const {rates,units,budget}=record.animalTerms?.[0]||{}
  const chickenCost=record.ranchPrices?.[0],officialChickenPrice=record.voucherPrices?.[0]
  const cropCare=cropCareSnapshot(record.cropCare)
  if(!cropCare||record.production!==undefined&&!validProduction(record.production)||
    record.cropRules!==undefined&&!validCropRules(record.cropRules))return
  const care=record.animalCare?.[0]
  // The bridge validates the release. Also require every recorded seed
  // to live longer than its longest supported regional cycle.
  if(record.cropRules?.some((r,i)=>!amount(lifespans?.[3000+i],Math.max(...cropDurations(r))+1,31536000)))return
  if(!amount(lifespans?.[3000],record.cropRules?1:rules.period+1,31536000)||!amount(lifespans?.[5000],rules.period+1,31536000)||
    !Array.isArray(care)||care.length!==5||!amount(care[4],1,144)||
    ![0,1,2,3].every(i=>amount(care[i],rules.period+1,31536000)&&(!i||care[i]>care[i-1]))||
    !Array.isArray(rates)||rates.length!==4||
    ![0,1,2,3].every(i=>amount(rates[i],0,10000)&&(!i||rates[i]<rates[i-1]))||
    !amount(units,0,65535)||!amount(budget,0,0xffffffff)||!amount(animalCategoryBudget)||
    !amount(chickenCost,5,65535)||!amount(officialChickenPrice,1)||!amount(feederPrice,1,65535))return
  const regrowth=record.regrowth?.[0]??[1,10000]
  const land=record.cultivation===undefined?defaultLand():record.cultivation
  if(!amount(land?.life,55,10000)||!amount(land.price,1,Math.floor(Number.MAX_SAFE_INTEGER/100))||
    !Array.isArray(land.tiers)||land.tiers.length!==8||
    !Array.from(land.tiers).every(x=>Array.isArray(x)&&x.length===2&&amount(x[0],1,1000000)&&amount(x[1],1,land.life)))return
  if(!Array.isArray(regrowth)||regrowth.length!==2||!amount(regrowth[0],1,8)||!amount(regrowth[1],5000,20000))return
  const regionalRegrowth={},regionalLife={}
  for(let crop=1;crop<cropNames.length;crop++){
    const term=record.regrowth?.[crop],life=lifespans[3000+crop]
    if(Array.isArray(term)&&term.length===2&&amount(term[0],1,8)&&amount(term[1],5000,20000))regionalRegrowth[crop]=term.slice()
    regionalLife[3000+crop]=amount(life,1,31536000)?life:rules.cropLife
  }
  const [hunger,stop,critical,death,mealCapacity]=care
  return {
    cultivation:{tiers:land.tiers.map(x=>x.slice()),life:land.life,price:land.price},
    starterCounts:validCounts(record.starterCounts)?record.starterCounts.slice():[...defaultCounts],regionalRegrowth,
    production:record.production?structuredClone(record.production):null,cropCare,operatingAt:record.savedAt,regrowth:regrowth.slice(),livestock:{units,budget,dailyCategoryBudget:animalCategoryBudget},
    buybackBps:[...rates,0],chickenCost,officialChickenPrice,clearFee:Math.min(10,Math.max(2,Math.floor(chickenCost/20))),
    lifespans:{...regionalLife,3000:lifespans[3000],5000:lifespans[5000]},feederPrice,
    care:{hunger,stop,critical,death,mealCapacity}
  }
}
export function watchPracticeRules(s,bridge,changed){
  let active=true,detach
  const initialCrops=s.crops
  const refresh=()=>{
    if(!active)return
    let next
    try{
      const record=bridge.read('operating',release)
      next=previewTerms(record)
      if(next&&record.cropRules)next.crops=practiceCrops(record.cropRules,record.cropRules.map(r=>r.water))
    }catch{}
    next??=defaults()
    next.crops??=initialCrops
    if(Object.keys(next).every(key=>JSON.stringify(next[key])===JSON.stringify(s[key])))return
    // A change of cap preserves wear on every owned or deposited hoe.
    const delta=next.cultivation.life-s.cultivation.life
    if(delta){
      if(s.tools[2])setPracticeTools(s,2,practiceTools(s,2,true).map(n=>n+delta))
      if(s.storedTools?.[7004])s.storedTools[7004]=s.storedTools[7004].map(n=>n+delta)
    }
    const r=next.production
    if(JSON.stringify(r)!==JSON.stringify(s.production)){
      s.productionDawn=s.tick+DAY_TICKS-(r?.block==null?s.tick%DAY_TICKS:r.elapsed)
    }
    Object.assign(s,next)
    s.operatingRevision++
    changed()
  }
  if(bridge?.read){
    Promise.resolve(bridge.ready).then(()=>{
      if(!active)return
      const syncMarket=at=>{
        try{
          const plan=bridge.read('economy')
          // The contract closes an outstanding UTC day before accepting a new menu.
          if(plan&&s.market.day<Math.floor(Date.now()/86400000))marketDay(s.market)
          updateMarket(s.market,plan)
          refreshVitals(s.vitals,plan?.vitality,amount(at)?Math.floor(Math.min(at,Date.now())/1000):undefined)
          updateBeer(s.beer,plan?.beer)
        }catch{return}
        changed()
      }
      detach=bridge.on?.(event=>{
        if(event.topic==='operating'&&event.key===release)refresh()
        if(event.topic==='economy')syncMarket(event.at)
      })
      syncMarket()
      refresh()
    },()=>{})
  }
  return ()=>{active=false;detach?.()}
}

const names=['Watering can','Bucket','Hoe','Hammer','Sickle']
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
const field=locked=>({locked,used:false,crop:0,percent:0,mature:false,dead:false,
  watered:false,boosted:false,damaged:false,plantedAt:0,expiresAt:0,lastWater:0,ready:0,units:0,
  careBps:null,droughtRetained:null,harvestsLeft:0,regrowTicks:0,duration:0,progress:0,checkedAt:0})
const spot=()=>({occupied:false,dead:false,hungry:false,resolved:false,ready:0,lastFed:0,units:0,stage:0})
// Collection changes the next deadline, but only a meal changes lastFed.
export const feedInterval=a=>a.ready?(a.care||rules).hunger:(a.care||rules).critical
export const canEat=a=>a.occupied&&!a.dead&&a.stage<(a.ready?1:3)
// Use the same timeline to forecast meals and to settle elapsed time. Each pass
// spends at least one of the pen's stored meals, independent of time away.
export function feedSchedule(pen,from,until=Number.MAX_SAFE_INTEGER){
  const {animals}=pen
  let {meals,cursor}=pen
  const lastFed=animals.map(a=>a.lastFed),next=animals.map(()=>0)
  const due=animals.map(a=>{
    const at=a.lastFed+feedInterval(a)
    return canEat(a)&&at>from&&at<a.expiresAt?at:Infinity
  })
  while(meals){
    const tick=Math.min(...due)
    if(tick>until||!Number.isFinite(tick))break
    const tied=[]
    for(let n=0;n<animals.length;n++){
      const j=(cursor+n)%animals.length
      if(due[j]===tick)tied.push(j)
    }
    // Only a shortage rotates priority. No meal is owed for a missed deadline.
    const served=Math.min(meals,tied.length)
    if(served<tied.length)cursor=(tied[served-1]+1)%animals.length
    for(let n=0;n<served;n++){
      const j=tied[n]
      if(!next[j])next[j]=tick
      lastFed[j]=tick
      due[j]+=feedInterval(animals[j])
      if(due[j]>=animals[j].expiresAt)due[j]=Infinity
    }
    meals-=served
  }
  return {meals,cursor,lastFed,next}
}
const cropNames=['Wheat','Carrot','Potato','Tomato','Corn','Pumpkin','Strawberry','Sugarcane',
  'Banana','Pineapple','Coconut','Coffee','Blueberry','Cranberry','Frost Flower','Clover']
const cropKey=name=>name.toLowerCase().replace(' ','')
// Standalone tutorials have no release catalogue. Only their three original
// regional starters are offered there. The game passes the full release plan.
export const localCrops={
  0:{cost:rules.seedCost,units:4,water:1,durations:[1800,2250,3375]},
  2:{cost:12,units:5,water:2,durations:[4500,6750,3600]},
  7:{cost:7,units:5,water:1,durations:[3375,2700,0]}
}
function practiceCrops(crops,water){
  return cropNames.flatMap((name,crop)=>{
    const rule=crops?.[crop],key=cropKey(name)
    if(!crops)return localCrops[crop]?[{crop,key,name,...localCrops[crop]}]:[]
    const climates=[rule?.plains,rule?.coast,rule?.highlands]
    if(!amount(rule?.seedCost,5,65535)||!amount(rule.baseBlocks,1,0xffffffff)||
      !amount(rule.units,1,255)||!amount(water?.[crop],1,3)||!amount(rule.buyback,1,65535)||
      !climates.every(n=>amount(n,0,255)))return []
    return [{crop,name,key,cost:rule.seedCost,units:rule.units,water:water[crop],
      sale:rule.buyback*2,durations:cropDurations(rule)}]
  })
}
export function planting(s,crop=starterCrops[s.climate??0]){
  const climate=s.climate??0,key=s.activeFarm??0
  const spec=s.crops.find(c=>c.crop===crop)
  check(spec,'Choose an available crop.')
  const free=starterLeft(s.starters[s.character],s.starterCounts,climate,key,crop)
  const duration=spec.durations[climate],life=s.lifespans[3000+crop]
  const reason=!duration?'Other climate':life<=duration?'Check the maximum lifespan for this design.':''
  return {...spec,careBps:s.cropCare[crop]?.slice()??null,farm:key,free,rescue:!!free&&recovery(s.starters[s.character]),duration,life,owned:s.seeds[crop],reason,
    regrowth:crop===0?s.regrowth:s.regionalRegrowth[crop]??[1,10000]}
}
export function practiceSeedItems(s,rows=[]){
  return s.crops.map(({crop,name})=>{
    const id=3000+crop,row=rows.find(r=>r.collection==='Farm'&&Number(r.id)===id)
    const {reason,cost,owned}=planting(s,crop)
    return {id,name:row?.name||name+' Seeds',image:row?.image,cost,owned,enabled:!reason,reason}
  })
}
export function createPractice(withPlaza=false,{character=0,starterCounts,usedCharacters=[],plan,crops,cropWater}={}){
  const market=createMarket(plan)
  const s={
    beer:practiceBeer(plan?.beer),vitals:newVitals(plan?.vitality),milk:0,
    crops:practiceCrops(crops,cropWater),seeds:cropNames.map(()=>0),
    ...Object.fromEntries(cropNames.map(name=>[cropKey(name),0])),
    tick:0,_balance:0,get seed(){return this._balance/100},set seed(value){this._balance=Math.round(value*100)},claimed:false,tools:[0,0,0,0,0],market,repairEscrow:0,
    water:rules.wellCapacity,get well(){return 100*this.water/rules.wellCapacity},
    can:0,bucket:0,eggs:0,chickens:0,loose:[],serial:0,neighbor:null,
    unlisted:withPlaza?{4000:16,6000:9}:{},
    ...defaults(),operatingRevision:0,animalSales:null,drawReceipts:{seed:0,usdc:0},renameReceipts:0,
    usedCharacters:new Set(usedCharacters),characterNames:{},starters:{},character:null,
    ...practiceFields()
  }
  if(validCounts(starterCounts))s.starterCounts=starterCounts.slice()
  if(character!=null)equipCharacter(s,character)
  return s
}
export function equipCharacter(s,id){
  check(id===null||amount(id),'Choose a character.')
  if((id!=null&&s.vitals.fresh)||(s.character!==id&&s.vitals.sleeping))wakeUp(s.vitals)
  s.character=id
  if(id==null||s.usedCharacters.has(id))return false
  s.usedCharacters.add(id)
  s.starters[id]={eligible:true,assigned:false}
  return true
}
export const seedWei=value=>BigInt(Math.round(value*100))*10n**16n
export function receipt(s,n){
  if(n)revenue(s.market,n)
}
export function treasuryBalance(s){
  const m=s.market
  return m.npc+m.livestock+m.events+m.ops+m.strategy+m.market+(m.unallocated??0)
}
export function practiceFields(){
  return {
    rain:false,plots:Array.from({length:9},(_,i)=>field(i!==0)),
    pens:Array.from({length:3},()=>({locked:true,feeder:false,species:'chicken',level:0,capacity:rules.capacity,
      count:0,meals:0,cursor:0,animals:Array.from({length:3},spot)}))
  }
}
// A fresh, self-contained lesson. Its items never enter the practice farm.
export function createShopExample(){
  return Object.assign(createPractice(),{wheat:2,eggs:2})
}
// Three chickens start together so every five hours uses three shared meals.
export function createFeederExample(lifespan=rules.animalLife){
  const s=createPractice()
  // Isolated feeder tutorial, pre-funded for its four purchases only.
  s.seed=rules.penCost[0]+3*s.chickenCost+s.feederPrice
  s.lifespans[5000]=lifespan
  act(s,'claim')
  act(s,'unlockPen')
  act(s,'fillBucket')
  act(s,'trough')
  s.wheat=15
  for(let j=0;j<3;j++){
    act(s,'buyChicken')
    act(s,'move')
    act(s,'feed',0,j)
  }
  return s
}
// Growth is integrated in basis-point ticks. Re-equipping changes only
// future work, including the partial day spanning an equipment change.
const bps=10000
const nights=t=>Math.floor(t/rules.day)*(rules.day/2)+Math.max(0,t%rules.day-rules.day/2)
const work=(from,to,{speed=bps,night=0}={})=>(to-from)*speed+(nights(to)-nights(from))*night
function finish(p,effects){
  const left=p.duration*bps-p.progress
  let lo=p.checkedAt,hi=lo+Math.ceil(left/(effects?.speed??bps))
  if(!effects?.night)return hi
  while(lo<hi){
    const mid=lo+Math.floor((hi-lo)/2)
    if(work(p.checkedAt,mid,effects)>=left)hi=mid
    else lo=mid+1
  }
  return hi
}
export function careTime(p){
  return practiceCareTime(p.duration||rules.period,p.careBps)
}
function grow(s,p){
  if(!p.used||p.dead)return
  if(!p.mature){
    p.ready=finish(p,s.effects)
    const until=Math.min(p.ready,s.tick,p.expiresAt)
    if(s.rain)p.lastWater=until
    const dry=until-p.lastWater
    const {reminder,damage,wither}=careTime(p)
    p.watered=s.rain||dry<reminder
    if(dry>=damage)p.damaged=true
    const end=Math.min(until,p.lastWater+wither)
    p.progress=Math.min(p.duration*bps,p.progress+work(p.checkedAt,end,s.effects))
    p.checkedAt=end
    p.percent=Math.floor(100*p.progress/(p.duration*bps))
    if(dry>=wither){p.dead=true;p.units=0;return}
    if(until===p.ready){
      p.mature=true
      if(p.damaged)p.droughtRetained=previewRates(s,p.ready)[DROUGHT_MODE][0]
      p.units=previewHarvest(s,p)
    }
  }
  if(s.tick>=p.expiresAt){p.dead=true;p.mature=false;p.units=0}
}
function sow(s,p,expiresAt,harvestsLeft,regrowTicks,duration,crop=p.crop,careBps=s.cropCare[crop]??null,terms=s.crops.find(c=>c.crop===crop)){
  Object.assign(p,field(false),{crop,used:true,plantedAt:s.tick,expiresAt,lastWater:s.tick,
    checkedAt:s.tick,duration,harvestsLeft,regrowTicks,baseUnits:terms.units,waterCost:terms.water,careBps:careBps?.slice()??null})
  grow(s,p)
}
function age(a,tick){
  if(a.sale&&Math.floor(tick/rules.ticksPerBlock)>=a.sale.expiry)delete a.sale
  if(a.dead)return
  const idle=tick-a.lastFed,{death,critical,stop,hunger}=a.care
  a.stage=tick>=a.expiresAt||idle>=death?4:idle>=critical?3:idle>=stop?2:idle>=hunger?1:0
  a.careGrade=Math.max(a.careGrade,a.stage)
  a.hungry=a.stage>0
  a.dead=a.stage===4
  a.resolved=!a.dead&&a.ready>0&&tick>=a.ready
  a.units=a.resolved&&!a.hungry?1:0
}
function tend(s,pen,from){
  if(pen.locked)return
  const plan=feedSchedule(pen,from,s.tick)
  pen.meals=plan.meals
  pen.cursor=plan.cursor
  let drink=0,last=from
  for(const [j,a] of pen.animals.entries()){
    if(!a.occupied)continue
    if(!a.dead){
      // An on-time production meal prevents hunger. Before the idle meal
      // the chicken has already crossed the stop threshold, even on a skip.
      if(plan.lastFed[j]!==a.lastFed&&!a.ready)a.careGrade=Math.max(a.careGrade,2)
      a.lastFed=plan.lastFed[j]
      const end=Math.min(s.tick,a.expiresAt,a.lastFed+a.care.death)
      drink+=(end-from)*rules.thirst
      last=Math.max(last,end)
    }
    age(a,s.tick)
  }
  pen.level=s.rain?pen.capacity:Math.max(0,pen.level-drink-8*(s.tick-last))
}
// Only the land, its local weather and its livestock are per farm. A skip,
// real time, or a weather change must never refill the player's well twice.
export const practiceLands=s=>s.lands?.values()??s.estates?.values()??[s]
export function advance(s,ticks){
  check(Number.isSafeInteger(ticks)&&ticks>=0&&Number.isSafeInteger(s.tick+ticks),'Invalid time step.')
  const from=s.tick
  s.tick+=ticks
  s.market.season=Math.floor(s.tick/81000)%4
  s.water=Math.min(rules.wellCapacity,s.water+ticks)
  for(const land of practiceLands(s)){
    const local={tick:s.tick,rain:land.rain,effects:land.effects,production:s.production,productionDawn:s.productionDawn}
    for(const p of land.plots)grow(local,p)
    for(const pen of land.pens)tend(local,pen,from)
  }
  for(const a of s.loose)age(a,s.tick)
  if(s.neighbor)for(const a of s.neighbor.loose)age(a,s.tick)
  return s
}
function pay(s,n){
  check(s.seed>=n,'You need '+(n-s.seed)+' more SEED.')
  s.seed-=n
  receipt(s,n)
}
// Editor route previews can switch terrain or reset a saved repair.
// Apply only the difference so refreshes never charge the player twice.
export function syncPracticeRepair(s,paid,assessed){
  const change=paid-assessed
  s.seed-=change
  // Reversible Editor charges stay in escrow until the session ends.
  s.repairEscrow+=change
  return paid
}
function tool(s,i,n=1){
  check(i<2?s.tools[i]>0:s.tools[i]>=n,'Visit the Workshop in the Market for '+names[i].toLowerCase()+' durability.')
}
// Keep the original total for farming actions. A tool received from the
// treasury can already be worn, including behind a second worn copy.
// A cap cut can leave a worn hoe below zero. Keep that difference for later
// cap changes, but it always has exactly one final usable point on chain.
const usable=(i,n)=>i===2?Math.max(1,n):n
export function practiceTools(s,i,raw=false){
  const queue=s.toolUnits?.[i]
  if(queue)return raw?queue.slice():queue.map(n=>usable(i,n))
  const life=toolLife(s,i),total=s.tools[i]
  return Array.from({length:Math.ceil(total/life)},(_,j)=>j?life:total%life||life)
}
export function setPracticeTools(s,i,queue){
  ;(s.toolUnits??=[])[i]=queue
  s.tools[i]=queue.reduce((sum,life)=>sum+Math.round(usable(i,life)*10000),0)/10000
}
function spendTool(s,i,points){
  const queue=practiceTools(s,i,true)
  if(i<2){
    // Wear is in ten-thousandths. Excess wear on the last use breaks
    // this copy only, even if a spare is already in the bag.
    const left=Math.round(queue[0]*10000)-discountedWear(s.vitals,points*(10000-mealBonus(s.meal,0)))
    if(left<=0)queue.shift()
    else queue[0]=left/10000
    setPracticeTools(s,i,queue)
    return left<=0
  }
  points=discountedWear(s.vitals,points)
  while(queue.length&&points>=usable(i,queue[0]))points-=usable(i,queue.shift())
  if(points)queue[0]-=points
  setPracticeTools(s,i,queue)
}
function wearMessage(s){
  const saved=mealBonus(s.meal,0)
  return saved?' Tavern · '+saved/100+'% less wear.':''
}
function fill(s,i){
  tool(s,i)
  const key=i?'bucket':'can',size=i?rules.bucketSize:rules.canSize
  const raw=(size-s[key])*(i?162:36),cost=drawCost(raw,s.meal)
  check(cost>0,names[i]+' is full.')
  check(s.water>=cost,'Wait for the well to refill.')
  s.water-=cost
  s[key]=size
  return names[i]+' filled.'+(cost<raw?' Tavern · saved '+(raw-cost)+' well water.':'')
}
function expand(s,i,isPen){
  const place=isPen?'pen':'plot',slots=isPen?s.pens:s.plots
  const slot=slots[i],id=isPen?3:2
  check(slot?.locked,'Choose a locked '+place+'.')
  check(i===0||!slots[i-1].locked,'Open '+place+' '+(slots.findIndex(x=>x.locked)+1)+' first.')
  const [cost,n]=isPen?[rules.penCost[i],1]:s.cultivation.tiers[i-1]
  tool(s,id,discountedWear(s.vitals,n))
  pay(s,cost)
  spendTool(s,id,n)
  slot.locked=false
  if(isPen&&s.rain)slot.level=slot.capacity
  return isPen?'Pen '+(i+1)+' opened. The hammer broke.':'Plot '+(i+1)+' opened.'
}
export const produceIds={...Object.fromEntries(cropNames.map((name,i)=>[cropKey(name),4000+i])),eggs:6000,milk:6001}
export function produceQuote(s,key,side){
  const id=produceIds[key]
  return quote(s.market,id,side,side==='sell'?s[key]:1)
}
export function tradeProduce(s,key,side,expected){
  check(s.canPlay!==false,'Equip a character, a farm and its house to play.')
  const id=produceIds[key],units=side==='sell'?s[key]:1
  check(units>0,'No produce to sell.')
  const q=produceQuote(s,key,side)
  check(!expected||expected.deadline>=Math.floor(Date.now()/1000)&&
    (side==='buy'?q.total<=expected.limit:q.total>=expected.limit),'Prices changed. Review your order.')
  check(side!=='buy'||s.seed>=q.total,'Not enough SEED.')
  trade(s.market,id,side,units,expected)
  const sell=side==='sell'
  s[key]+=sell?-units:units
  s.seed+=sell?q.total:-q.total
  return (sell?'Received ':'Paid ')+q.total+' SEED · '+q.tax+' SEED tax included.'
}
export function settleDay(s){
  marketDay(s.market,0)
}
function recordProduction(s,plot){
  // Farm token zero is valid. Zero in advance() means no production.
  marketDay(s.market,String(s.activeFarm??0),undefined,plot)
}
export function act(s,action,i=0,j=action==='plant'?starterCrops[s.climate??0]:action==='deposit'?1:0){
  check(Number.isInteger(i)&&Number.isInteger(j),'Select a valid spot.')
  if(s.canPlay===false&&!['cancelAnimal','disposeAnimal','invite'].includes(action))
    throw Error('Equip a character, a farm and its house to play.')
  if(action==='eat'){
    eatFromBag(s,i,j)
    return 'Food consumed.'
  }
  // Apply effort only after the underlying action commits. A rejected
  // expansion or failed harvest must leave sleep and both bars intact.
  const next=effort(s.vitals,action)
  const outcome=practiceAction(s,action,i,j)
  if(next)Object.assign(s.vitals,next)
  return outcome
}
function practiceAction(s,action,i,j){
  switch(action){
    case 'buySeed':{
      check(j===1,'Buy one seed at a time.')
      check(s.character!=null,'Equip a character to buy seeds.')
      const {name,crop,cost,reason}=planting(s,i-3000)
      check(!reason,reason)
      pay(s,cost)
      s.seeds[crop]++
      return name+' Seeds added to your bag · '+cost+' SEED paid.'
    }
    case 'rain':
    case 'marketRain':
      s[action]=!s[action]
      advance(s,0)
      if(action==='marketRain')return s.marketRain?'Rain in the Market and on the plains.':'Clear skies in the Market and on the plains.'
      return s.rain?'Rain waters crops and fills troughs.':'Clear skies. Check water levels.'
    case 'claim':
      check(!s.claimed,'Starter tools already claimed.')
      s.claimed=true
      s.tools=[...rules.toolLife]
      s.tools[2]=toolLife(s,2)
      return 'Five tools added to your bag.'
    case 'buyTool':
      check(s.claimed,'Claim your free starter tools first.')
      check(i>=0&&i<names.length,'Choose a tool.')
      // A second hoe can contribute to one unlock when the first runs low.
      check(!s.tools[i]||i===2,'Your tool still has durability.')
      check(toolPrice(s,i)>0,'This tool has no Workshop offer.')
      pay(s,toolPrice(s,i))
      setPracticeTools(s,i,[...practiceTools(s,i,true),toolLife(s,i)])
      return names[i]+' added to your bag.'
    case 'fillCan':return fill(s,0)
    case 'fillBucket':return fill(s,1)
    case 'unlockPlot':return expand(s,i,false)
    case 'unlockPen':return expand(s,i,true)
    case 'sell':{
      const keys=Object.keys(produceIds).filter(key=>s[key])
      check(keys.length,'No produce to sell.')
      const quotes=keys.map(key=>produceQuote(s,key,'sell'))
      return keys.map((key,i)=>tradeProduce(s,key,'sell',quotes[i])).join(' ')
    }
    case 'sellWheat':case 'sellEggs':return tradeProduce(s,action==='sellWheat'?'wheat':'eggs','sell')
    case 'buyWheat':case 'buyEgg':return tradeProduce(s,action==='buyWheat'?'wheat':'eggs','buy')
    case 'invite':return invite(s)
    case 'cancelAnimal':{
      const {a}=locate(s,i)
      check(a.sale,'The listing has already ended.')
      delete a.sale
      return 'Listing cancelled.'
    }
    case 'disposeAnimal':{
      const {a,index,pen}=locate(s,i)
      check(!pen&&a.dead&&!a.sale,'Choose an unlisted dead chicken in your bag.')
      pay(s,s.clearFee)
      s.loose.splice(index,1)
      return 'Disposed of chicken #'+i+'.'
    }
    case 'buyChicken':
      pay(s,s.chickenCost)
      s.chickens++
      return 'One chicken adoption voucher added. Redeem it at the ranch.'
  }
  if(['plant','water','harvest'].includes(action)){
    const p=s.plots[i]
    check(p&&!p.locked,'Unlock this plot first.')
    if(action==='plant'){
      check(!p.used,'This plot is occupied.')
      const spec=planting(s,j)
      const {duration,crop,farm,free,regrowth:[limit,durationBps]}=spec
      check(s.character!=null,'Equip a character to plant.')
      check(!spec.reason,spec.reason)
      const expiresAt=expiry(s,3000+crop,duration)
      if(free){
        const r=s.starters[s.character]
        if(!r.assigned)Object.assign(r,{assigned:true,farm,crop,expiresAt:Math.floor(Date.now()/1000)+7*86400,pending:0})
        r.used=spec.rescue
        r.remaining=free-1
        r.pending++
      }else if(spec.owned)s.seeds[crop]--
      else pay(s,spec.cost)
      sow(s,p,expiresAt,limit,Math.ceil(duration*durationBps/bps),duration,crop)
      p.starter=free?s.character:null
      return spec.name+' planted.'+(free?' '+(free-1)+' free plantings left.':'')
    }
    check(p.used,'Plant a crop first.')
    const spec=s.crops.find(c=>c.crop===p.crop)
    if(action==='harvest'){
      check(p.dead||p.mature,'The crop is still growing.')
      tool(s,4)
      spendTool(s,4,1)
      if(p.units)recordProduction(s,i)
      if(p.starter!=null){
        const r=s.starters[p.starter]
        r.pending--
        if(p.units)r.harvested=true
        p.starter=null
      }
      if(p.units&&s.starters[s.character])s.starters[s.character].harvested=true
      s[spec.key]+=p.units
      const result=p.dead?'Withered '+spec.key+' cleared.':'Harvested '+p.units+' '+spec.key+'.'
      if(!p.dead&&p.harvestsLeft>1){
        sow(s,p,p.expiresAt,p.harvestsLeft-1,p.regrowTicks,p.regrowTicks,p.crop,p.careBps,{units:p.baseUnits,water:p.waterCost})
        return result+' Regrowing · '+p.harvestsLeft+' harvests left.'
      }
      Object.assign(p,field(false))
      return result
    }
    check(!p.dead&&!p.mature,'Use a sickle on this plot.')
    const care=practiceWater(s,p,careTime(p))
    check(care.allowed,care.state==='rain'?'Rain is watering this plot.':
      care.state==='safe'?'No more water needed before maturity.':'The soil is still moist.')
    tool(s,0)
    check(s.can>=p.waterCost,'Fill the watering can at the farm well.')
    s.can-=p.waterCost
    if(spendTool(s,0,1))s.can=0
    const first=!p.boosted
    const credit=Math.min(10000,(s.effects?.firstWater??1000)+mealBonus(s.meal,2))
    if(first)p.progress=Math.min(p.duration*bps,p.progress+p.duration*credit)
    p.boosted=true
    p.lastWater=s.tick
    grow(s,p)
    return (first?'First watering · +'+credit/100+'% growth.':'Watered '+spec.key+'.')+wearMessage(s)
  }
  const pen=s.pens[i]
  check(pen&&!pen.locked,'Unlock this pen first.')
  if(action==='unlockFeeder'){
    check(!pen.feeder,'Feeder already unlocked.')
    pay(s,s.feederPrice)
    pen.feeder=true
    return 'Automatic feeder unlocked for all three spots in pen '+(i+1)+'.'
  }
  if(action==='trough'){
    check(!s.rain&&pen.level<pen.capacity,'The trough is full.')
    tool(s,1)
    check(s.bucket>0,'Fill the bucket at the farm well.')
    s.bucket--
    spendTool(s,1,1)
    pen.level=pen.capacity
    return 'Trough filled.'+wearMessage(s)
  }
  if(action==='move'||action==='restable'){
    const vacant=pen.animals.findIndex(a=>!a.occupied)
    check(vacant>=0,'All three spots are taken.')
    // The first occupant locks the care rules until the whole pen is empty.
    const care=pen.care||s.care
    let animal
    if(action==='move'){
      check(s.chickens>0,'Buy a chicken adoption voucher first.')
      animal=hatch(s)
      s.chickens--
    }else{
      const index=s.loose.findIndex(a=>a.serial===j)
      animal=s.loose[index]
      check(animal&&!animal.dead&&!animal.sale,'Choose a living, unlisted chicken.')
      check(s.tick-animal.lastFed<care.death,'This pen’s feeding schedule would not keep the chicken alive.')
      s.loose.splice(index,1)
    }
    animal.care=pen.care=care
    age(animal,s.tick)
    pen.animals[vacant]=animal
    pen.count++
    return 'Chicken #'+animal.serial+' moved into pen '+(i+1)+'.'
  }
  if(action==='deposit'){
    const meals=j
    check(pen.feeder,'Unlock the feeder first.')
    check(pen.animals.some(canEat),'Choose a pen with a chicken that can eat automatically.')
    check(meals>0&&meals+pen.meals<=pen.care.mealCapacity,'Check the number of meals.')
    check(s.wheat>=meals,'You need more wheat.')
    s.wheat-=meals
    pen.meals+=meals
    return 'Added '+meals+' wheat to pen '+(i+1)+'.'
  }
  if(action==='withdraw'){
    check(pen.meals>0,'No stored wheat to withdraw.')
    s.wheat+=pen.meals
    pen.meals=0
    return 'Unused wheat returned to your bag.'
  }
  const a=pen.animals[j]
  check(a?.occupied,'Choose an occupied spot.')
  if(action==='remove'||action==='clear'){
    check(!a.sale,'Cancel the listing first.')
    if(action==='remove'){
      const {eggs,refund}=leaveSpot(s,pen,j,s)
      return 'Chicken moved to your bag.'+(eggs?' Collected one egg.':'')+
        (refund?' Returned '+refund+' unused wheat to your bag.':'')
    }else{
      check(a.dead,'Only dead chickens require disposal.')
      pay(s,s.clearFee)
    }
    const refund=vacate(s,pen,j)
    const result='Spot cleared.'
    return result+(refund?' Returned '+refund+' unused wheat to your bag.':'')
  }
  check(!a.dead,'Clear this spot first.')
  if(action==='feed'){
    check(!a.ready,'Collect the egg before feeding again.')
    check(pen.level>=troughMinimum(s),'Add water to the trough first.')
    check(s.wheat>0,'Harvest wheat to feed a chicken.')
    s.wheat--
    Object.assign(a,{lastFed:s.tick,stage:0,hungry:false,ready:s.tick+chickenTicks(s)})
    return 'Fed one wheat.'
  }
  if(action==='collect'){
    check(a.resolved,'No egg ready yet.')
    if(a.stage===0&&a.units>0)a.careGrade=Math.max(0,a.careGrade-1)
    if(a.units)recordProduction(s,null)
    s.eggs+=a.units
    const result=a.units?'Collected one egg.':'Cycle cleared. Feed again to start a new one.'
    Object.assign(a,{ready:0,units:0,resolved:false})
    return result
  }
  throw Error('Unknown practice action.')
}

// Lock the design's current limit at first use. Returning to a pen, changing
// owner, watering and feeding cannot renew a crop's or animal's lifespan.
function expiry(s,id,duration=chickenTicks(s)){
  const ticks=s.lifespans[id]
  check(Number.isSafeInteger(ticks)&&ticks>duration&&ticks<=31536000&&
    Number.isSafeInteger(s.tick+ticks),'Check the maximum lifespan for this design.')
  return s.tick+ticks
}
function hatch(s){
  const expiresAt=expiry(s,5000)
  return {...spot(),occupied:true,serial:++s.serial,born:s.tick,expiresAt,lastFed:s.tick,nonce:0,adoptionCost:s.chickenCost,careGrade:0,care:s.care}
}
function vacate(s,pen,index){
  pen.animals[index]=spot()
  if(--pen.count)return 0
  const refund=pen.meals
  s.wheat+=refund
  delete pen.care
  pen.meals=pen.cursor=0
  return refund
}

// Complete cycles settle for the original keeper, unfinished cycles end.
// Automatic exits preserve a pending listing and never dispose of an animal.
function leaveSpot(owner,pen,index,buyer){
  const a=pen.animals[index]
  const eggs=a.resolved?a.units:0
  owner.eggs+=eggs
  if(eggs&&a.stage===0)a.careGrade=Math.max(0,a.careGrade-1)
  Object.assign(a,{ready:0,units:0,resolved:false})
  const refund=vacate(owner,pen,index)
  buyer.loose.push(a)
  return {eggs,refund}
}
export function vacateFarm(s,land){
  for(const pen of land.pens)for(const [index,a] of pen.animals.entries())
    if(a.occupied)leaveSpot(s,pen,index,s)
}

function findChicken(actor,serial){
  for(const land of practiceLands(actor))for(const pen of land.pens||[]){
    const index=pen.animals.findIndex(a=>a.serial===serial)
    if(index>=0)return {actor,pen,index,a:pen.animals[index]}
  }
  const index=actor.loose.findIndex(a=>a.serial===serial)
  if(index>=0)return {actor,index,a:actor.loose[index]}
}
function locate(s,serial,neighbor=false){
  const actor=neighbor?s.neighbor:s
  check(actor&&Number.isSafeInteger(serial)&&serial>0,'Choose a chicken.')
  const item=findChicken(actor,serial)
  check(item,'This chicken has moved. Review the market again.')
  return item
}
const block=s=>Math.floor(s.tick/rules.ticksPerBlock)
export function animalFee(price,rate=rules.feeBps){
  check(Number.isSafeInteger(price)&&price>0&&price<=240000,'Enter a whole SEED price up to 240,000.')
  const fee=Math.ceil(price*rate/100)/100
  check(price>fee,'The asking price must cover the fee and leave at least 0.01 SEED.')
  return fee
}
function offer(s,a,price,duration){
  a.sale={price,fee:animalFee(price,s.market.p2pBps),expiry:block(s)+duration,nonce:++a.nonce}
}
export function listChicken(s,serial,price,duration,outside=false){
  animalFee(price,s.market.p2pBps)
  check([1800,43200,302400].includes(duration),'Choose a listing duration.')
  const {a,pen,index}=locate(s,serial)
  check(!a.sale,'Already listed.')
  if(outside){
    check(pen,'Choose a chicken in a pen.')
    leaveSpot(s,pen,index,s)
  }
  offer(s,a,price,duration)
  return 'Chicken #'+serial+' listed for '+price+' SEED.'
}

// A neighboring keeper sells an existing chicken. Their funds come from
// selling produce into the same market, never from equipping a character.
function invite(s){
  check(!s.neighbor,'Your practice neighbor is already here.')
  const a=hatch(s)
  const sale=trade(s.market,4000,'sell',64)
  s.neighbor={seed:sale.total,loose:[a],beer:{units:0}}
  offer(s,a,s.chickenCost,302400)
  return 'Your practice neighbor listed a chicken. Both traders use the same clock.'
}

export function chickenQuote(s,serial,neighbor=false){
  const {a}=locate(s,serial,neighbor)
  check(a.sale&&a.sale.expiry>block(s),'This listing is no longer active.')
  const {price,nonce}=a.sale
  const fee=a.sale.fee
  const left=a.dead?0:a.expiresAt-s.tick
  const minimum=left-Math.min(Math.floor(left/20),rules.ticksPerBlock*15)
  return {serial,neighbor,nonce,price,fee,total:price,stage:a.stage,expiresAt:a.expiresAt,lastFed:a.lastFed,minimum}
}
export function tradeChicken(s,quote,acceptDead=false){
  const {serial,neighbor}=quote
  check(s.neighbor&&typeof neighbor==='boolean','Invite a practice neighbor first.')
  const live=chickenQuote(s,serial,neighbor)
  check(Object.keys(live).every(k=>k==='minimum'||quote[k]===live[k])&&
    (live.stage===4?quote.minimum===0:quote.minimum>0&&live.expiresAt-s.tick>=quote.minimum),
    'The animal or offer changed. Review it again.')
  const {actor,a,pen,index}=locate(s,serial,neighbor)
  const buyer=neighbor?s:s.neighbor
  check(!a.dead||acceptDead===true,'Confirm purchase of this deceased chicken.')
  check(buyer.seed>=live.total,'The buyer needs '+live.total+' SEED.')
  if(pen)leaveSpot(s,pen,index,buyer)
  else buyer.loose.push(...actor.loose.splice(index,1))
  buyer.seed-=live.total
  actor.seed=Math.round((actor.seed+live.price-live.fee)*100)/100
  receipt(s,live.fee)
  delete a.sale
  a.nonce++
  return (neighbor?'Bought':'Sold')+' chicken #'+serial+'. '+live.fee+' SEED fee.'+
    (a.dead?' Deceased animal transferred.':neighbor?' Move it into an open pen to resume care.':'')
}

// Training has one breed. Keep the breed and shared allowances separate.
// Real UTC midnight resets both. Skipping game time cannot renew a quota.
const utcDay=()=>Math.floor(Date.now()/86400000)
export function animalBudget(s,day=utcDay()){
  const used=s.animalSales?.day===day?s.animalSales:null
  return {day,units:Math.max(0,Math.min(3,s.livestock.units)-(used?.units||0)),
    budget:Math.max(0,s.livestock.budget-(used?.spent||0)),
    dailyCategoryBudget:Math.max(0,Math.min(120,s.livestock.dailyCategoryBudget)-(used?.categorySpent||0))}
}
export function animalQuote(s,serial,day=utcDay()){
  const item=Number.isSafeInteger(serial)&&serial>0&&findChicken(s,serial)
  if(!item||item.a.dead)return {serial,day,reason:1,grade:4,payout:0}
  const {a,pen}=item
  const grade=Math.max(a.stage,a.careGrade),bps=s.buybackBps[grade]
  if(a.sale||a.ready)return {serial,day,grade,bps,reason:a.sale?2:3,payout:0}
  const base=Math.min(a.adoptionCost,s.chickenCost,s.officialChickenPrice)
  const left=a.expiresAt-s.tick,lifetime=a.expiresAt-a.born
  const payout=Number(BigInt(base)*BigInt(bps)*BigInt(left)/(10000n*BigInt(lifetime)))
  const {units,budget,dailyCategoryBudget}=animalBudget(s,day)
  const reason=payout<1?4:
    units<1||payout>budget||payout>dailyCategoryBudget?5:s.market.livestock<payout?6:0
  const refund=pen?.count===1?pen.meals:0
  return {serial,day,grade,bps,base,left,lifetime,payout,reason,refund,nonce:a.nonce,revision:s.operatingRevision}
}
export function sellChicken(s,quote,day=utcDay()){
  const q=animalQuote(s,quote.serial,day)
  check(!q.reason&&Object.keys(q).every(key=>quote[key]===q[key]),'The buyback offer changed. Review it again.')
  const {pen,index}=locate(s,q.serial)
  const used=s.animalSales?.day===day?s.animalSales:{day,units:0,spent:0,categorySpent:0}
  // Retire the live identity and its backing voucher. No shop stock is created.
  if(pen)vacate(s,pen,index)
  else s.loose.splice(index,1)
  // Count completed purchases, so lowering then raising a cap never resets usage.
  used.units++
  used.spent+=q.payout
  used.categorySpent+=q.payout
  s.animalSales=used
  s.market.livestock=Math.round((s.market.livestock-q.payout)*100)/100
  s.seed+=q.payout
  return 'Sold chicken #'+q.serial+' for '+q.payout+' SEED.'+
    (q.refund?' Returned '+q.refund+' unused wheat to your bag.':'')
}

// A listing leaves the stack in its owner's bag. The practice neighbor only
// resells cups actually received and cannot spend more than its own balance.
export function beerListing(s,neighbor=false){
  const beer=(neighbor?s.neighbor:s)?.beer
  const sale=beer?.sale
  return sale&&sale.expiry>block(s)&&sale.remaining<=beer.units?sale:null
}
export function listBeer(s,n,price,duration=43200){
  const b=s.beer
  check(!beerListing(s),'Cancel the current listing first.')
  check(Number.isSafeInteger(n)&&n>0&&n<=b.units,'Check how many cups are in your bag.')
  check([1800,43200,302400].includes(duration),'Choose a listing duration.')
  animalFee(price,s.market.p2pBps)
  b.sale={remaining:n,price,expiry:block(s)+duration,rate:s.market.p2pBps}
  return 'Listed '+n+' × Wheat Beer at '+price+' SEED each.'
}
export function beerQuote(s,neighbor,n){
  const sale=beerListing(s,neighbor)
  check(sale&&Number.isSafeInteger(n)&&n>0&&n<=sale.remaining,'Check the remaining quantity.')
  const total=n*sale.price
  const fee=Math.ceil(total*sale.rate/100)/100
  return {sale,remaining:sale.remaining,neighbor,n,total,fee,net:Math.round((total-fee)*100)/100}
}
export function tradeBeer(s,quote){
  check(s.neighbor,'Invite a practice neighbor first.')
  const {n,neighbor}=quote
  const live=beerQuote(s,neighbor,n)
  check(Object.keys(live).every(key=>live[key]===quote[key]),'The listing changed. Review it again.')
  const [buyer,seller]=neighbor?[s,s.neighbor]:[s.neighbor,s]
  check(buyer.seed>=live.total,'Insufficient SEED for this purchase.')
  buyer.seed=Math.round((buyer.seed-live.total)*100)/100
  seller.seed=Math.round((seller.seed+live.net)*100)/100
  receipt(s,live.fee)
  seller.beer.units-=n
  buyer.beer.units+=n
  live.sale.remaining-=n
  if(!live.sale.remaining)delete seller.beer.sale
  if(!neighbor)buyer.beer.sale={price:live.sale.price,rate:s.market.p2pBps,expiry:block(s)+43200,remaining:buyer.beer.units}
  return (neighbor?'Bought ':'Sold ')+n+' × Wheat Beer. Fee '+live.fee+' SEED.'
}
