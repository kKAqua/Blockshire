// A disposable Plains training field, independent of accounts and transactions.
// Use the Ver. 004 starting costs and deterministic example yields. No character
// talents, weather deaths, rounding lottery, shared inventory or daily quotas.
export const rules = Object.freeze({
  plotCost: [0,550,900,1400,2100,3000,4200,5600,7500],
  hoeWear: [0,5,10,15,20,25,30,40,55],
  penCost: [350,1200,3200],
  toolLife: [100,100,100,1,100], toolCost: [20,20,120,80,20],
  day: 900, period: 1800, reminder: 450, damage: 900, wither: 1350,
  hunger: 9000, stop: 18000, critical: 432000, death: 1296000,
  feederPrice: 120, mealCapacity: 48, canSize: 3, bucketSize: 1, wellCapacity: 10800,
  thirst: 16, minimum: 86400, capacity: 1036800, seedCost: 5,
  chickenCost: 45, clearFee: 2, wheatPrice: 4, eggPrice: 10, wheatSale: 8, eggSale: 20
})
const names=['Watering can','Bucket','Hoe','Hammer','Sickle']
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
const field=locked=>({locked,used:false,crop:0,percent:0,mature:false,dead:false,
  watered:false,boosted:false,damaged:false,lastWater:0,ready:0,units:0})
