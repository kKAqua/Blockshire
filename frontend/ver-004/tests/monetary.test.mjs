import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMarket, updateMarket, defaultPlan, advance, trade, quote, revenue, goodsIds} from '../game/monetary.mjs'

const cash = m=>Object.values(m.pools).reduce((a,p)=>a+Math.round(p.reserve*100),0)+
  ['npc','strategy','ops','market','unallocated'].reduce((n,k)=>n+Math.round(m[k]*100),0)
const check=(m,wallet)=>assert.equal(cash(m)+wallet,Math.round(m.supply*100))

test('Genesis inventory is backed and full-batch prices use a cent exactly once',()=>{
  const m=createMarket(null,0)
  assert.equal(goodsIds.length,27)
  assert.equal(cash(m),7700000)
  const a=quote(m,4000,'sell',4,0)
  assert.deepEqual([a.gross,a.tax,a.total,a.deadline],[15.96,.16,15.8,120])
  assert.equal(quote(m,4000,'buy',5).total,20.28)
  assert.throws(()=>trade(m,4000,'sell',4,a))
  for(const id of goodsIds){
    const p=m.pools[id],before=p.stock*p.reserve
    const v=trade(m,id,'sell',3),b=trade(m,id,'buy',3)
    assert(v.total<b.total && before<=p.stock*p.reserve+.00001)
    assert.throws(()=>trade(m,id,'buy',p.stock))
  }
})

test('7-day activity, no duplicate mints, no carry-over, no issuance without a deficit',()=>{
  const m=createMarket(null,0)
  for(let d=0;d<7;d++)for(let i=0;i<13;i++){
    advance(m,String(i),d,0)
    advance(m,String(i),d,0)
  }
  advance(m,0,7)
  assert.equal(m.activityBps,10000)
  assert.equal(m.limit,1000)
  assert.equal(m.supply,77000)
  const sale=trade(m,4000,'sell',240)
  const wallet=Math.round(sale.total*100)
  check(m,wallet)
  advance(m,0,8,0,0)
  assert(m.minted>0&&m.minted<=250)
  assert.equal(m.pools[4000].stock,1762)
  check(m,wallet)
  for(let t=0;t<4;t++){
    advance(m,0,8,0,t)
    const before=JSON.stringify(m)
    advance(m,0,8,0,t)
    assert.equal(JSON.stringify(m),before)
    check(m,wallet)
  }
  const prior=m.minted
  advance(m,0,902)
  assert.equal(m.limit,0)
  assert.equal(m.minted,prior)
  check(m,wallet)
})

test('allocated principal is not taxed twice and a configuration edit cannot reset inventory',()=>{
  const m=createMarket(null,0)
  m.ops-=100
  revenue(m,100)
  advance(m,0,1)
  assert.deepEqual([m.market,m.strategy,m.ops,m.npc,m.supply],[85,1505,405,2000,76995])
  advance(m,0,2)
  assert.equal(m.burned,5)
  const q=trade(m,4000,'sell',4)
  updateMarket(m,{...defaultPlan(),taxBps:50})
  assert.equal(m.pools[4000].stock,1604)
  assert.equal(m.taxBps,50)
  assert.throws(()=>updateMarket(m,{shares:[1,1,1,1,1]}))
  check(m,Math.round(q.total*100))
})
