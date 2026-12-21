// A disposable training field, independent of accounts and transactions.
// Use Ver. 004 starting costs and deterministic example yields. The Editor
// adds per-farm growth effects. No rounding lottery or produce quotas.
export const rules = Object.freeze({
  plotCost: [0,550,900,1400,2100,3000,4200,5600,7500],
  hoeWear: [0,5,10,15,20,25,30,40,55],
  penCost: [350,1200,3200],
  toolLife: [100,100,100,1,100], toolCost: [20,20,120,80,20],
  day: 900, period: 1800, reminder: 450, damage: 900, wither: 1350,
  cropLife:864000, animalLife:6048000, feeBps:200, ticksPerBlock:1,
  hunger: 9000, stop: 18000, critical: 540000, death: 1296000,
  feederPrice: 120, mealCapacity: 48, canSize: 3, bucketSize: 1, wellCapacity: 10800,
  thirst: 16, minimum: 86400, capacity: 1036800, seedCost: 5,
  livestock:Object.freeze({units:12,budget:600,dailyCategoryBudget:3000}),
  buybackBps:Object.freeze([5000,3500,2000,500,0]),
  chickenCost: 45, clearFee: 2, wheatPrice: 4, eggPrice: 10, wheatSale: 8, eggSale: 20
})
// Only the Editor may supply a Dashboard snapshot. The lesson models wheat
// and chickens, so copy just those two designs and never copy live usage.
// Region is the local climate index, independent of the selected token.
export const wheatTicks=s=>[1800,2250,3375][s.climate]??rules.period
export const chickenTicks=s=>s.climate===2?2250:rules.period
export const troughMinimum=s=>3*rules.thirst*chickenTicks(s)
const release='ver-004-rc4'
const defaults=()=>({
  operatingAt:0,regrowth:[1,10000],livestock:rules.livestock,buybackBps:rules.buybackBps,
  chickenCost:rules.chickenCost,officialChickenPrice:rules.chickenCost,clearFee:rules.clearFee,
  lifespans:{3000:rules.cropLife,5000:rules.animalLife},feederPrice:rules.feederPrice,
  care:{hunger:rules.hunger,stop:rules.stop,critical:rules.critical,death:rules.death,mealCapacity:rules.mealCapacity}
})
const amount=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max
function previewTerms(record){
  if(record?.schema!==1||record.release!==release||!amount(record.savedAt,1))return
  const {lifespans,animalCategoryBudget,feederPrice}=record
  const {rates,units,budget}=record.animalTerms?.[0]||{}
  const chickenCost=record.ranchPrices?.[0],officialChickenPrice=record.voucherPrices?.[0]
  const care=record.animalCare?.[0]
  // The bridge validates the full release. Also require enough time for this
  // lesson's fixed production cycle and check every number used in arithmetic.
  if(!amount(lifespans?.[3000],rules.period+1,31536000)||!amount(lifespans?.[5000],rules.period+1,31536000)||
    !Array.isArray(care)||care.length!==5||!amount(care[4],1,144)||
    ![0,1,2,3].every(i=>amount(care[i],rules.period+1,31536000)&&(!i||care[i]>care[i-1]))||
    !Array.isArray(rates)||rates.length!==4||
    ![0,1,2,3].every(i=>amount(rates[i],0,10000)&&(!i||rates[i]<rates[i-1]))||
    !amount(units,0,65535)||!amount(budget,0,0xffffffff)||!amount(animalCategoryBudget)||
    !amount(chickenCost,5,65535)||!amount(officialChickenPrice,1)||!amount(feederPrice,1,65535))return
  const regrowth=record.regrowth?.[0]??[1,10000]
  if(!Array.isArray(regrowth)||regrowth.length!==2||!amount(regrowth[0],1,8)||!amount(regrowth[1],5000,20000))return
  const [hunger,stop,critical,death,mealCapacity]=care
  return {
    operatingAt:record.savedAt,regrowth:regrowth.slice(),livestock:{units,budget,dailyCategoryBudget:animalCategoryBudget},
    buybackBps:[...rates,0],chickenCost,officialChickenPrice,clearFee:Math.min(10,Math.max(2,Math.floor(chickenCost/20))),
    lifespans:{3000:lifespans[3000],5000:lifespans[5000]},feederPrice,
    care:{hunger,stop,critical,death,mealCapacity}
  }
}
export function watchPracticeRules(s,bridge,changed){
  let active=true,detach
  const refresh=()=>{
    if(!active)return
    let next
    try{next=previewTerms(bridge.read('operating',release))}catch{}
    next??=defaults()
    if(Object.keys(next).every(key=>JSON.stringify(next[key])===JSON.stringify(s[key])))return
    Object.assign(s,next)
    s.operatingRevision++
    changed()
  }
  if(bridge?.read){
    Promise.resolve(bridge.ready).then(()=>{
      if(!active)return
      detach=bridge.on?.(event=>{if(event.topic==='operating'&&event.key===release)refresh()})
      refresh()
    },()=>{})
  }
  return ()=>{active=false;detach?.()}
}

