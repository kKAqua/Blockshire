// Executable policy model only. No storage, wallet, network or mint authority.
// Quantities and SEED are whole units. USDC is counted separately in micro-USDC.
const BPS = 10_000n
const MAX = 2n**128n-1n
const shares = ['market', 'npc', 'savings', 'ops', 'burn']
const check = (ok, reason) => { if (!ok) throw new RangeError(reason) }
const uint = value => integer(value,MAX)
const wide = value => integer(value,2n**256n-1n)
function integer(value,max) {
  if (typeof value === 'number') check(Number.isSafeInteger(value), 'Unsafe integer')
  else if (typeof value === 'string') check(/^\d+$/.test(value), 'Invalid digits')
  else check(typeof value === 'bigint', 'Integer required')
  const n = BigInt(value)
  check(n >= 0n && n <= max, 'Integer out of range')
  return n
}
function positive(value) {
  const n = uint(value)
  check(n > 0n, 'Positive amount required')
  return n
}
function bps(value) {
  const n = uint(value)
  check(n <= BPS, 'Rate above 100%')
  return n
}
const ceil = (n, d) => (n+d-1n)/d
function sqrt(n) {
  let a = n, b = (n+1n)/2n
  while (b < a) { a = b; b = (a+n/a)/2n }
  return a
}

// Both directions use the player's perspective. The tax never enters the pool.
export function quote({stock,reserve,taxBps}, side, quantity) {
  const x = positive(stock), y = positive(reserve), q = positive(quantity)
  const t = bps(taxBps), buy = side === 'buy'
  check(t < BPS && (buy || side === 'sell'), 'Invalid terms')
  check(!buy || q < x, 'Keep nonzero stock')
  const stockAfter = uint(buy ? x-q : x+q)
  const gross = buy ? ceil(y*q,stockAfter) : y*q/stockAfter
  const tax = ceil(gross*t,BPS)
  const total = buy ? gross+tax : gross-tax
  check(total > 0n, 'Zero net payment')
  return {
    side,quantity:q,gross,tax,total,stockAfter,
    reserveAfter:uint(buy ? y+gross : y-gross)
  }
}

export function allocate(income, weights) {
  const amount = uint(income)
  check(Array.isArray(weights) && weights.length === shares.length, 'Five shares required')
  const rates = Array.from(weights,bps)
  check(rates.reduce((a,b)=>a+b) === BPS, 'Budget must total 100%')
  const out = {unallocated:amount}
  shares.forEach((name,i)=>{
    out[name] = amount*rates[i]/BPS
    out.unallocated -= out[name]
  })
  return out
}

// One UTC day. Shadow output is a separate counterfactual, never a transfer.
export function issuance({cap,supply,rateBps,activityBps,cpiBps,dayLimit}) {
  const room = positive(cap)-uint(supply), limit = uint(dayLimit)
  check(room >= 0n, 'Supply exceeds cap')
  const numerator = room*bps(rateBps)*bps(activityBps)
  const bound = limit < room ? limit : room
  const constrain = amount => amount < bound ? amount : bound
  const mint = constrain(numerator / (BPS*BPS))
  const cpi = wide(cpiBps ?? 0n)
  if (!cpi) return {room,mint,shadowMint:null,factorBps:null}
  const factorBps = sqrt(BPS**3n / cpi)
  const shadowMint = constrain(numerator * factorBps / (BPS**3n))
  return {room,mint,shadowMint,factorBps}
}

// Pass comparable, completed-period prices in identical fixed-point units.
// Never reweight remaining goods when one observation is missing.
export function priceIndex(basket) {
  let total = 0n, index = 0n, missing = false
  for (const item of basket) {
    const weight = bps(item.weightBps)
    if (!weight) continue
    const price = uint(item.price ?? 0n), base = uint(item.basePrice ?? 0n)
    total += weight
    if (!price || !base) missing = true
    else index += weight*price/base
  }
  check(total === BPS, 'Basket must total 100%')
  return missing || !index ? null : wide(index)
}

// Simulate the kitchen before village use. Never consume the opening inventory.
export function kitchenForecast(kitchen,activeFarms,available){
  check(Array.isArray(kitchen)&&kitchen.length===4&&Array.isArray(available)&&available.length===3,'Invalid kitchen shape')
  const [cap,...recipe]=Array.from(kitchen,uint)
  check(cap<=1000n&&recipe.every((v,i)=>v>=(i===2?0n:1n)&&v<=100n),'Invalid kitchen terms')
  const surplus=Array.from(available,uint)
  const meals=[cap,uint(activeFarms),...recipe.map((q,i)=>q?surplus[i]/q:cap)].reduce((a,b)=>a<b?a:b)
  const used=recipe.map(q=>meals*q)
  if(recipe[2]===0n)used[2]=surplus[2]<meals?surplus[2]:meals
  return {meals,used}
}

