import test from 'node:test'
import assert from 'node:assert/strict'
import {playerAction,validPlan} from '../game/actions.mjs'
import {walletDiscards,submitDiscards,discardRevocations} from '../game/discard-wallet.mjs'
import {bindWish} from '../game/plaza-wish.mjs'

const addr=i=>'0x'+String(i).repeat(40)
const account=addr('a'),petId=2n**80n+1n
const a={Items:addr(1),Wildlife:addr(2),Farm:addr(3),Houses:addr(4),Farms:addr(5),GenesisCharacters:addr(6),
  WishingPool:addr(7),Genesis:addr(8),Homestead:addr(9),OfficialStore:addr('b'),Seed:addr('c')}
const design={rows:[{collection:'Farm',id:'4000',name:'Wheat'},{collection:'Wildlife',id:'2',name:'Clover Bunny'}]}
function fixture(){
  const pinned=v=>(...args)=>{assert.deepEqual(args.at(-1),{blockTag:123});return v}
  const storage={4000:3n,5010:1n,7003:4n,7070:1n}
  const balanceOfBatch=(accounts,ids,at)=>{
    assert.ok(ids.length<=64&&accounts.every(x=>x===account))
    assert.deepEqual(at,{blockTag:123})
    return ids.map(id=>storage[id]||0n)
  }
  const held=[{id:petId,generation:1n,design:2n},{id:5n,generation:2n,design:2n}]
  const c={
    Genesis:{wishingPool:pinned(a.WishingPool),active:pinned(true),interface:{hasFunction:()=>true}},
    WishingPool:{target:a.WishingPool,game:pinned(a.Genesis),home:pinned(a.Homestead),
      store:pinned(a.OfficialStore),seed:pinned(a.Seed),DISCARD_VERSION:pinned(1n)},
    Farm:{balanceOfBatch,isApprovedForAll:pinned(false)},Items:{balanceOfBatch,isApprovedForAll:pinned(true)},
    Habitat:{holdings:pinned(held),equipped:pinned([held[1]])},
    Wildlife:{isApprovedForAll:pinned(false),getApproved:pinned(addr(0))},
    AttributeRegistry:{nextItem:pinned(7071n)},RoundPolicy:{paused:pinned(false)}
  }
  const provider={send:async()=>123,getCode:async()=>'0x1234'}
  return {a:{...a},c,account,provider,identity:async()=>{},storage}
}
test('treasury bin reads wallet balances, paged future items and actual pet token IDs at one block',async()=>{
  const s=fixture(),rows=await walletDiscards(s,design)
  assert.deepEqual(rows.map(x=>[x.collection,x.tokenId,x.available]),[
    ['Farm',4000n,3n],['Farm',5010n,1n],['Items',7003n,4n],['Items',7070n,1n],
    ['Wildlife',petId,1n],['Wildlife',5n,0n]])
  assert.equal(rows[4].name,'Clover Bunny')
  assert.equal(rows[5].name,'Pet')
  assert.match(rows[5].locked,/Unequip/)
})
test('checkout approves only where required then transfers all selected assets in one canonical batch',async()=>{
  const s=fixture(),rows=await walletDiscards(s,design)
  const chosen=rows.filter(r=>r.available).map(r=>({...r,amount:r.tokenId===4000n?2n:1n}))
  const plan=await submitDiscards(s,chosen,x=>x)
  assert.deepEqual(plan.steps,[
    {target:'Farm',method:'setApprovalForAll',args:[a.WishingPool,true]},
    {target:'Wildlife',method:'approve',args:[a.WishingPool,petId]},
    {target:'WishingPool',method:'discard',args:[[
      [a.Items,7003n,1n],[a.Items,7070n,1n],[a.Wildlife,petId,1n],[a.Farm,4000n,2n],[a.Farm,5010n,1n]
    ]]}
  ])
  assert.ok(plan.steps.every(step=>playerAction(a,step,account)))
  assert.ok(validPlan(s.a,plan.steps,account))
  assert.ok(!validPlan(s.a,plan.steps.slice(0,2),account))
  const substituted=structuredClone(plan.steps)
  substituted[1].args[1]+=1n
  assert.ok(!validPlan(s.a,substituted,account))
  assert.match(plan.summary,/permanently/)
  assert.ok(plan.discardItems.some(line=>line.includes('2 × Wheat')))
  assert.ok(plan.discardItems.some(line=>line.includes('Wildlife #'+petId)))
  chosen[0].amount=3n
  assert.equal(plan.steps.at(-1).args[0][3][2],2n)
  await plan.validate()
  s.storage[4000]=2n
  await assert.rejects(plan.validate,/bag changed/)
  s.storage[4000]=3n
  s.c.Habitat.equipped=()=>[{id:petId}]
  await assert.rejects(plan.validate,/bag changed/)
  s.c.Habitat.equipped=()=>[]
  s.c.Wildlife.getApproved=()=>a.WishingPool
  await assert.rejects(plan.validate,/Permissions/)
  const renewed=await submitDiscards(s,[chosen[4]],x=>x)
  assert.equal(renewed.steps.length,1)
})
test('protected assets, stale or locked rows and invalid quantities never reach checkout',async()=>{
  const s=fixture(),rows=await walletDiscards(s,design)
  const wheat={...rows[0],amount:1n}
  for(const list of [[],[wheat,wheat],[{...rows.at(-1),available:1n,amount:1n}],
    ...[0n,4n,-1n,1.2,1n<<256n].map(amount=>[{...wheat,amount}]),
    ...['GenesisCharacters','Houses','Farms','Seed'].map(collection=>[{...wheat,collection}])]){
    await assert.rejects(submitDiscards(s,list,()=>assert.fail('unexpected checkout')),/bag changed|Choose/)
  }
})
test('pool discovery requires the new receiver and the correct store before requesting approvals',async()=>{
  const s=fixture()
  class Contract{
    constructor(target,abi){
      assert.equal(target,a.WishingPool)
      assert.ok(abi.some(x=>x.startsWith('function DISCARD_VERSION(')))
      assert.ok(abi.some(x=>x.startsWith('function discard((')))
      return s.c.WishingPool
    }
  }
  await bindWish(s,Contract,{blockTag:123})
  s.c.WishingPool.store=()=>addr(0)
  await assert.rejects(walletDiscards(s,design),/verified/)
  s.c.WishingPool.store=()=>a.OfficialStore
  delete s.c.WishingPool.DISCARD_VERSION
  await assert.rejects(walletDiscards(s,design),/verified/)
})
test('action validation forbids unofficial destinations, protected tokens, duplicate or unsorted entries and excess pet approval',()=>{
  const valid=(target,method,...args)=>playerAction(a,{target,method,args},account)
  const discard=(...rows)=>valid('WishingPool','discard',rows)
  const crop=[a.Farm,4000n,1n]
  for(const k of ['GenesisCharacters','Farms','Houses','Wildlife']){
    assert.ok(!valid(k,'setApprovalForAll',a.WishingPool,true))
  }
  for(const asset of [a.GenesisCharacters,a.Farms,a.Houses,a.OfficialStore,addr(0),undefined])assert.ok(!discard([asset,4000n,1n]))
  assert.ok(!valid('GenesisCharacters','approve',a.WishingPool,7n))
  assert.ok(!valid('Farm','setApprovalForAll',a.WishingPool,1))
  assert.ok(!discard()&&!discard(crop,crop)&&!discard(crop,[a.Items,7000n,1n]))
  for(const row of [[a.Wildlife,1n,2n],[a.Items,5000n,1n],[a.Farm,3000n,0n],[a.Farm,5020n,1n],
    [a.Farm,4000n,1n,'0x'],[a.Items,7001n,1n<<256n],null])assert.ok(!discard(row))
})

test('bin collection permissions remain revocable without loose items or an active market',async()=>{
  const s=fixture()
  s.c.RoundPolicy.paused=()=>true
  s.storage={}
  const steps=await discardRevocations(s)
  assert.deepEqual(steps,[{target:'Items',method:'setApprovalForAll',args:[a.WishingPool,false]}])
  assert.ok(validPlan(s.a,steps,account))
  s.c.Items.isApprovedForAll=()=>false
  assert.deepEqual(await discardRevocations(s),[])
  s.c.Genesis.wishingPool=()=>addr('d')
  await assert.rejects(discardRevocations(s),/verified/)
})