const names=['Watering can','Bucket','Hoe','Hammer','Sickle']
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
const field=locked=>({locked,used:false,crop:0,percent:0,mature:false,dead:false,
  watered:false,boosted:false,damaged:false,plantedAt:0,expiresAt:0,lastWater:0,ready:0,units:0,
  harvestsLeft:0,regrowTicks:0,duration:0,progress:0,checkedAt:0})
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
// Lessons normally open after the first equip. Pass character:null to start
// immediately after activation and verify the unfunded equipment screen.
export function createPractice(withPlaza=false,{character=0,starterGrant=1000,usedCharacters=[]}={}){
  const s={
    starterGrant:amount(starterGrant,1,1000)?starterGrant:1000,
    grantCount:0,grantOwed:0,usedCharacters:new Set(usedCharacters),characterNames:{},
    tick:0,seed:0,claimed:false,tools:[0,0,0,0,0],
    water:rules.wellCapacity,get well(){return 100*this.water/rules.wellCapacity},
    // Unused Farm #5000 vouchers never age. Each redeemed animal has its
    // own identity and moves between its pen and its owner's loose stock.
    can:0,bucket:0,wheat:0,eggs:0,chickens:0,loose:[],serial:0,neighbor:null,
    ...defaults(),operatingRevision:0,animalSales:null,
    stock:withPlaza?{wheat:16,eggs:9}:{wheat:0,eggs:0},
    // Aggregate SEED shown at the fountain. Draw proceeds stay in the
    // activation treasury and cannot fund a shop buyback or a new grant.
    treasury:160000,drawReceipts:{seed:0,usdc:0},renameReceipts:0,
    ...practiceFields()
  }
  if(character!=null)equipGrant(s,character)
  return s
}
// A token's first successful equip earns the wallet's activation quote.
// Later generations use the same globally unique ERC-721 sequence.
export function equipGrant(s,character,wallet=s){
  if(!amount(character)||s.usedCharacters.has(character))return 0
  s.usedCharacters.add(character)
  wallet.grantCount=(wallet.grantCount??0)+1
  wallet.grantOwed=(wallet.grantOwed??0)+wallet.starterGrant
  return reserve(s)>=wallet.starterGrant?claimGrant(s,wallet):0
}
export function claimGrant(s,wallet=s){
  const due=wallet.starterGrant
  check(wallet.grantOwed>=due,'No starter grant is due.')
  check(reserve(s)>=due,'The buyback pool needs more SEED.')
  s.treasury-=due
  wallet.seed+=due
  wallet.grantOwed-=due
  return due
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
  return {seed:100,wheat:2,eggs:2,stock:{wheat:0,eggs:0}}
}
// Three chickens start together so every five hours uses three shared meals.
export function createFeederExample(lifespan=rules.animalLife){
  const s=createPractice()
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
  const quarter=n=>Math.ceil((p.duration||rules.period)*n/4)
  return {reminder:quarter(1),damage:quarter(2),wither:quarter(3)}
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
      p.units=Math.round(4*(s.rain?1.2:1)*(p.damaged?0.75:1))
    }
  }
  if(s.tick>=p.expiresAt){p.dead=true;p.mature=false;p.units=0}
}
function sow(s,p,expiresAt,harvestsLeft,regrowTicks,duration){
  Object.assign(p,field(false),{used:true,plantedAt:s.tick,expiresAt,lastWater:s.tick,
    checkedAt:s.tick,duration,harvestsLeft,regrowTicks})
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
  s.water=Math.min(rules.wellCapacity,s.water+ticks)
  for(const land of practiceLands(s)){
    const local={tick:s.tick,rain:land.rain,effects:land.effects}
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
  if(s.treasury!=null)s.treasury+=n
}
// Editor route previews can switch terrain or reset a saved repair.
// Apply only the difference so refreshes never charge the player twice.
export function syncPracticeRepair(s,paid,assessed){
  const change=paid-assessed
  s.seed-=change
  s.treasury+=change
  return paid
}
function tool(s,i,n=1){
  check(s.tools[i]>=n,'Visit the Workshop in the Market for '+names[i].toLowerCase()+' durability.')
}
// Keep the original total for farming actions. A tool received from the
// treasury can already be worn, including behind a second worn copy.
export function practiceTools(s,i){
  const queue=s.toolUnits?.[i]
  if(queue)return queue.slice()
  const life=rules.toolLife[i],total=s.tools[i]
  return Array.from({length:Math.ceil(total/life)},(_,j)=>j?life:total%life||life)
}
export function setPracticeTools(s,i,queue){
  ;(s.toolUnits??=[])[i]=queue
  s.tools[i]=queue.reduce((sum,life)=>sum+life,0)
}
function spendTool(s,i,points){
  const queue=practiceTools(s,i)
  while(points>=queue[0])points-=queue.shift()
  if(points)queue[0]-=points
  setPracticeTools(s,i,queue)
}
function fill(s,i){
  tool(s,i)
  const key=i?'bucket':'can',size=i?rules.bucketSize:rules.canSize
  const cost=(size-s[key])*(i?162:36)
  check(cost>0,names[i]+' is full.')
  check(s.water>=cost,'Wait for the well to refill.')
  s.water-=cost
  s[key]=size
  return names[i]+' filled.'
}
function expand(s,i,isPen){
  const place=isPen?'pen':'plot',slots=isPen?s.pens:s.plots
  const slot=slots[i],id=isPen?3:2,n=isPen?1:rules.hoeWear[i]
  check(slot?.locked,'Choose a locked '+place+'.')
  check(i===0||!slots[i-1].locked,'Open '+place+' '+(slots.findIndex(x=>x.locked)+1)+' first.')
  tool(s,id,n)
  pay(s,(isPen?rules.penCost:rules.plotCost)[i])
  spendTool(s,id,n)
  slot.locked=false
  if(isPen&&s.rain)slot.level=slot.capacity
  return isPen?'Pen '+(i+1)+' opened. The hammer broke.':'Plot '+(i+1)+' opened.'
}
const reserve=s=>s.treasury-(s.drawReceipts?.seed??0)
function sell(s,action){
  const w=action==='sellEggs'?0:s.wheat,e=action==='sellWheat'?0:s.eggs
  const price=w*rules.wheatPrice+e*rules.eggPrice
  check(price>0,'No produce to sell.')
  check(s.treasury==null||reserve(s)>=price,'The buyback pool needs more SEED.')
  s.wheat-=w
  s.eggs-=e
  s.stock.wheat+=w
  s.stock.eggs+=e
  if(s.treasury!=null)s.treasury-=price
  s.seed+=price
  return 'Received '+price+' SEED. The shop put your produce on sale.'
}
function buyProduce(s,egg){
  const key=egg?'eggs':'wheat',cost=egg?rules.eggSale:rules.wheatSale
  check(s.stock[key]>0,'Out of stock. Sell produce to restock the shop.')
  pay(s,cost)
  s.stock[key]--
  s[key]++
  return 'Bought one '+(egg?'egg':'wheat')+' for '+cost+' SEED.'
}
export function act(s,action,i=0,j=action==='deposit'?1:0){
  check(Number.isInteger(i)&&Number.isInteger(j),'Select a valid spot.')
  if(s.canPlay===false&&!['cancelAnimal','disposeAnimal','invite'].includes(action))
    throw Error('Equip a character, a farm and its house to play.')
  switch(action){
    case 'rain':
      s.rain=!s.rain
      advance(s,0)
      return s.rain?'Rain waters crops and fills troughs.':'Clear skies. Check water levels.'
    case 'claim':
      check(!s.claimed,'Starter tools already claimed.')
      s.claimed=true
      s.tools=[...rules.toolLife]
      return 'Five tools added to your bag.'
    case 'buyTool':
      check(s.claimed,'Claim your free starter tools first.')
      check(i>=0&&i<names.length,'Choose a tool.')
      // A second hoe can contribute to one unlock when the first runs low.
      check(!s.tools[i]||i===2,'Your tool still has durability.')
      pay(s,rules.toolCost[i])
      setPracticeTools(s,i,[...practiceTools(s,i),rules.toolLife[i]])
      return names[i]+' added to your bag.'
    case 'fillCan':return fill(s,0)
    case 'fillBucket':return fill(s,1)
    case 'unlockPlot':return expand(s,i,false)
    case 'unlockPen':return expand(s,i,true)
    case 'sell':case 'sellWheat':case 'sellEggs':return sell(s,action)
    case 'buyWheat':case 'buyEgg':return buyProduce(s,action==='buyEgg')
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
      const expiresAt=expiry(s,3000)
      pay(s,rules.seedCost)
      const [limit,durationBps]=s.regrowth
      const duration=wheatTicks(s)
      sow(s,p,expiresAt,limit,Math.ceil(duration*durationBps/bps),duration)
      return 'Wheat planted.'
    }
    check(p.used,'Plant wheat first.')
    if(action==='harvest'){
      check(p.dead||p.mature,'The wheat is still growing.')
      tool(s,4)
      spendTool(s,4,1)
      s.wheat+=p.units
      const result=p.dead?'Withered wheat cleared.':'Harvested '+p.units+' wheat.'
      if(!p.dead&&p.harvestsLeft>1){
        sow(s,p,p.expiresAt,p.harvestsLeft-1,p.regrowTicks,p.regrowTicks)
        return result+' Regrowing · '+p.harvestsLeft+' harvests left.'
      }
      Object.assign(p,field(false))
      return result
    }
    check(!p.dead&&!p.mature,'Use a sickle on this plot.')
    check(!s.rain,'Rain is watering this plot.')
    check(!p.boosted||p.lastWater<s.tick,'Already watered this tick.')
    tool(s,0)
    check(s.can>0,'Fill the watering can at the farm well.')
    s.can--
    const empty=practiceTools(s,0)[0]===1
    spendTool(s,0,1)
    if(empty)s.can=0
    const first=!p.boosted
    const credit=s.effects?.firstWater??1000
    if(first)p.progress=Math.min(p.duration*bps,p.progress+p.duration*credit)
    p.boosted=true
    p.lastWater=s.tick
    grow(s,p)
    return first?'First watering · +'+credit/100+'% growth.':'Watered wheat.'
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
    return 'Trough filled.'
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
    s.eggs+=a.units
    const result=a.units?'Collected one egg.':'Cycle cleared. Feed again to start a new one.'
    Object.assign(a,{ready:0,units:0,resolved:false})
    return result
  }
  throw Error('Unknown practice action.')
}