// One village consumption period. Used only on public commodity inventory.
export function consumption({stock,inventoryFloor,population,perPersonBps,seasonBps}) {
  const available = uint(stock)-positive(inventoryFloor)
  const factors = [population,perPersonBps,seasonBps].map(uint)
  check(factors.every(x=>x<2n**64n), 'Demand outside uint64')
  const wanted = factors.reduce((a,b)=>a*b)/(BPS*BPS)
  return available <= 0n ? 0n : wanted < available ? wanted : available
}

// Amounts reserved for different obligations must not overlap.
export function withdrawable(balance,committed,reserved) {
  const available = wide(balance)-wide(committed)-wide(reserved)
  return available > 0n ? available : 0n
}

// One-market scenario. "outside" aggregates all holders outside this pool and
// treasury. The scenario owns a single global issuance budget; do not add the
// results of independent scenarios together. No wallet permissions are modeled.
export function economy(config) {
  const cap = positive(config.cap), rateBps = bps(config.rateBps)
  const dayLimit = uint(config.dayLimit), delay = positive(config.delay)
  const budget = Array.from(config.shares,bps)
  allocate(0n,budget)
  let s
  function update(patch) {
    const next = {...s,...patch,revision:(s?.revision ?? -1n)+1n}
    for (const amount of Object.values(next)) uint(amount)
    const held = next.reserve + next.npc + next.ops + next.unallocated +
      next.savings + next.queued + next.market
    check(held + next.outside === next.supply && next.supply <= cap, 'SEED imbalance')
    check(next.reserve && next.stock && next.locked <= next.npc, 'Reserves impaired')
    s = Object.freeze(next)
    return s
  }
  const supply = uint(config.supply), reserve = positive(config.reserve)
  const unallocated = uint(config.unallocated), market = uint(config.market)
  const taxBps = bps(config.taxBps)
  check(taxBps < BPS, 'Invalid tax')
  update({
    day:uint(config.day),stock:positive(config.stock),reserve,taxBps,supply,
    outside:supply-reserve-unallocated-market,usdc:uint(config.usdc),unallocated,market,
    npc:0n,locked:0n,savings:0n,queued:0n,readyDay:0n,ops:0n
  })
  return {
    snapshot:()=>s,
    preview:(side,q)=>({...quote(s,side,q),revision:s.revision}),
    // "limit" is the minimum received on sale, maximum spent on purchase.
    trade({revision,side,quantity},limit) {
      check(uint(revision) === s.revision, 'Stale quote')
      const result = quote(s,side,quantity)
      const buy = side === 'buy'
      check(buy ? result.total <= uint(limit) : result.total >= uint(limit), 'Slippage')
      return update({stock:result.stockAfter,reserve:result.reserveAfter,
        outside:s.outside+(buy ? -result.total : result.total),
        unallocated:s.unallocated+result.tax})
    },
    receive(currency,value) {
      const n = positive(value)
      if (currency === 'USDC') return update({usdc:s.usdc+n})
      check(currency === 'SEED','Unknown currency')
      return update({unallocated:s.unallocated+n,outside:s.outside-n})
    },
    distribute() {
      const a = allocate(s.unallocated,budget)
      return update({unallocated:a.unallocated,market:s.market+a.market,npc:s.npc+a.npc,
        savings:s.savings+a.savings,ops:s.ops+a.ops,supply:s.supply-a.burn})
    },
    fundMarket(value) {
      const n = positive(value)
      return update({market:s.market-n,reserve:s.reserve+n})
    },
    reserveReward(value) {
      return update({locked:s.locked+positive(value)})
    },
    payReward(value) {
      const n = positive(value)
      return update({npc:s.npc-n,locked:s.locked-n,outside:s.outside+n})
    },
    queueSavings(value) {
      const n = positive(value)
      check(!s.queued, 'Already queued')
      return update({savings:s.savings-n,queued:n,readyDay:s.day+delay})
    },
    withdraw(bucket,value) {
      const n = positive(value)
      if (bucket === 'usdc') return update({usdc:s.usdc-n})
      if (bucket === 'queued') check(s.day>=s.readyDay && n===s.queued, 'Not ready')
      else check(bucket==='ops' || bucket==='unallocated', 'Protected funds')
      return update({[bucket]:s[bucket]-n,outside:s.outside+n})
    },
    // Advance to a new UTC boundary, once. Missed windows expire. Use only
    // current headroom and the last completed activity window, never a backlog.
    advance(day,activityBps,cpiBps) {
      const d = uint(day)
      check(d>s.day, 'Day already settled')
      const signal = issuance({cap,rateBps,dayLimit,supply:s.supply,activityBps,cpiBps})
      update({day:d,supply:s.supply+signal.mint,reserve:s.reserve+signal.mint})
      return signal
    }
  }
}

