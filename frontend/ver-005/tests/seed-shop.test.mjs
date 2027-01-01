import test from 'node:test'
import assert from 'node:assert/strict'
import {seedOffers,seedPurchase} from '../game/seed-shop.mjs'
import {validPlan} from '../game/actions.mjs'
const unit=10n**18n
const account='0x'+'a'.repeat(40)
const rows=[{id:'3000',name:'Wheat Seeds',collection:'Farm',image:'wheat.png'}]
function wallet(){
  const rule={baseBlocks:2250,seedCost:5,buyback:4,units:4,plains:8,coast:10,highlands:0}
  const live={paused:false,allowance:0n,balance:5n*unit,rule:{...rule},checks:0}
  const pinned=(at,value)=>{assert.equal(at.blockTag,31);return value}
  const session={
    account,a:{Seed:'0x'+'1'.repeat(40),Homestead:'0x'+'2'.repeat(40)},
    state:{playing:true,account,balance:live.balance,rules:{crops:[rule]},journey:{garden:{climate:'plains',stock:[1n]}}},
    async identity(){live.checks++},provider:{getBlockNumber:async()=>31},
    c:{
      FarmBalance:{cropRule:async(i,at)=>{assert.equal(i,0);return pinned(at,[live.rule,1])},
        cropCare:async(i,at)=>pinned(at,[1000,3000,5000,0])},
      RoundPolicy:{paused:async(key,at)=>{assert.equal(key,4);return pinned(at,live.paused)}},
      Seed:{balanceOf:async(who,at)=>{assert.equal(who,account);return pinned(at,live.balance)},
        allowance:async(who,spender,at)=>{
          assert.equal(who,account);assert.equal(spender,session.a.Homestead)
          return pinned(at,live.allowance)
        }}
    }
  }
  return {session,live}
}
test('cart buys one seed at the displayed price with only the exact needed approval, never plants',async()=>{
  const {session,live}=wallet()
  const [item]=seedOffers({state:session.state,rows})
  assert.deepEqual([item.id,item.name,item.owned,item.cost,item.enabled],[3000,'Wheat Seeds',1n,5,true])
  for(const allowance of [0n,4n*unit,5n*unit,100n*unit]){
    live.allowance=allowance
    const plan=await seedPurchase(session,rows,3000)
    assert.ok(validPlan(session.a,plan.steps,session.account))
    const purchase={target:'Homestead',method:'buyAtPrice',args:[3000,1,5n*unit]}
    const approval={target:'Seed',method:'approve',args:[session.a.Homestead,5n*unit]}
    assert.deepEqual(plan.steps,allowance<5n*unit?[approval,purchase]:[purchase])
    await plan.validate()
    assert.deepEqual(session.state.journey.garden.stock,[1n])
  }
  assert.equal(live.checks,8)
})
test('cart refuses stale prices, paused shop, insufficient funds, changed farm and changed allowance',async()=>{
  for(const change of [(live)=>live.rule.seedCost++,(live)=>live.paused=true,
    (live)=>live.balance--,(live)=>live.allowance=5n*unit,(_live,s)=>s.state={...s.state}]){
    const {session,live}=wallet()
    const order=await seedPurchase(session,rows,3000)
    change(live,session)
    await assert.rejects(order.validate())
  }
})
test('seed catalogue rejects foreign IDs, inactive accounts and unavailable crops',async()=>{
  const {session}=wallet()
  for(const id of [2999,3001,3016,'3000',3000.5,NaN])await assert.rejects(seedPurchase(session,rows,id))
  session.state.playing=false
  await assert.rejects(seedPurchase(session,rows,3000))
  session.state.playing=true
  session.state.journey.garden.climate='highlands'
  assert.equal(seedOffers({state:session.state,rows})[0].enabled,false)
  await assert.rejects(seedPurchase(session,rows,3000))
})
