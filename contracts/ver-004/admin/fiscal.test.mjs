import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseEther} from 'ethers'
import {demoFiscal,policyArgs,paymentArgs,readFiscal,poolPrices,kitchenArgs} from './fiscal.mjs'
const seed=x=>parseEther(String(x))
const addr='0x'+'44'.repeat(20)
test('all 27 opening pools reconcile, with distinct buy and sell totals after tax',()=>{
  const fiscal=demoFiscal(),row={collection:'Farm',g:1,id:4000}
  assert.deepEqual(fiscal.kitchen,[3,2,1,1])
  assert.equal(Object.keys(fiscal.pools).length,27)
  assert.equal(fiscal.liquidity,String(seed(73000)))
  const preview=poolPrices({fiscal},row)
  assert.equal(preview.stock,1600)
  assert.equal(preview.sell,'3.95')
  assert.equal(preview.buy,'4.06')
  assert.equal(poolPrices({fiscal},{...row,g:2}),null)
  assert.equal(poolPrices({fiscal},{...row,id:3000}),null)
})
test('treasury requests are cent exact, purpose tagged and bounded by the displayed account',()=>{
  const [to,value,purpose]=paymentArgs(addr,'0.01','运营',seed(500))
  assert.equal(to,addr)
  assert.equal(value,String(seed(0.01)))
  assert.equal(purpose.length,66)
  assert.equal(paymentArgs(null,'300.00','增补商品池',seed(300)).length,2)
  for(const amount of ['0','-1','0.009','1e2','500.01'])
    assert.throws(()=>paymentArgs(addr,amount,'运营',seed(500)))
  for(const reason of ['','  ','长'.repeat(11)])assert.throws(()=>paymentArgs(addr,'10',reason,seed(500)))
  const values={taxBps:'100',rateBps:'75',dayLimit:'1000',target:'13',share0:'7500',share1:'1000',share2:'500',share3:'500',share4:'500'}
  assert.deepEqual(policyArgs(values),[100,75,1000,13,[7500,1000,500,500,500]])
  for(const change of [{target:0},{share2:501},{taxBps:10000},{rateBps:-1},{dayLimit:240001},{share3:'0.1'}])
    assert.throws(()=>policyArgs({...values,...change}))
})
test('chain snapshot reconciles SEED against pool inventory at one pinned block and rejects a broken ledger',async()=>{
  const at={blockTag:31},market=demoFiscal()
  const pin=value=>(...args)=>{assert.equal(args.at(-1),at);return typeof value==='function'?value(args[0]):value}
  const a={MonetaryPolicy:addr,BuybackTreasury:'pool'}
  const c={Seed:{MAX_SUPPLY:pin(seed(240000)),availableReserve:pin(seed(1964)),reservePool:pin('pool'),monetary:pin(addr),balanceOf:pin(seed(77000))},
    NpcBoard:{reservedRewards:pin(seed(36))},MonetaryPolicy:{
      npc:pin(200000n),liquidity:pin(7300000n),ops:pin(50000n),market:pin(0n),strategy:pin(150000n),
      lastDay:pin(101n),pendingReserve:pin([0n,0n,'']),owner:pin(addr),unallocated:pin(0n),activityBps:pin(0n),
      kitchen:pin([5n,3n,2n,1n]),lastMealDay:pin(100n),lastMeals:pin(2n),
      lastSlot:pin(405n),dailyBudget:pin(100n),issuedToday:pin(9n),
      taxBps:pin(100n),rateBps:pin(75n),dayLimit:pin(1000n),target:addr,getFunction(k){return k==='target'?pin(13n):this[k]},shares:pin(i=>BigInt(market.shares[i])),
      pools:pin(i=>[BigInt(market.pools[i].stock),BigInt(market.pools[i].reserve*100)]),terms:pin(i=>[0n,0n,BigInt(market.pools[i].demand),0n,false]),
    }}
  const totals={seed:String(seed(77000)),reserve:String(seed(121))}
  const snapshot=await readFiscal(c,a,at,totals,101)
  assert.equal(snapshot.liquidity,String(seed(73000)))
  assert.deepEqual([snapshot.nextSlot,snapshot.budget,snapshot.issued],[406*21600,100,9])
  assert.deepEqual(snapshot.shares,market.shares)
  assert.deepEqual(snapshot.kitchen,[5,3,2,1])
  assert.deepEqual([snapshot.lastMealDay,snapshot.lastMeals],[100,2])
  assert.equal(totals.receipts,String(seed(121)))
  assert.equal(totals.reserve,String(seed(2000)))
  assert.equal(totals.availableReserve,String(seed(1964)))
  c.MonetaryPolicy.liquidity=pin(7299999n)
  await assert.rejects(readFiscal(c,a,at,totals,101),/商品池明细/)
  c.Seed.availableReserve=pin(seed(2000))
  await assert.rejects(readFiscal(c,a,at,totals,101),/任务预留/)
})

test('kitchen limits accept a complete recipe and a pause, reject partial, fractional or excessive terms',()=>{
  assert.deepEqual(kitchenArgs(['0','100','1','3']),[0,100,1,3])
  assert.deepEqual(kitchenArgs([1000n,2n,1n,1n]),[1000,2,1,1])
  for(const invalid of [[3,2,1],[3,2,1,''],[1001,2,1,1],[3,2,101,1],[3,2,1,0],['-1',2,1,1],[3,1.5,1,1]])
    assert.throws(()=>kitchenArgs(invalid))
})
