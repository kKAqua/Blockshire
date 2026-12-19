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
const spot=()=>({occupied:false,dead:false,hungry:false,resolved:false,ready:0,lastFed:0,units:0,stage:0,meals:0,conserve:true,lost:false})
export function createPractice(){
  return {
    tick:0,seed:1000,rain:false,claimed:false,tools:[0,0,0,0,0],
    water:rules.wellCapacity,get well(){return 100*this.water/rules.wellCapacity},
    can:0,bucket:0,wheat:0,eggs:0,chickens:0,stock:{wheat:0,eggs:0},
    plots:Array.from({length:9},(_,i)=>field(i!==0)),
    pens:Array.from({length:3},()=>({locked:true,feeder:false,species:'chicken',level:0,capacity:rules.capacity,
      count:0,animals:Array.from({length:3},spot)}))
  }
}
// A fresh, self-contained lesson. Its items never enter the practice farm.
export function createShopExample(){
  return {seed:100,wheat:2,eggs:2,stock:{wheat:0,eggs:0}}
}
// Two identical chickens make it possible to compare protected and unprotected spots.
export function createFeederExample(){
  const s=createPractice()
  act(s,'claim')
  act(s,'unlockPen')
  act(s,'fillBucket')
  act(s,'trough')
  s.wheat=14
  for(let j=0;j<2;j++){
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
  let drink=0,last=from
  for(const a of pen.animals){
    if(!a.occupied||a.dead)continue
    // A time jump settles only the food stocked for this spot, even with a
    // pending egg. Automatic meals protect the animal and never start a cycle.
    const interval=a.conserve?rules.critical:rules.hunger
    const used=Math.min(a.meals,Math.floor((s.tick-a.lastFed)/interval))
    if(a.ready&&((a.conserve&&used)||s.tick-a.lastFed-used*interval>=rules.stop))a.lost=true
    a.meals-=used
    a.lastFed+=used*interval
    const end=Math.min(s.tick,a.lastFed+rules.death)
    drink+=(end-from)*rules.thirst
    last=Math.max(last,end)
    const idle=s.tick-a.lastFed
    a.stage=idle>=rules.death?4:idle>=rules.critical?3:idle>=rules.stop?2:idle>=rules.hunger?1:0
    a.hungry=a.stage>0
    a.dead=a.stage===4
    a.resolved=!a.dead&&a.ready>0&&s.tick>=a.ready
    // Training rounds down late eggs. Wallet play uses the live yield rule.
    a.units=a.resolved&&!a.hungry&&!a.lost?1:0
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
}
function tool(s,i,n=1){
  check(s.tools[i]>=n,'Visit the Workshop in the Market for '+names[i].toLowerCase()+' durability.')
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
  s.tools[id]-=n
  slot.locked=false
  if(isPen&&s.rain)slot.level=slot.capacity
  return isPen?'Pen '+(i+1)+' opened. The hammer broke.':'Plot '+(i+1)+' opened.'
}
function sell(s,action){
  const w=action==='sellEggs'?0:s.wheat,e=action==='sellWheat'?0:s.eggs
  const price=w*rules.wheatPrice+e*rules.eggPrice
  check(price>0,'No produce to sell.')
  s.wheat-=w
  s.eggs-=e
  s.stock.wheat+=w
  s.stock.eggs+=e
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
export function act(s,action,i=0,j=0,meals=1,conserve=true){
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
      s.tools[i]+=rules.toolLife[i]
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
      s.tools[4]--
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
    if(!--s.tools[0])s.can=0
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
    s.tools[1]--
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
  const a=pen.animals[j]
  check(a?.occupied,'Choose an occupied spot.')
  if(action==='deposit'){
    check(pen.feeder,'Unlock the feeder first.')
    check(typeof conserve==='boolean'&&(!a.meals||conserve===a.conserve),'Withdraw before switching modes.')
    check(a.stage<(conserve?3:1),'Feed this chicken by hand first.')
    check(Number.isInteger(meals)&&meals>0&&meals+a.meals<=rules.mealCapacity,'Check the number of meals.')
    check(s.wheat>=meals,'You need more wheat.')
    s.wheat-=meals
    a.conserve=conserve
    a.meals+=meals
    return 'Added '+meals+' wheat to spot '+(j+1)+'.'
  }
  if(action==='withdraw'){
    check(a.meals>0,'No stored wheat to withdraw.')
    s.wheat+=a.meals
    a.meals=0
    return 'Unused wheat returned to your bag.'
  }
  if(action==='remove'||action==='clear'){
    if(action==='remove'){
      check(!a.dead&&!a.ready,'Only idle, living chickens can return to the bag.')
      s.chickens++
    }else{
      check(a.dead,'Only dead chickens require disposal.')
      pay(s,rules.clearFee)
    }
    s.wheat+=a.meals
    pen.count--
    pen.animals[j]=spot()
    return action==='remove'?'Chicken returned to your bag.':'Spot cleared.'
  }
  check(!a.dead,'Clear this spot first.')
  if(action==='feed'){
    check(!a.ready,'Collect the egg before feeding again.')
    check(pen.level>=rules.minimum,'Add water to the trough first.')
    check(s.wheat>0,'Harvest wheat to feed a chicken.')
    s.wheat--
    Object.assign(a,{lastFed:s.tick,stage:0,hungry:false,lost:false,ready:s.tick+rules.period})
    return 'Fed one wheat.'
  }
  if(action==='collect'){
    check(a.resolved,'No egg ready yet.')
    s.eggs+=a.units
    const result=a.units?'Collected one egg.':'Cycle cleared. Feed again to start a new one.'
    Object.assign(a,{ready:0,units:0,resolved:false,lost:false})
    return result
  }
  throw Error('Unknown practice action.')
}
