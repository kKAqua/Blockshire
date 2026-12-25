import assert from 'node:assert/strict'
import test from 'node:test'
import {canRequest,shouldReview,simulate,archived} from './pilot-balance.mjs'
import {study} from './village-demand.mjs'
import {scenario} from './nine-plots.mjs'
import {deliveryThreshold,refillReview} from '../../../frontend/ver-004/game/monetary.mjs'

test('whole-unit buffers and the strict minority test match the game at boundaries',()=>{
  for(const opening of [1600,441,80,55]){
    for(const bps of [0,1,25,100,500,1000]){
      const cap=deliveryThreshold(4000,opening,bps)
      for (const amount of [0,1,Math.ceil(opening*bps/10000)-1,Math.ceil(opening*bps/10000)])
        assert.equal(canRequest(opening+amount,opening,bps),cap===null||BigInt(opening+amount)<cap)
      for(const [bought,sold] of [[0,0],[1,1],[7,3],[8,7],[8,8],[90,5]])
        assert.equal(shouldReview(bought,sold,opening,bps),refillReview({bought,sold,x:opening},bps))
    }
  }
  assert.ok(!shouldReview(14,6,1600,100)&&!shouldReview(8,7,1600,100))
  assert.ok(shouldReview(8,8,1600,100))
})

test('gates are optional and a zero budget never pays for a delivery or watering',()=>{
  const opts={days:24,deliver:true,quest:1,seed:2312}
  const original=archived(opts)
  assert.deepEqual(original,archived({...opts,stockBps:0,volumeBps:0,questLimit:100}))
  const stopped=simulate({...opts,questLimit:0})
  assert.equal(stopped.last.tasks,0)
  assert.equal(stopped.last.goodsRewards,0)
  const limited=simulate({...opts,stockBps:100,volumeBps:100,questLimit:65})
  assert.deepEqual(limited,simulate(opts))
  assert.ok(limited.last.blockedOrders>0)
  limited.rows.forEach((row,i)=>assert.ok(row.tasks-(limited.rows[i-1]?.tasks??0)<=65.00001))
  for(const input of [{stockBps:5001},{stockBps:-1},{volumeBps:1001},{volumeBps:1.5},{questLimit:-1}])
    assert.throws(()=>simulate(input))
  assert.throws(()=>study('constructor',1))
})

test('annual purchase accounting charges each fertilizer ingredient and tool once',()=>{
  const r=simulate({days:360,seed:2312,hoursByWallet:[2,2,2,2,2,2,2,4,4,4,4,4,4],
    deliver:true,useFertilizer:true,stockBps:100,volumeBps:100})
  assert.ok(r.last.fertilizerUsed>0&&r.last.fertilizerPaid>0)
  assert.equal(r.fertilizerInputs[16]+2*r.fertilizerInputs[17],2*r.last.fertilizerUsed)
  assert.ok(r.last.replacements>0&&r.last.toolSpend>=20*r.last.replacements)
  assert.ok(r.last.toolSpend<=r.last.costs)
  assert.equal(Math.round(r.last.supply*100),Math.round((77000+r.last.minted-r.last.burned)*100))
})

test('release replay uses the live opening costs and includes only observed 84-day pairs',()=>{
  const r=scenario('release',1)
  assert.deepEqual(r.plotsByHours.map(group=>group.wallets),[7,6])
  for(const group of r.plotsByHours){
    assert.deepEqual(group.tiers.map(t=>t.cost),[250,500,1200,1800,2500,3520,4500,6000])
    for(const t of group.tiers){
      assert.ok(t.paid<=t.observed&&t.observed<=t.opened&&t.opened<=group.wallets)
      if(!t.observed)assert.equal(t.paidPct,null)
    }
  }
  assert.equal(r.menu.reduce((s,n)=>s+n),r.orders)
  assert.equal(r.voluntarySpend,0)
})
