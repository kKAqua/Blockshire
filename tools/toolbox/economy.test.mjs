import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allocate,consumption,economy,issuance,priceIndex,quote,withdrawable,kitchenForecast} from './economy.mjs'

// Demonstration fixtures only. No launch parameters are selected by these tests.
const pool = {stock:1000,reserve:4000,taxBps:100}
const shares = [3500,2000,1500,2000,1000]
const policy = {cap:160000,supply:32000,rateBps:10,activityBps:10000,cpiBps:2500,dayLimit:200}
const config = {...pool,...policy,shares,market:0,unallocated:0,usdc:0,day:17,delay:2}

test('quotes use exact integer settlement, one tax and the full reserve curve',()=>{
  assert.deepEqual(quote(pool,'sell',100),{
    side:'sell',quantity:100n,gross:363n,tax:4n,total:359n,stockAfter:1100n,reserveAfter:3637n
  })
  assert.deepEqual(quote(pool,'buy','100'),{
    side:'buy',quantity:100n,gross:445n,tax:5n,total:450n,stockAfter:900n,reserveAfter:4445n
  })
  assert.equal(quote({...pool,taxBps:0},'sell',100).total,363n)
  const max = 2n**128n-1n
  assert.throws(()=>quote({...pool,reserve:max},'buy',1))
  assert.throws(()=>quote({...pool,stock:max},'sell',1))
  assert.throws(()=>quote({...pool,reserve:1001},'sell',1))
  assert.throws(()=>quote(pool,'buy',1000))
  assert.throws(()=>quote(pool,'invalid',1))
  for (const n of [-1,0,1.2,true,null,'1e3',' 2','+2',2**53]) assert.throws(()=>quote(pool,'sell',n))
})

test('rounding never lowers K and a round trip cannot generate money',()=>{
  for (const taxBps of [0,1,100,999]) {
    for (let q=1n;q<970n;q+=7n) {
      for (const side of ['buy','sell']) {
        const a = quote({...pool,taxBps},side,q)
        assert.ok(a.stockAfter*a.reserveAfter >= 4000000n)
        const b = quote({stock:a.stockAfter,reserve:a.reserveAfter,taxBps},side==='sell'?'buy':'sell',q)
        assert.ok(b.reserveAfter >= 4000n)
        assert.ok(side==='buy'?b.total<=a.total:b.total>=a.total)
      }
    }
  }
})

test('slippage, stale state and insufficient funds abort atomically',()=>{
  const ledger = economy(config)
  for (const side of ['buy','sell']) {
    const q = ledger.preview(side,100), before = ledger.snapshot()
    assert.throws(()=>ledger.trade(q,q.total+(side==='buy'?-1n:1n)),/Slippage/)
    assert.equal(ledger.snapshot(),before)
    const state = ledger.trade({...q,total:0n},q.total)
    assert.throws(()=>ledger.trade(q,q.total),/Stale/)
    assert.equal(state.reserve,q.reserveAfter)
    assert.equal(state.unallocated,before.unallocated+q.tax)
    assert.equal(state.outside,before.outside+(side==='buy'?-q.total:q.total))
  }
  const x = economy({...config,supply:4000}), before = x.snapshot()
  assert.throws(()=>x.trade(x.preview('buy',1),1000))
  assert.equal(x.snapshot(),before)
})