// Lock the design's current limit at first use. Returning to a pen, changing
// owner, watering and feeding cannot renew a crop's or animal's lifespan.
function expiry(s,id){
  const ticks=s.lifespans[id]
  check(Number.isSafeInteger(ticks)&&ticks>(id===3000?wheatTicks(s):chickenTicks(s))&&ticks<=31536000&&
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
export function animalFee(price){
  check(Number.isSafeInteger(price)&&price>0&&price<=160000,'Enter a whole SEED price up to 160,000.')
  const fee=Math.ceil(price*rules.feeBps/10000)
  check(price>fee,'The asking price must cover the fee and leave at least 1 SEED.')
  return fee
}
function offer(s,a,price,duration){
  a.sale={price,expiry:block(s)+duration,nonce:++a.nonce}
}
export function listChicken(s,serial,price,duration,outside=false){
  animalFee(price)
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

// The practice neighbor equips an unused character and pays for a chicken from
// the same finite reserve. No balance or sale is shared between sessions.
function invite(s){
  check(!s.neighbor,'Your practice neighbor is already here.')
  check(reserve(s)>=1000,'Not enough SEED for a practice neighbor.')
  check(s.chickenCost<=1000,'The practice neighbor cannot afford this voucher.')
  let character=13
  while(s.usedCharacters.has(character))character++
  const a=hatch(s)
  s.neighbor={starterGrant:1000,seed:0,loose:[a]}
  equipGrant(s,character,s.neighbor)
  s.neighbor.seed-=s.chickenCost
  s.treasury+=s.chickenCost
  offer(s,a,s.chickenCost,302400)
  return 'Your practice neighbor listed a chicken. Both traders use the same clock.'
}

export function chickenQuote(s,serial,neighbor=false){
  const {a}=locate(s,serial,neighbor)
  check(a.sale&&a.sale.expiry>block(s),'This listing is no longer active.')
  const {price,nonce}=a.sale
  const fee=animalFee(price)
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
  actor.seed+=live.price-live.fee
  s.treasury+=live.fee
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
  return {day,units:Math.max(0,s.livestock.units-(used?.units||0)),
    budget:Math.max(0,s.livestock.budget-(used?.spent||0)),
    dailyCategoryBudget:Math.max(0,s.livestock.dailyCategoryBudget-(used?.categorySpent||0))}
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
    units<1||payout>budget||payout>dailyCategoryBudget?5:reserve(s)<payout?6:0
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
  s.treasury-=q.payout
  s.seed+=q.payout
  return 'Sold chicken #'+q.serial+' for '+q.payout+' SEED.'+
    (q.refund?' Returned '+q.refund+' unused wheat to your bag.':'')
}
