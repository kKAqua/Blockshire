import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMarket, updateMarket, defaultPlan, advance, trade, quote, revenue, goodsIds, kitchenText, kitchenExample} from '../game/monetary.mjs'

const cash = m=>Object.values(m.pools).reduce((a,p)=>a+Math.round(p.reserve*100),0)+
  ['npc','livestock','events','strategy','ops','market','unallocated'].reduce((n,k)=>n+Math.round(m[k]*100),0)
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
  assert.equal(m.pools[4000].stock,1758) // 105% spring demand + seven fractional days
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
  assert.deepEqual([m.market,m.strategy,m.ops,m.npc,m.livestock,m.events,m.supply],[85,1505,405,1400,400,200,76995])
  advance(m,0,2)
  assert.equal(m.burned,5)
  const q=trade(m,4000,'sell',4)
  updateMarket(m,{...defaultPlan(),taxBps:50})
  assert.equal(m.pools[4000].stock,1604)
  assert.equal(m.taxBps,50)
  assert.throws(()=>updateMarket(m,{shares:[1,1,1,1,1]}))
  check(m,Math.round(q.total*100))
})

test('the tavern takes whole meals first and the village only burns remaining surplus',()=>{
  const m=createMarket(null,30)
  for(const id of ['A','B','C','A','D'])advance(m,id,30)
  let wallet=0
  for(const [id,n] of [[4000,100],[6000,100],[6001,6]])wallet+=Math.round(trade(m,id,'sell',n).total*100)
  const initial=structuredClone(m)
  advance(m,0,31,0,0)
  assert.equal(m.lastMeals,3)
  assert.equal(m.lastMealDay,30)
  for(const [id,kitchen,village] of [[4000,6,81],[6000,3,52],[6001,3,3]]){
    const p=m.pools[id]
    assert.deepEqual([p.kitchenUsed,p.villageUsed,p.stock],[kitchen,village,initial.pools[id].stock-kitchen-village])
    assert(p.stock>=p.x)
  }
  const snapshot=structuredClone(m)
  advance(m,0,31,0,0)
  assert.deepEqual(m,snapshot)
  check(m,wallet)
  updateMarket(m,{kitchen:[6,1,3,1]})
  assert.match(kitchenText(m),/6 wheat, 3 eggs, 3 milk/)
  advance(m,0,33)
  assert.equal(m.lastMeals,0)
  assert.equal(m.lastMealDay,32)
  assert.equal(m.pools[4000].kitchenUsed,0)
})

test('kitchen eligibility deduplicates farms, skips missing ingredients and never borrows stock',()=>{
  for(const [cap,farms,milk,expected] of [[3,['a','a'],4,1],[3,['a','b','c'],3,1],[0,['a'],8,0],[3,[],8,0],[2,['a'],0,0]]){
    const m=createMarket({kitchen:[cap,1,2,2]},0)
    for(const f of farms)advance(m,f,0)
    for(const p of Object.values(m.pools))p.demand=0
    for(const [id,n] of [[4000,10],[6000,5],[6001,milk]])if(n)trade(m,id,'sell',n)
    const before=cash(m)
    advance(m,0,1)
    assert.equal(m.lastMeals,expected)
    assert.equal(cash(m),before+Math.round((m.minted-m.burned)*100))
    assert.deepEqual([4000,6000,6001].map(id=>m.pools[id].kitchenUsed),[expected,2*expected,2*expected])
  }
  for(const invalid of [[1001,1,1,1],[1,0,1,1],[2,1,101,1],[3,1,1],null])assert.throws(()=>createMarket({kitchen:invalid}))
})

test('the kitchen preview closes its own pools without touching a practice wallet',()=>{
  const m=createMarket(null,7)
  const before=structuredClone(m)
  const full=kitchenExample(m.kitchen)
  assert.equal(full.meals,3)
  assert.deepEqual(full.ingredients.map(i=>i.village),[6,5,2])
  const empty=kitchenExample(m.kitchen,false)
  assert.equal(empty.meals,0)
  assert.deepEqual(empty.ingredients.map(i=>i.village),[12,8,0])
  assert.deepEqual(m,before)
})

test('optional milk uses up to one side per public meal and reports the settled amount',()=>{
  for(const [milk,expected] of [[0,0],[1,1],[5,3]]){
    const m=createMarket({kitchen:[3,2,1,0]},0)
    for(const id of ['a','b','c'])advance(m,id,0)
    trade(m,4000,'sell',6)
    trade(m,6000,'sell',3)
    if(milk)trade(m,6001,'sell',milk)
    advance(m,0,1)
    assert.equal(m.lastMeals,3)
    assert.equal(m.pools[6001].kitchenUsed,expected)
    assert.ok(m.pools[6001].stock>=m.pools[6001].x)
    assert.ok(kitchenText(m).includes('6 wheat, 3 eggs, '+expected+' milk'))
    updateMarket(m,{kitchen:[3,2,1,2]})
    assert.ok(kitchenText(m).includes('6 wheat, 3 eggs, '+expected+' milk'))
  }
})