const spot=()=>({occupied:false,dead:false,hungry:false,resolved:false,ready:0,lastFed:0,units:0,stage:0})
// Collection changes the next deadline, but only a meal changes lastFed.
export const feedInterval=a=>a.ready?rules.hunger:rules.critical
export const canEat=a=>a.occupied&&!a.dead&&a.stage<(a.ready?1:3)
// Use the same timeline to forecast meals and to settle elapsed time. Each pass
// spends at least one of the pen's 48 meals, independent of time away.
export function feedSchedule(pen,from,until=Number.MAX_SAFE_INTEGER){
  const {animals}=pen
  let {meals,cursor}=pen
  const lastFed=animals.map(a=>a.lastFed),next=animals.map(()=>0)
  const due=animals.map(a=>canEat(a)&&a.lastFed+feedInterval(a)>from?a.lastFed+feedInterval(a):Infinity)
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
    }
    meals-=served
  }
  return {meals,cursor,lastFed,next}
}
export function createPractice(withPlaza=false){
  return {
    tick:0,seed:1000,rain:false,claimed:false,tools:[0,0,0,0,0],
    water:rules.wellCapacity,get well(){return 100*this.water/rules.wellCapacity},
    can:0,bucket:0,wheat:0,eggs:0,chickens:0,
    stock:withPlaza?{wheat:16,eggs:9}:{wheat:0,eggs:0},
    treasury:160000-1000, // The starter grant is paid from the fixed reserve.
    plots:Array.from({length:9},(_,i)=>field(i!==0)),
    pens:Array.from({length:3},()=>({locked:true,feeder:false,species:'chicken',level:0,capacity:rules.capacity,
      count:0,meals:0,cursor:0,animals:Array.from({length:3},spot)}))
  }
}
// A fresh, self-contained lesson. Its items never enter the practice farm.
export function createShopExample(){
  return {seed:100,wheat:2,eggs:2,stock:{wheat:0,eggs:0}}
}
// Three chickens start together so every half hour uses three shared meals.
export function createFeederExample(){
  const s=createPractice()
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
function grow(s,p){
  if(!p.used||p.dead||p.mature)return
  const until=Math.min(p.ready,s.tick)
  if(s.rain)p.lastWater=until
  const dry=until-p.lastWater
  p.watered=s.rain||dry<rules.reminder
  if(dry>=rules.damage)p.damaged=true
  const end=Math.min(until,p.lastWater+rules.wither)
  p.percent=Math.floor(100*(rules.period-(p.ready-end))/rules.period)
  if(dry>=rules.wither){p.dead=true;p.units=0;return}
  if(until===p.ready){
    p.mature=true
    p.units=Math.round(4*(s.rain?1.2:1)*(p.damaged?0.75:1))
  }
}
function tend(s,pen,from){
  if(pen.locked)return
  const plan=feedSchedule(pen,from,s.tick)
  pen.meals=plan.meals
  pen.cursor=plan.cursor
  let drink=0,last=from
  for(const [j,a] of pen.animals.entries()){
    if(!a.occupied||a.dead)continue
    a.lastFed=plan.lastFed[j]
    const end=Math.min(s.tick,a.lastFed+rules.death)
    drink+=(end-from)*rules.thirst
    last=Math.max(last,end)
    const idle=s.tick-a.lastFed
    a.stage=idle>=rules.death?4:idle>=rules.critical?3:idle>=rules.stop?2:idle>=rules.hunger?1:0
    a.hungry=a.stage>0
    a.dead=a.stage===4
    a.resolved=!a.dead&&a.ready>0&&s.tick>=a.ready
    // Training rounds down late eggs. Wallet play uses the live yield rule.
    a.units=a.resolved&&!a.hungry?1:0
  }
  pen.level=s.rain?pen.capacity:Math.max(0,pen.level-drink-8*(s.tick-last))
}
export function advance(s,ticks){
  check(Number.isSafeInteger(ticks)&&ticks>=0&&Number.isSafeInteger(s.tick+ticks),'Invalid time step.')
  const from=s.tick
  s.tick+=ticks
  s.water=Math.min(rules.wellCapacity,s.water+ticks)
  for(const p of s.plots)grow(s,p)
  for(const pen of s.pens)tend(s,pen,from)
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
function sell(s,action){
  const w=action==='sellEggs'?0:s.wheat,e=action==='sellWheat'?0:s.eggs
  const price=w*rules.wheatPrice+e*rules.eggPrice
  check(price>0,'No produce to sell.')
  check(s.treasury==null||s.treasury>=price,'The treasury needs more SEED.')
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
    case 'buyChicken':
      pay(s,rules.chickenCost)
      s.chickens++
      return 'Chicken added to your bag.'
  }
  if(['plant','water','harvest'].includes(action)){
    const p=s.plots[i]
    check(p&&!p.locked,'Unlock this plot first.')
    if(action==='plant'){
      check(!p.used,'This plot is occupied.')
      pay(s,rules.seedCost)
      Object.assign(p,{used:true,lastWater:s.tick,ready:s.tick+rules.period})
      grow(s,p)
      return 'Wheat planted.'
    }
    check(p.used,'Plant wheat first.')
    if(action==='harvest'){
      check(p.dead||p.mature,'The wheat is still growing.')
      tool(s,4)
      spendTool(s,4,1)
      s.wheat+=p.units
      const result=p.dead?'Withered wheat cleared.':'Harvested '+p.units+' wheat.'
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
    if(first)p.ready=Math.max(s.tick,p.ready-rules.period/10)
    p.boosted=true
    p.lastWater=s.tick
    grow(s,p)
    return first?'First watering · +10% growth.':'Watered wheat.'
  }
  const pen=s.pens[i]
  check(pen&&!pen.locked,'Unlock this pen first.')
  if(action==='unlockFeeder'){
    check(!pen.feeder,'Feeder already unlocked.')
    pay(s,rules.feederPrice)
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
  if(action==='move'){
    const vacant=pen.animals.find(a=>!a.occupied)
    check(vacant,'All three spots are taken.')
    check(s.chickens>0,'Buy a chicken first.')
    s.chickens--
    pen.count++
    Object.assign(vacant,{occupied:true,lastFed:s.tick})
    return 'Chicken moved into pen '+(i+1)+'.'
  }
  if(action==='deposit'){
    const meals=j
    check(pen.feeder,'Unlock the feeder first.')
    check(pen.animals.some(canEat),'Choose a pen with a chicken that can eat automatically.')
    check(meals>0&&meals+pen.meals<=rules.mealCapacity,'Check the number of meals.')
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
    if(action==='remove'){
      check(!a.dead&&!a.ready,'Only idle, living chickens can return to the bag.')
      s.chickens++
    }else{
      check(a.dead,'Only dead chickens require disposal.')
      pay(s,rules.clearFee)
    }
    pen.count--
    pen.animals[j]=spot()
    const result=action==='remove'?'Chicken returned to your bag.':'Spot cleared.'
    if(pen.count)return result
    const refund=pen.meals
    s.wheat+=refund
    pen.meals=pen.cursor=0
    return result+(refund?' Returned '+refund+' unused wheat to your bag.':'')
  }
  check(!a.dead,'Clear this spot first.')
  if(action==='feed'){
    check(!a.ready,'Collect the egg before feeding again.')
    check(pen.level>=rules.minimum,'Add water to the trough first.')
    check(s.wheat>0,'Harvest wheat to feed a chicken.')
    s.wheat--
    Object.assign(a,{lastFed:s.tick,stage:0,hungry:false,ready:s.tick+rules.period})
    return 'Fed one wheat.'
  }
  if(action==='collect'){
    check(a.resolved,'No egg ready yet.')
    s.eggs+=a.units
    const result=a.units?'Collected one egg.':'Cycle cleared. Feed again to start a new one.'
    Object.assign(a,{ready:0,units:0,resolved:false})
    return result
  }
  throw Error('Unknown practice action.')
}
