import {getAddress, ZeroAddress, decodeBytes32String, encodeBytes32String, parseUnits} from './ethers.min.js'
import {createMarket, goodsIds, quote} from '../play/monetary.mjs?v=b550f1862366'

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
    assert(/^\d+$/.test(String(v))&&n>=(i?1:0)&&n<=(i?100:1000),
      i?'每份餐点各需 1–100 份原料，请填写整数':'每日餐数上限为 0–1,000，请填写整数')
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
  return {...market,kitchen:market.kitchen??[3,2,1,1],activityBps:0,liquidity:wei(Object.values(market.pools).reduce((a,p)=>a+p.reserve*100,0)),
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
  const pools={}
  let total=0n
  for(let start=0;start<goodsIds.length;start+=6)await Promise.all(goodsIds.slice(start,start+6).map(async id=>{
    const [[stock,reserve],rule]=await Promise.all([m.pools(id,at),m.terms(id,at)])
    assert(stock<=BigInt(Number.MAX_SAFE_INTEGER)&&reserve<=cap/10n**16n,'商品池数据超出可显示范围')
    pools[id]={stock:Number(stock),reserve:Number(reserve)/100,demand:Number(rule[2]),paused:rule[4]}
    total+=reserve
  }))
  assert(total===liquidity,'商品池明细与总账不一致')
  Object.assign(totals,{supplyCap:String(cap),receipts:totals.reserve,reserve:wei(npc),availableReserve:String(free),reservedRewards:String(held)})
  const [taxBps,rateBps,dayLimit,target,...weights]=params.map(Number)
  // Direct deposits and sub-cent dust stay in the contract until the next eligible close.
  return {owner,...(kitchen?{kitchen:kitchenArgs(kitchen),lastMealDay:Number(mealDay),lastMeals:Number(meals)}:{}),taxBps,rateBps,dayLimit,target,activityBps:Number(activity),unallocated:String(balance-BigInt(wei(accounted))),
    nextSlot:(Number(slot)+1)*21600,budget:Number(budget),issued:Number(issued),shares:weights,ops:wei(ops),market:wei(market),strategy:wei(strategy),
    liquidity:wei(liquidity),day:Number(lastDay),pools,pending:pending[0]?{amount:String(pending[0]),unlockAt:Number(pending[1]),purpose:displayPurpose(pending[2])}:null,timestamp}
}
export function poolPrices(s,row){
  const m=s.fiscal,id=row.id
  if(row.g!==1||row.collection!=='Farm'||!m?.pools[id])return null
  const price=side=>{
    try{return quote(m,id,side,1).total.toFixed(2)}catch{return '—'}
  }
  return {...m.pools[id],buy:price('buy'),sell:price('sell')}
}
