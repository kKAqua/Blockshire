import {checkedDemand,demandForecast} from '../../../tools/toolbox/economy.mjs'
export {demandForecast}
import {checkedVitality,checkedBeer,foodIds} from '../../../tools/ver-005/toolbox/vitality-rules.mjs'
import {getAddress, ZeroAddress, decodeBytes32String, encodeBytes32String, parseUnits} from 'ethers'
import {createMarket, goodsIds, quote} from '../../../frontend/ver-005/game/monetary.mjs'

// SEED token balances and the pending withdrawal use wei. Policy accounts
// use integer cents. Keep both lossless all the way to the review dialog.
const wei=cents=>String(BigInt(cents)*10n**16n)
const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
export const shares=['商品池','公共预算','战略储备','运营','销毁']
const terms=['taxBps','rateBps','dayLimit','target']
const displayPurpose=raw=>{try{return decodeBytes32String(raw)}catch{return raw}}
export function kitchenArgs(values){
  assert(Array.isArray(values)&&values.length===4,'请核对酒馆每日上限及三种原料')
  return Array.from(values,(v,i)=>{
    const n=Number(v)
    assert(/^\d+$/.test(String(v))&&n>=(i===1||i===2?1:0)&&n<=(i?100:1000),
      i?'每份小麦和鸡蛋各需 1–100 份，牛奶 0–100 份，请填写整数':'每日餐数上限为 0–1,000，请填写整数')
    return n
  })
}
export function policyArgs(values){
  const range=(k,min,max)=>{
    const n=Number(values[k])
    assert(/^\d+$/.test(String(values[k]))&&Number.isSafeInteger(n)&&n>=min&&n<=max,'请检查范围 '+min+'–'+max)
    return n
  }
  const parts=shares.map((_,i)=>range('share'+i,0,10000))
  assert(parts.reduce((a,b)=>a+b)===10000,'五项分配比例合计须为 10,000 基点')
  return [range('taxBps',0,9999),range('rateBps',0,10000),range('dayLimit',0,240000),range('target',1,65535),parts]
}
export function paymentArgs(to,amount,purpose,balance){
  assert(/^\d+(?:\.\d{1,2})?$/.test(amount),'SEED 数量最多保留两位小数')
  const value=parseUnits(amount,18)
  assert(value>0n&&value<=BigInt(balance),'转出数量须为正且不超过可用余额')
  const reason=purpose.trim()
  assert(reason&&!reason.includes('\0')&&new TextEncoder().encode(reason).length<=31,'请填写用途，最长 31 字节')
  const args=[String(value),encodeBytes32String(reason)]
  if(to!=null){
    const payee=getAddress(to)
    assert(payee!==ZeroAddress,'收款地址不能为零')
    args.unshift(payee)
  }
  return args
}
export function demoFiscal(){
  const market=createMarket(null)
  return {...market,activityBps:0,liquidity:wei(Object.values(market.pools).reduce((a,p)=>a+p.reserve*100,0)),
    strategy:wei(market.strategy*100),ops:wei(market.ops*100),market:wei(market.market*100)}
}
export function policyState(c,at){
  // ethers.Contract.target is the contract address. Resolve getters by ABI name.
  return Promise.all([...terms.map(k=>c.getFunction(k)(at)),...shares.map((_,i)=>c.shares(i,at))])
}
export async function readFiscal(c,a,at,totals,timestamp){
  const m=c.MonetaryPolicy
  const [cap,free,held,pool,link,npc,liquidity,ops,strategy,market,lastDay,pending,params,owner,balance,unallocated,activity,slot,budget,issued,kitchen,mealDay,meals]=await Promise.all([
    c.Seed.MAX_SUPPLY(at),c.Seed.availableReserve(at),c.NpcBoard.reservedRewards(at),c.Seed.reservePool(at),c.Seed.monetary(at),
    m.npc(at),m.liquidity(at),m.ops(at),m.strategy(at),m.market(at),m.lastDay(at),m.pendingReserve(at),policyState(m,at),
    m.owner(at),c.Seed.balanceOf(a.MonetaryPolicy,at),m.unallocated(at),m.activityBps(at),
    m.lastSlot(at),m.dailyBudget(at),m.issuedToday(at),
    ...(m.kitchen?[m.kitchen(at),m.lastMealDay(at),m.lastMeals(at)]:[]),
  ])
  assert(cap===240000n*10n**18n&&BigInt(totals.seed)<=cap&&link===a.MonetaryPolicy,'请核对发行上限和货币合约')
  assert(pool===a.BuybackTreasury&&free+held===BigInt(wei(npc)),'公共预算与任务预留不一致')
  const accounted=npc+liquidity+ops+strategy+market
  assert(BigInt(wei(accounted+unallocated))<=balance&&issued<=budget,'财政账目与合约资金不符')
  const v=c.VillageEconomy
  const village=v?await villageReport(v,at,npc,held):null
  const pools={}
  let total=0n
  for(let start=0;start<goodsIds.length;start+=6)await Promise.all(goodsIds.slice(start,start+6).map(async id=>{
    const [[stock,reserve],rule,cycle,decay]=await Promise.all([m.pools(id,at),m.terms(id,at),v?.seasonRule(id,at),v?.lastDecay(id,at)])
    assert(stock<=BigInt(Number.MAX_SAFE_INTEGER)&&reserve<=cap/10n**16n,'商品池数据超出可显示范围')
    // Use the opening balances of this round at the same block as the quote.
    // x and y match the sandbox pool format (units and SEED, respectively).
    pools[id]={stock:Number(stock),reserve:Number(reserve)/100,x:Number(rule[0]),y:Number(rule[1])/100,
      demand:Number(rule[2]),paused:rule[4],buys:String(rule[5]??0),sells:String(rule[6]??0)}
    if(cycle)pools[id].cycle={values:[...cycle[0],cycle[1]].map(Number),revision:String(cycle[2]),decay:String(decay)}
    total+=reserve
  }))
  assert(total===liquidity,'商品池明细与总账不一致')
  Object.assign(totals,{supplyCap:String(cap),receipts:totals.reserve,reserve:wei(npc),availableReserve:String(free),reservedRewards:String(held)})
  const [taxBps,rateBps,dayLimit,target,...weights]=params.map(Number)
  // Direct deposits and sub-cent dust stay in the contract until the next eligible close.
  return {owner,village,...(kitchen?{kitchen:kitchenArgs(kitchen),lastMealDay:Number(mealDay),lastMeals:Number(meals)}:{}),taxBps,rateBps,dayLimit,target,activityBps:Number(activity),unallocated:String(balance-BigInt(wei(accounted))),
    nextSlot:(Number(slot)+1)*21600,budget:Number(budget),issued:Number(issued),shares:weights,ops:wei(ops),market:wei(market),strategy:wei(strategy),
    liquidity:wei(liquidity),day:Number(lastDay),pools,pending:pending[0]?{amount:String(pending[0]),unlockAt:Number(pending[1]),purpose:displayPurpose(pending[2])}:null,timestamp}
}
export function poolDepth(p){
  const stock=BigInt(p.stock),reserve=BigInt(Math.round(p.reserve*100))
  const x=BigInt(p.x??0),y=BigInt(Math.round((p.y??0)*100))
  // The policy tests each side separately and strictly below 10%. Do not
  // round a balance just under the limit up to 10% on screen.
  const ratio=(n,d)=>d>0n?Number(n*10000n/d)/100+'%':'—'
  const shallow=stock*10n<x||reserve*10n<y
  const status=p.paused?'已暂停':shallow?'深度不足':!x||!y?'待核对':reserve>=y?'无缺口':'未暂停'
  return {stock:ratio(stock,x),reserve:ratio(reserve,y),status,shallow,
    surplus:x>0n&&stock>x,deficit:reserve<y}
}
export function poolPrices(s,row){
  const m=s.fiscal,id=row.id
  if(row.g!==1||row.collection!=='Farm'||!m?.pools[id])return null
  const price=side=>{
    try{return quote(m,id,side,1).total.toFixed(2)}catch{return '—'}
  }
  return {...m.pools[id],buy:price('buy'),sell:price('sell')}
}