test('one budget preserves dust, NPC reservations, strategic savings and pool balances',()=>{
  const max = 2n**256n-1n
  assert.equal(withdrawable(max,1,max),0n)
  assert.equal(withdrawable(1000,150,750),100n)
  assert.equal(withdrawable(1000,1500,0),0n)
  assert.equal(withdrawable(1000,250,800),0n)
  const a = allocate(10001,shares)
  assert.deepEqual(a,{market:3500n,npc:2000n,savings:1500n,ops:2000n,burn:1000n,unallocated:1n})
  assert.throws(()=>allocate(1,[1,2,3,4,5]))
  assert.throws(()=>allocate(1,[10000,0,0,0]))
  const x = economy(config)
  x.receive('USDC',1000000)
  x.receive('SEED',10001)
  const before = x.distribute()
  assert.equal(before.usdc,1000000n)
  assert.equal(before.supply,31000n)
  assert.equal(before.reserve,4000n)
  x.reserveReward(2000)
  assert.throws(()=>x.reserveReward(1))
  for (const bucket of ['savings','market','npc','locked','reserve','stock','outside','supply']) {
    assert.throws(()=>x.withdraw(bucket,1))
  }
  assert.throws(()=>x.fundMarket(3501))
  assert.equal(x.fundMarket(3500).reserve,7500n)
  assert.equal(x.payReward(2000).locked,0n)
  assert.throws(()=>x.payReward(1))
  x.queueSavings(100)
  x.advance(18,0,10000)
  assert.throws(()=>x.withdraw('queued',100))
  x.advance(19,0,10000)
  assert.equal(x.withdraw('queued',100).queued,0n)
  assert.throws(()=>x.withdraw('queued',100))
  assert.equal(x.withdraw('ops',2000).ops,0n)
  assert.equal(x.withdraw('usdc',1000000).usdc,0n)
  assert.equal(x.snapshot().supply,31000n)
})

test('daily headroom does not accumulate and the shadow signal never sets actual issuance',()=>{
  assert.deepEqual(issuance(policy),{room:128000n,mint:128n,shadowMint:200n,factorBps:20000n})
  assert.deepEqual(issuance({...policy,cpiBps:null}),{room:128000n,mint:128n,shadowMint:null,factorBps:null})
  assert.equal(issuance({...policy,activityBps:5000}).mint,64n)
  assert.equal(issuance({...policy,dayLimit:1}).mint,1n)
  assert.throws(()=>issuance({...policy,activityBps:10001}))
  assert.throws(()=>issuance({...policy,supply:160001}))
  const x = economy(config)
  assert.equal(x.advance(300,10000,2500).mint,128n)
  assert.equal(x.snapshot().reserve,4128n)
  assert.throws(()=>x.advance(300,10000,10000))
  assert.throws(()=>x.advance(299,10000,10000))
  assert.equal(x.advance(301,0,10000).mint,0n)
  const y = economy({...config,cap:32000,rateBps:10000})
  assert.equal(y.advance(18,10000,10000).mint,0n)
  y.receive('SEED',1000)
  assert.equal(y.distribute().supply,31900n)
  assert.equal(y.advance(19,10000,2500).mint,100n)
  assert.equal(y.snapshot().supply,32000n)
})

test('incomplete observations disable the index, village consumption retains physical stock',()=>{
  const a = {weightBps:6000,price:11,basePrice:10}
  const b = {weightBps:4000,price:8,basePrice:10}
  assert.equal(priceIndex([a,b]),9800n)
  assert.equal(priceIndex([a,{...b,price:null}]),null)
  assert.equal(priceIndex([a,{...b,basePrice:0}]),null)
  assert.equal(priceIndex([a,b,{weightBps:0}]),9800n)
  assert.equal(priceIndex([{weightBps:10000,price:2n**128n-1n,basePrice:1}]),10000n*(2n**128n-1n))
  assert.throws(()=>priceIndex([a]))
  const demand = {stock:10,inventoryFloor:1,population:4,perPersonBps:5000,seasonBps:15000}
  assert.equal(consumption(demand),3n)
  assert.equal(consumption({...demand,stock:2}),1n)
  assert.equal(consumption({...demand,stock:1}),0n)
  assert.throws(()=>consumption({...demand,inventoryFloor:0}))
})

