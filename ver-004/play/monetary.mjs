// Genesis 13. External balances are SEED. Settle in cents, never binary fractions.
import {replenish,practiceRules,foodIds,foodKeys} from './vitality.mjs?v=2e441c00af890784'
import {menuDefaults,mealGoods,currentSecond,activeMeal} from './tavern.mjs?v=2e441c00af890784'
export function defaultSeason(id){
  if([4000,4004].includes(id))return [10500,8500,11000,12000,20]
  if([4006,4008,4009,4010,4012,4013].includes(id))return [10000,12500,10000,8000,200]
  if(id<6000)return [10500,10000,10500,9500,100]
  if([6000,6004].includes(id))return [10000,9000,10000,12000,80]
  if([6001,6007,6009,6010].includes(id))return [10000,10500,10000,12000,300]
  if([6002,6008].includes(id))return [8500,8000,10500,13000,0]
  return [10000,10000,10000,10000,0]
}
const stock = [1600,400,800,240,500,80,300,824,260,135,60,90,300,110,65,80,441,80,85,80,160,60,45,55,50,50,50]
const price = [4,6,7,9,8,25,11,5,9,18,42,26,8,20,37,34,10,37,21,26,11,27,33,33,30,39,46]
const demand = [600,250,400,200,300,100,200,500,200,100,50,75,250,100,50,50,400,75,100,80,100,60,50,50,50,50,50]
export const goodsIds = stock.map((_,i)=>i<16?4000+i:5984+i)
const ingredients=[4000,6000,6001]
const dayNow = ()=>Math.floor(Date.now()/86400000)
const cents = x=>Math.round(x*100)
const valid = (v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max
const check = ok=>{if(!ok)throw new RangeError('Invalid market terms or insufficient stock.')}
export function defaultPlan(){
  return {schema:1,cap:240000,supply:77000,rateBps:75,activityBps:10000,target:13,kitchen:[3,2,1,0],demandRules:[100,100],
    budget:[6000,3000,1000],menu:menuDefaults(),seasonRules:Object.fromEntries(goodsIds.map(id=>[id,defaultSeason(id)])),
    cpiBps:10000,dayLimit:1000,taxBps:100,p2pBps:200,income:10000,
    shares:[7500,1000,500,500,500],pools:Object.fromEntries(goodsIds.map((id,i)=>
      ['Farm/1/'+id,{stock:stock[i],reserve:stock[i]*price[i]}]))}
}
export function updateMarket(m,p){
  if(!p)return m
  const v={...defaultPlan(),...p}
  check(valid(v.taxBps,9999)&&valid(v.p2pBps,9999)&&valid(v.rateBps,10000)&&valid(v.dayLimit,240000)
    &&valid(v.target,65535)&&v.target>0&&v.shares.length===5&&v.shares.every(x=>valid(x,10000))&&v.shares.reduce((a,b)=>a+b,0)===10000)
  check(Array.isArray(v.demandRules)&&v.demandRules.length===2&&valid(v.demandRules[0],5000)&&valid(v.demandRules[1],1000))
  check(Array.isArray(v.kitchen)&&v.kitchen.length===4&&valid(v.kitchen[0],1000)
    &&ingredients.every((_,i)=>valid(v.kitchen[i+1],100)&&(i===2||v.kitchen[i+1]>0)))
  check(Array.isArray(v.budget)&&v.budget.length===3&&v.budget.every(n=>valid(n,10000))&&v.budget.reduce((a,b)=>a+b,0)===10000)
  check(Array.isArray(v.menu)&&v.menu.length===5&&v.menu.every(r=>Array.isArray(r)&&r.length===4&&
    [0,1].every(i=>Array.isArray(r[i])&&r[i].length===4&&r[i].some(Boolean)&&r[i].every((n,j)=>valid(n,i?[5000,5000,1000,3000][j]:20)))&&
    valid(r[2],86400)&&r[2]>=60&&valid(r[3],5000)))
  check(goodsIds.every(id=>{
    const r=v.seasonRules?.[id]
    return Array.isArray(r)&&r.length===5&&r.every((n,i)=>i===4?valid(n,500):valid(n,13000)&&n>=8000)
  }))
  m.seasonRules=Object.fromEntries(goodsIds.map(id=>[id,v.seasonRules[id].slice()]))
  m.budget=[...v.budget]
  const restore=practiceRules(v.vitality).slice(30,40)
  m.revisions=v.menu.map((r,i)=>{
    const same=JSON.stringify(r)===JSON.stringify(m.menu?.[i])&&
      restore[2*i]===m.restore?.[2*i]&&restore[2*i+1]===m.restore?.[2*i+1]
    return (m.revisions?.[i]??0)+(same?0:1)
  })
  m.restore=restore
  m.menu=v.menu.map(([units,buffs,time,markup])=>[units.slice(),buffs.slice(),time,markup])
  m.kitchen=[...v.kitchen]
  m.demandRules=[...v.demandRules]
  for(const k of ['taxBps','rateBps','dayLimit','p2pBps','target'])m[k]=v[k]
  m.shares=[...v.shares]
  return m
}
export function createMarket(plan=globalThis.BS?.read?.('economy'),day=dayNow()){
  const m=updateMarket({cap:240000,supply:77000,market:0,ops:500,npc:1400,livestock:400,events:200,season:0,mealsSold:0,mealSales:0,mealCost:0,strategy:1500,unallocated:0,
    minted:0,burned:0,lastMealDay:null,lastMeals:0,day,active:{},plots:{},pools:{},limit:0,spent:0,slot:-1},plan||defaultPlan())
  for(const [i,id] of goodsIds.entries()){
    const x=stock[i],y=x*price[i]
    m.pools[id]={stock:x,reserve:y,x,y,demand:demand[i],kitchenUsed:0,villageUsed:0,spoiled:0,decayCarry:0,carry:0,bought:0,sold:0,need:0,paused:false}
  }
  return m
}
export function quote(m,id,side,units,now=Math.floor(Date.now()/1000)){
  const p=m.pools[id],buy=side==='buy'
  check(p&&(buy||side==='sell')&&valid(units)&&units>0&&(!buy||units<p.stock))
  const x=BigInt(p.stock), y=BigInt(cents(p.reserve)), q=BigInt(units)
  const g=buy?(y*q+x-q-1n)/(x-q):y*q/(x+q),t=(g*BigInt(m.taxBps)+9999n)/10000n
  const n=buy?g+t:g-t
  check(n>0n&&valid(Number(n))&&valid(Number(q+x)))
  return {gross:Number(g)/100,tax:Number(t)/100,total:Number(n)/100,deadline:now+120,
    limit:Number(buy?(n*102n+99n)/100n:n*98n/100n||1n)/100,
    impactBps:Number(q*10000n/(buy?x-q:x+q))}
}
export function revenue(m,amount){
  check(valid(cents(amount))&&Math.abs(cents(amount)/100-amount)<1e-7)
  m.unallocated=(cents(m.unallocated)+cents(amount))/100
}
export function trade(m,id,side,units,order){
  const r=quote(m,id,side,units),p=m.pools[id],buy=side==='buy'
  if(order)check(order.deadline>=Math.floor(Date.now()/1000)&&(buy?r.total<=order.limit:r.total>=order.limit))
  p.stock+=buy?-units:units
  p.reserve=(cents(p.reserve)+(buy?1:-1)*cents(r.gross))/100
  p[buy?'bought':'sold']+=units
  revenue(m,r.tax)
  return r
}
// Unlike the free closing service, a player meal purchases stock at the
// pre-tax buy curve. Service revenue and ingredient principal stay separate.
export function mealQuote(m,id,now=currentSecond()){
  check(valid(id,4))
  const [units,buffs,seconds,markup]=m.menu[id]
  const q={id,units:[...units],buffs:[...buffs],seconds,revision:m.revisions[id],deadline:now+120}
  if(!seconds||!units.some(Boolean)||!units.every((n,i)=>{
    const p=m.pools[mealGoods[i]]
    return !n||p.stock>n&&(p.stock-n)*2>=p.x
  }))return q
  const parts=units.map((n,i)=>n?cents(quote(m,mealGoods[i],'buy',n,now).gross):0)
  const cost=parts.reduce((a,b)=>a+b,0)
  return {...q,parts,cost:cost/100,price:(cost+Math.ceil(cost*markup/10000))/100}
}
export function practicePantry(s){
  const charge=(id,n=1)=>{
    try{return quote(s.market,id,'buy',n).total}
    catch{return null}
  }
  return {stock:foodKeys.map(k=>s[k]),beer:s.beer,
    prices:foodIds.map(id=>charge(id)),wheat:s.beer?charge(4000,s.beer.rules[0]):null}
}
export function purchaseMeal(s,shown,now=currentSecond()){
  if(s.canPlay===false||s.character==null)throw Error('Equip a character, a farm and its house to play.')
  if(activeMeal(s.meal,now))throw Error('You already have an active meal.')
  const m=s.market,q=mealQuote(m,shown.id,now)
  if(q.price==null||q.price!==shown.price||q.revision!==shown.revision||shown.deadline<now)
    throw Error('The menu changed. Review your order again.')
  if(s.seed<q.price)throw Error('You need '+q.price+' SEED for this meal.')
  for(const [i,n] of q.units.entries())if(n){
    const p=m.pools[mealGoods[i]]
    p.stock-=n
    p.reserve=(cents(p.reserve)+q.parts[i])/100
  }
  const price=cents(q.price),cost=cents(q.cost)
  revenue(m,(price-cost)/100)
  m.mealsSold++
  m.mealSales=(cents(m.mealSales)+price)/100
  m.mealCost=(cents(m.mealCost)+cost)/100
  s.seed=(cents(s.seed)-price)/100
  if(s.vitals)replenish(s.vitals,4+q.id,1,now)
  s.meal={id:q.id,buffs:q.buffs,until:now+q.seconds}
  return s.meal
}
const count=(days,d)=>Object.keys(days[d]||{}).length
// Each covered farm orders one complete meal. Only surplus above opening
// stock is available. Milk is optional when its required quantity is zero. Never spend from a player's bag or the cash ledger.
function closeKitchen(m,closedDay){
  const [cap,...recipe]=m.kitchen
  const meals=Math.min(cap,count(m.active,closedDay),...ingredients.map((id,i)=>{
    const {stock,x}=m.pools[id]
    return recipe[i]?Math.floor(Math.max(0,stock-x)/recipe[i]):cap
  }))
  m.lastMealDay=closedDay
  m.lastMeals=meals
  m.lastRecipe=recipe
  for(const [i,id] of ingredients.entries()){
    const p=m.pools[id]
    p.kitchenUsed=recipe[i]?recipe[i]*meals:Math.min(meals,Math.max(0,p.stock-p.x))
    p.stock-=p.kitchenUsed
  }
  m.lastUse=ingredients.map(id=>m.pools[id].kitchenUsed)
}
export function kitchenText({kitchen,lastMealDay,lastMeals,lastRecipe,lastUse}){
  const [cap,wheat,eggs,milk]=kitchen
  const menu=cap?'Up to '+cap+' meals per UTC day · '+wheat+' wheat, '+eggs+' egg'+(eggs===1?'':'s')+(milk?' and '+milk+' milk each.':'. Optional milk, up to one per meal when available.'):'Kitchen paused.'
  if(lastMealDay==null)return menu+' Awaiting the first daily close.'
  const date=new Date(lastMealDay*86400000).toISOString().slice(0,10)
  const actual=lastRecipe&&lastMeals?' ('+lastRecipe.map((n,i)=>(lastUse?.[i]??n*lastMeals)+' '+['wheat','eggs','milk'][i]).join(', ')+')':''
  return menu+' '+date+' UTC · '+lastMeals+' meal'+(lastMeals===1?'':'s')+' served'+actual+'.'
}
// The practice ranch only raises chickens. Rehearse a complete close on
// a separate market so an example milk sale never credits the player's farm.
export function kitchenExample(kitchen,withMilk=true,source){
  const preview=createMarket(source?{kitchen,seasonRules:source.seasonRules}:{kitchen},0)
  preview.season=source?.season??0
  for(const id of ['a','b','c'])advance(preview,id,0)
  trade(preview,4000,'sell',12)
  trade(preview,6000,'sell',8)
  if(withMilk)trade(preview,6001,'sell',5)
  advance(preview,0,1)
  return {meals:preview.lastMeals,ingredients:ingredients.map(id=>{
    const p=preview.pools[id]
    return {id,kitchen:p.kitchenUsed,village:p.villageUsed,left:p.stock-p.x}
  })}
}
// The stock gate applies to fresh produce requests only. Never invalidate a
// reservation, block a market sale or confuse an inventory cap with a refill pause.
export const deliveryIds=[4000,4001,4002,4004,6000,6001]
export function deliveryThreshold(id,opening,bps){
  if(!deliveryIds.includes(Number(id))||!bps)return null
  const base=BigInt(opening)
  return base+(base*BigInt(bps)+9999n)/10000n
}
export function refillReview(p,volumeBps){
  const buy=BigInt(p.bought),sell=BigInt(p.sold),total=buy+sell
  return total*10000n>=BigInt(p.x)*BigInt(volumeBps)&&(buy<sell?buy:sell)*100n>total*30n
}
export function villagePreview(m,id){
  const p=m.pools[id]
  const [stockBps,volumeBps]=m.demandRules??[0,0]
  const threshold=deliveryThreshold(id,p.x,stockBps)
  const lines=[]
  if(threshold!==null)lines.push(BigInt(p.stock)>=threshold?
    'New requests paused at '+threshold+' in stock. Accepted tasks stay valid.':
    'New requests pause at '+threshold+' in stock.')
  if(p.paused)lines.push('Pool refills paused for review.')
  else if(refillReview(p,volumeBps))lines.push('Current trades would pause refills at the next UTC close.')
  return lines.join(' ')
}
function settle(m,day){
  let farms=0,plots=0
  for(let i=1;i<=7;i++){farms+=count(m.active,day-i);plots+=count(m.plots,day-i)}
  m.activityBps=Math.min(10000,Math.floor(farms*10000/(7*m.target)))
  m.limit=Math.min(m.dayLimit,Math.floor((m.cap-Math.ceil(m.supply))*m.rateBps*m.activityBps/1e8))
  m.spent=0;m.slot=-1;m.day=day
  const a=cents(m.unallocated),b=m.shares.map(w=>Math.floor(a*w/10000))
  m.unallocated=(a-b.reduce((n,x)=>n+x,0))/100
  const publicShares=m.budget.map(w=>Math.floor(b[1]*w/10000))
  b[0]+=b[1]-publicShares.reduce((a,b)=>a+b,0)
  for(const [i,name] of ['npc','livestock','events'].entries()){
    const add=Math.max(0,Math.min(publicShares[i],[140000,40000,20000][i]-cents(m[name])))
    m[name]=(cents(m[name])+add)/100
    b[0]+=publicShares[i]-add
  }
  for(const [name,i,max] of [['strategy',2,500000],['ops',3,Infinity]]){
    const add=Math.max(0,Math.min(b[i],max-cents(m[name])))
    b[0]+=b[i]-add
    m[name]=(cents(m[name])+add)/100
  }
  m.market=(cents(m.market)+b[0])/100
  m.burned=(cents(m.burned)+b[4])/100
  m.supply=(cents(m.supply)-b[4])/100
  closeKitchen(m,day-1)
  for(const id of goodsIds){
    const p=m.pools[id],r=m.seasonRules[id]
    const amount=Math.max(91,plots)*p.demand*r[m.season]+p.carry
    p.carry=amount%7000000
    p.villageUsed=Math.max(0,Math.min(p.stock-p.x,Math.floor(amount/7000000)))
    p.stock-=p.villageUsed
    const surplus=Math.max(0,p.stock-p.x),loss=surplus?surplus*r[4]+p.decayCarry:0
    p.spoiled=Math.floor(loss/10000)
    p.stock-=p.spoiled
    p.decayCarry=loss%10000
    if(refillReview(p,m.demandRules?.[1]??0))p.paused=true
    p.bought=p.sold=0
    p.need=p.paused||p.stock*10<p.x||p.reserve*10<p.y?0:Math.max(0,Math.min(p.y*15,p.y*100-cents(p.reserve)))
  }
  for(const days of [m.active,m.plots])for(const d in days)if(+d<day-7)delete days[d]
}
function refill(m,slot){
  if(slot<=m.slot)return
  m.slot=slot
  const pools=Object.values(m.pools)
  let need=0
  for(const p of pools){
    p.due=p.paused||p.stock*10<p.x||p.reserve*10<p.y?0:Math.max(0,Math.min(p.need,p.y*100-cents(p.reserve)))
    need+=p.due
  }
  if(!need)return
  const fresh=Math.min(Math.floor(m.limit*(slot+1)/4)-m.spent,Math.floor(Math.max(0,need-cents(m.market))/100))
  m.spent+=fresh;m.minted+=fresh;m.supply=(cents(m.supply)+fresh*100)/100
  let cash=cents(m.market)+fresh*100, left=Math.min(need,cash)
  for(const p of pools)if(p.due){
    const delta=Math.floor(left*p.due/need)
    p.reserve=(cents(p.reserve)+delta)/100;p.need-=delta;cash-=delta;left-=delta;need-=p.due
  }
  m.market=cash/100
}
export function advance(m,farmId=0,day=dayNow(),plotId=0,slot=day===dayNow()?Math.floor(Date.now()/21600000)%4:0){
  check(valid(day)&&valid(slot,3))
  if(day<m.day)return m
  if(day>m.day)settle(m,day)
  refill(m,slot)
  if(farmId){
    ;(m.active[day]??={})[farmId]=true
    if(plotId!==null)(m.plots[day]??={})[farmId+'/'+plotId]=true
  }
  return m
}