// Toolbox pages and the practice game ship independently. Check these presets
// against the playable client in economy.test.mjs on every release.
export const tavernGoods=[4000,6000,6001,4006]
export const mealTitles=['小麦面包','煎蛋','牛奶面包','莓果派','盛宴']
export function villageDefaults(ids){
  const factors=id=>{
    if([4000,4004].includes(id))return [10500,8500,11000,12000,20]
    if([4006,4008,4009,4010,4012,4013].includes(id))return [10000,12500,10000,8000,200]
    if(id<6000)return [10500,10000,10500,9500,100]
    if([6000,6004].includes(id))return [10000,9000,10000,12000,80]
    if([6001,6007,6009,6010].includes(id))return [10000,10500,10000,12000,300]
    if([6002,6008].includes(id))return [8500,8000,10500,13000,0]
    return [10000,10000,10000,10000,0]
  }
  return {demandRules:[100,100],kitchen:[3,2,1,0],budget:[6000,3000,1000],seasonRules:Object.fromEntries(ids.map(id=>[id,factors(id)])),
    menu:[
      [[1,0,0,0],[2000,0,0,0],3600,1000],
      [[0,1,0,0],[0,3000,0,0],7200,1000],
      [[1,0,1,0],[0,0,800,0],21600,1000],
      [[1,0,0,1],[0,0,0,2500],10800,1000],
      [[3,1,0,1],[2000,3000,800,2500],10800,1000],
    ]}
}
// One player order at current reserves, all money in hundredths of SEED.
// Return no quote rather than sell below half the opening inventory.
export function menuQuote([units,,seconds,markup],pools){
  check(units.length===4&&units.some(Boolean)&&units.every(n=>uint(n)<=20n)&&
    uint(seconds)>=60n&&uint(seconds)<=86400n&&uint(markup)<=5000n,'请检查配方、时长和加价。')
  let cost=0n
  for(const [i,n] of units.entries()){
    if(!n)continue
    const p=pools[tavernGoods[i]]
    if(!p||uint(p.stock)<=uint(n)||2n*(uint(p.stock)-uint(n))<positive(p.opening))return null
    cost+=quote({...p,taxBps:0},'buy',n).gross
  }
  const profit=ceil(cost*uint(markup),BPS)
  return {cost,profit,price:cost+profit}
}
export function villageForecast({stock,opening,kitchen,perPerson,season,decay}){
  const surplus=uint(stock)-positive(opening)-uint(kitchen)
  const demand=13n*uint(perPerson)*uint(season)/1000000n
  const used=surplus<=0n?0n:surplus<demand?surplus:demand
  return {used,spoiled:surplus>used?(surplus-used)*bps(decay)/BPS:0n}
}

// Single-close preview in cents. Show assigned balances, not the uncapped
// percentage split. Overflow within a public bucket goes back to the market.
export function treasuryForecast(receipts,shares,weights,balances=[140000,40000,20000],strategy=150000){
  const a=allocate(receipts,shares)
  check(weights.length===3&&weights.map(bps).reduce((sum,n)=>sum+n)===BPS,'Invalid public shares')
  const topups=[140000n,40000n,20000n].map((cap,i)=>{
    const space=cap-uint(balances[i])
    check(space>=0n,'Public balance above cap')
    const part=a.npc*bps(weights[i])/BPS
    return part<space?part:space
  })
  const publicTotal=topups.reduce((sum,n)=>sum+n)
  const room=500000n-uint(strategy)
  check(room>=0n,'Strategic balance above cap')
  const savings=a.savings<room?a.savings:room
  const overflow=a.npc-publicTotal+a.savings-savings
  return {...a,npc:publicTotal,savings,market:a.market+overflow,topups,overflow}
}

// The admin and the two previews use the same integer thresholds. Neither
// state changes existing deliveries nor clears a previous manual pause.
export function checkedDemand(values){
  check(Array.isArray(values)&&values.length===2,'请填写两项村庄需求参数。')
  return Array.from(values,(v,i)=>{
    const n=Number(v),max=i?1000:5000
    check(['number','string','bigint'].includes(typeof v)&&/^\d+$/.test(String(v))&&
      Number.isSafeInteger(n)&&n<=max,'请填写 0–'+max+' 之间的整数基点。')
    return n
  })
}
export function demandForecast(id,{stock,x,buys=0,sells=0},values){
  const [stockBps,volumeBps]=checkedDemand(values).map(BigInt)
  const eligible=[4000,4001,4002,4004,6000,6001].includes(Number(id))
  const opening=positive(x),b=uint(buys),s=uint(sells),total=b+s
  const trigger=eligible&&stockBps>0n?opening+ceil(opening*stockBps,BPS):null
  const minimum=ceil(opening*volumeBps,BPS)
  const twoWay=(b<s?b:s)*100n>total*30n
  return {eligible,trigger,hold:trigger!==null&&uint(stock)>=trigger,minimum,total,twoWay,
    alert:twoWay&&total>=minimum}
}