// This child is discovered only from an authenticated MonetaryPolicy. Never take
// an admin transaction destination from an imported plan or a query parameter.
export const villageAbi=[
  'function demandRules() view returns(uint16 stockBps,uint16 volumeBps,uint64 revision)',
  'function setDemandRules(uint16 stockBps,uint16 volumeBps,uint64 revision)',
  'event DemandRulesChanged(uint16 stockBps,uint16 volumeBps,uint64 revision)',
  'function policy() view returns(address)',
  'function beerRules() view returns(uint16 wheat,uint16 satiety,uint16 stamina,uint32 cooldown,uint64 revision)',
  'function setBeerRules(uint16 wheat,uint16 satiety,uint16 stamina,uint32 cooldown,uint64 expected)',
  'function brewed() view returns(uint256)',
  'function drunk() view returns(uint256)',
  'event BeerRulesChanged(uint64 revision)',
  'event Brewed(address indexed player,uint256 units,uint256 wheat)',
  'event BeerDrunk(address indexed player,uint256 nextDrink)',
  'function foodConsumed(uint256 item) view returns(uint256)',
  'function staminaVersion() pure returns(uint8)',
  'function vitalityRules() view returns(uint32[48] values,uint64 revision)',
  'function satietyClock(address player) view returns(bool started,uint32 perHour,uint32 floor,uint32 recoveryBps,uint32 secondsPerPoint)',
  'function setVitalityRules(uint32[48] values,uint64 revision)',
  'event VitalityChanged(uint64 revision)',
  'event Rested(address indexed player,uint256 indexed house,bool sleeping)',
  'event Ate(address indexed player,uint256 indexed item,uint256 units)',
  'event Activity(address indexed player,uint8 action,uint256 stamina,uint256 satiety)',
  'function meal(uint8 id) view returns(uint16[4] units,uint16[4] buffs,uint32 secondsActive,uint16 markupBps,uint64 revision)',
  'function quoteMeal(uint8 id) view returns(uint256 costWei,uint256 priceWei)',
  'function setMeal(uint8 id,uint16[4] units,uint16[4] buffs,uint32 secondsActive,uint16 markupBps,uint64 revision)',
  'function mealsSold() view returns(uint256)',
  'function salesCents() view returns(uint256)',
  'function costCents() view returns(uint256)',
  'function seasonRule(uint256 id) view returns(uint16[4] factors,uint16 decay,uint64 revision)',
  'function setSeasonRule(uint256 id,uint16[4] factors,uint16 decay,uint64 revision)',
  'function season() view returns(uint8)',
  'function lastDecay(uint256 id) view returns(uint256)',
  'function budgets() view returns(uint256[3] balances,uint16[3] weights,uint64 revision)',
  'function setWeights(uint16[3] weights,uint64 revision)',
  'function observe() view returns(uint256 indexBps,uint256 samples,uint256 shadowLimit)',
  'event MealChanged(uint8 indexed id,uint64 revision)',
  'event SeasonChanged(uint256 indexed id,uint64 revision)',
  'event WeightsChanged(uint64 revision)',
  'event MealSold(address indexed player,uint8 indexed id,uint256 priceCents,uint256 costCents,uint64 until)',
  'event Spoiled(uint256 indexed id,uint256 units)',
  'event BudgetChanged(uint256 quests,uint256 livestock,uint256 eventsBalance)',
]
export const mealNames=['小麦面包','煎蛋','牛奶面包','莓果派','盛宴']
// The quote changes as the pool trades. Only sum the settled cents from
// MealSold and reconcile against all three counters at the snapshot block.
export function mealBreakdown(rows,v){
  if(!rows||rows.length!==mealNames.length)return null
  const sum=k=>rows.reduce((n,r)=>n+BigInt(r[k]),0n)
  if(String(sum('count'))!==v.count||wei(sum('sales'))!==v.sales||wei(sum('cost'))!==v.cost)return null
  return rows.map(({count,sales,cost})=>({count,sales:wei(sales),cost:wei(cost),profit:wei(BigInt(sales)-BigInt(cost))}))
}
export const budgetNames=['NPC 委托','活体回收','村庄活动']
export const seasonNames=['春','夏','秋','冬']
export const recipeNames=['小麦','鸡蛋','牛奶','草莓']
export const buffNames=['水壶与水桶减损','井水用量减少','首次浇水进度增加','驯服概率相对增加']
const integer=(v,min,max)=>{
  const n=Number(v)
  assert(/^\d+$/.test(String(v))&&Number.isSafeInteger(n)&&n>=min&&n<=max,'请填 '+min+'–'+max+' 的整数')
  return n
}
function tuple(values,length){
  assert(Array.isArray(values)&&values.length===length,'参数数量不完整')
  return Array.from(values)
}
export function mealArgs(id,values,revision){
  const a=tuple(values,10),units=a.slice(0,4).map(v=>integer(v,0,20))
  assert(units.some(Boolean),'每餐至少需要一种原料')
  const buffs=a.slice(4,8).map((v,i)=>integer(v,0,[5000,5000,1000,3000][i]))
  assert(buffs.some(Boolean),'每餐至少需要一种有效加成')
  return [integer(id,0,4),units,buffs,integer(a[8],60,86400),integer(a[9],0,5000),String(revision)]
}
export function seasonArgs(id,values,revision){
  assert(goodsIds.includes(Number(id)),'请核对商品编号')
  const a=tuple(values,5)
  return [Number(id),a.slice(0,4).map(v=>integer(v,8000,13000)),integer(a[4],0,500),String(revision)]
}
export function weightsArgs(values,revision){
  const weights=tuple(values,3).map(v=>integer(v,0,10000))
  assert(weights.reduce((a,b)=>a+b)===10000,'三项公共预算权重须合计 10,000 基点')
  return [weights,String(revision)]
}
export function demandArgs(values,revision){
  assert(/^\d+$/.test(String(revision))&&BigInt(revision)>0n&&BigInt(revision)<2n**64n,'请刷新村庄需求版本。')
  return [...checkedDemand(values),String(revision)]
}
export async function readDemand(v,at){
  if(!v.demandRules)return null
  let result
  try{result=await v.demandRules(at)}
  catch(e){
    if((e.code==='CALL_EXCEPTION'&&e.data==='0x')||(e.code==='BAD_DATA'&&e.value==='0x'))return null
    throw e
  }
  const args=demandArgs(tuple(result,3).slice(0,2),result[2])
  return {values:args.slice(0,2),revision:args[2]}
}
export function beerArgs(values,revision){
  assert(/^\d+$/.test(String(revision))&&BigInt(revision)<2n**64n,'请刷新酒馆酿造版本。')
  return [...checkedBeer(values),String(revision)]
}
export async function readBeer(v,at){
  if(!v.beerRules)return null
  let rules
  try{rules=await v.beerRules(at)}
  catch(e){
    if((e.code==='CALL_EXCEPTION'&&e.data==='0x')||(e.code==='BAD_DATA'&&e.value==='0x'))return null
    throw e
  }
  const args=beerArgs(tuple(rules,5).slice(0,4),rules[4])
  const [brewed,drunk]=await Promise.all([v.brewed(at),v.drunk(at)])
  assert(brewed>=drunk&&drunk>=0n,'饮用杯数超过酿造杯数，请检查合约。')
  return {values:args.slice(0,4),revision:args[4],brewed:String(brewed),drunk:String(drunk)}
}
export function vitalityArgs(values,revision){
  assert(/^\d+$/.test(String(revision))&&BigInt(revision)<2n**64n,'请刷新人物状态版本。')
  return [checkedVitality(values),String(revision)]
}
// Older village contracts have no getter. Only an empty result or an empty
// selector revert indicates an unsupported interface. Other errors must surface.
export async function readVitality(v,at){
  if(!v.staminaVersion||!v.vitalityRules)return null
  try{ if(await v.staminaVersion(at)!==5n)return null }
  catch(e){
    if((e.code==='CALL_EXCEPTION'&&e.data==='0x')||(e.code==='BAD_DATA'&&e.value==='0x'))return null
    throw e
  }
  const result=await v.vitalityRules(at)
  const [values,revision]=vitalityArgs(result[0],result[1])
  // Keep personal consumption separate from transfers, supply burns and
  // paid meals. This matches the same pinned block as the rules.
  const consumed=await Promise.all(foodIds.map(async id=>String(await v.foodConsumed(id,at))))
  return {values,revision,consumed}
}
export async function villageReport(v,at,npc,held){
  const [[balances,weights,revision],season,[index,samples,shadow],count,sales,cost,vitality,beer,demandRules]=await Promise.all([
    v.budgets(at),v.season(at),v.observe(at),v.mealsSold(at),v.salesCents(at),v.costCents(at),readVitality(v,at),readBeer(v,at),readDemand(v,at),
  ])
  assert(balances.reduce((a,b)=>a+b)===npc&&BigInt(wei(balances[0]))>=held,'公共预算分账或委托预留不符')
  assert(sales>=cost,'酒馆收入低于记账成本')
  const menu=await Promise.all(mealNames.map(async (_,id)=>{
    const [units,buffs,seconds,margin,rev]=await v.meal(id,at)
    let quote=null
    try{
      const [costWei,priceWei]=await v.quoteMeal(id,at)
      if(priceWei>0n)quote=[String(costWei),String(priceWei)]
    }catch(err){
      // A recipe may be temporarily unavailable. Do not mask an RPC outage.
      if(err.code!=='CALL_EXCEPTION')throw err
    }
    return {values:mealArgs(id,[...units,...buffs,seconds,margin],rev).slice(1,-1).flat(),revision:String(rev),quote}
  }))
  const cpi=samples===7n&&index>0n?{index:String(index),shadow:String(shadow)}:null
  return {vitality,beer,demandRules,balances:Array.from(balances,wei),weights:weightsArgs(weights,revision)[0],revision:String(revision),
    season:Number(season),cpi,samples:String(samples),count:String(count),sales:wei(sales),cost:wei(cost),profit:wei(sales-cost),menu}
}
// Daily velocity uses only paid official sales. Gifts, player listings and
// buybacks cannot trigger a restock. No initial estimate with no sales.
export function coverage(rows,sold,days){
  assert(Number.isInteger(days)&&days>=1&&days<=7,'库存统计周期异常')
  const items=[]
  for(const r of rows){
    if(r.g!==1||!((r.collection==='Farm'&&[3,5].includes(Math.floor(Number(r.id)/1000)))||r.collection==='Items'))continue
    const held=BigInt(r.inventory[r.id]??0),listed=BigInt(r.listed[r.id]??0),units=BigInt(sold[r.key]??0)
    assert(held>=listed&&listed>=0n&&units>=0n,'库存统计异常')
    const d=BigInt(days),target=(units*14n+d-1n)/d,low=listed*d<units*7n||listed===0n
    const next=low&&target>listed?(target<held?target:held):listed
    items.push({r,held,listed,units,low,next,days:units?String(listed*d*10n/units/10n)+'.'+String(listed*d*10n/units%10n):'—'})
  }
  return items.sort((a,b)=>Number(b.low)-Number(a.low))
}