test('tavern uses only complete meals and only excess units within the daily and farm limits',()=>{
  const terms=[3,2,1,1]
  assert.deepEqual(kitchenForecast(terms,13,[12,5,7]),{meals:3n,used:[6n,3n,3n]})
  assert.deepEqual(kitchenForecast(terms,13,[5,5,7]),{meals:2n,used:[4n,2n,2n]})
  assert.equal(kitchenForecast(terms,1,[12,5,7]).meals,1n)
  assert.equal(kitchenForecast(terms,13,[12,5,0]).meals,0n)
  assert.equal(kitchenForecast([0,2,1,1],13,[12,5,7]).meals,0n)
  assert.deepEqual(kitchenForecast([3,2,1,0],13,[12,5,0]),{meals:3n,used:[6n,3n,0n]})
  assert.deepEqual(kitchenForecast([3,2,1,0],13,[12,5,2]),{meals:3n,used:[6n,3n,2n]})
  assert.deepEqual(kitchenForecast([3,2,1,0],13,[12,5,8]),{meals:3n,used:[6n,3n,3n]})
  for(const bad of [[3,2,0,1],[3,2,1,-1],[3,1,101,1],[3,2,1],[1001,2,1,1]])
    assert.throws(()=>kitchenForecast(bad,13,[12,5,7]))
})

import {tavernGoods,villageDefaults,menuQuote,villageForecast} from './economy.mjs'
import {createMarket,defaultPlan,goodsIds,mealQuote} from '../../frontend/ver-004/game/monetary.mjs'
test('all 27 season presets, 3 public accounts, 5 meal quotes and margins agree with practice',()=>{
  const defaults=defaultPlan(),m=createMarket(null)
  const v=villageDefaults(goodsIds)
  for(const key of ['budget','menu','seasonRules','demandRules','kitchen'])assert.deepEqual(v[key],defaults[key])
  const pools=Object.fromEntries(tavernGoods.map(id=>{
    const p=m.pools[id]
    return [id,{stock:p.stock,reserve:p.reserve*100,opening:p.x}]
  }))
  for(const [id,row] of v.menu.entries()){
    const q=menuQuote(row,pools),game=mealQuote(m,id,1)
    assert.equal(Number(q.cost)/100,game.cost)
    assert.equal(Number(q.price)/100,game.price)
    assert.equal(q.profit,q.price-q.cost)
  }
  assert.equal(menuQuote(v.menu[4],pools).price,3641n)
  pools[4000].stock=800
  assert.equal(menuQuote(v.menu[0],pools),null)
  assert.ok(menuQuote(v.menu[1],pools))
})
test('season preview applies kitchen first, then demand and only spoils surplus',()=>{
  const base={stock:2000,opening:1600,kitchen:6,perPerson:600,season:10000,decay:100}
  assert.deepEqual(villageForecast(base),{used:78n,spoiled:3n})
  assert.deepEqual(villageForecast({...base,stock:1612}),{used:6n,spoiled:0n})
  assert.deepEqual(villageForecast({...base,stock:1400}),{used:0n,spoiled:0n})
  assert.deepEqual(villageForecast({...base,season:12500}),{used:97n,spoiled:2n})
})

import {treasuryForecast} from './economy.mjs'
test('treasury preview respects sub-account ceilings, preserves cents and returns overflow to market',()=>{
  const {shares,budget}=defaultPlan()
  const a=treasuryForecast(1000000,shares,budget)
  assert.deepEqual(a.topups,[0n,0n,0n])
  assert.equal(a.market,850000n)
  const b=treasuryForecast(1000000,shares,budget,[0,0,0],499999)
  assert.deepEqual(b.topups,[60000n,30000n,10000n])
  assert.equal(b.savings,1n)
  assert.equal(b.npc,100000n)
  assert.equal(b.overflow,49999n)
  for(const amount of [0n,1n,131n,1000000n]){
    const v=treasuryForecast(amount,shares,budget,[100000,29000,19999])
    assert.equal(v.market+v.npc+v.savings+v.ops+v.burn+v.unallocated,amount)
  }
  assert.throws(()=>treasuryForecast(1000,shares,[1000,2000,3000]))
})
