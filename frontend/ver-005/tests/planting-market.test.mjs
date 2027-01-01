import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPractice,act,advance,planting,produceQuote,tradeProduce,watchPracticeRules} from '../game/practice.mjs'
import {practiceFarms} from '../game/practice-farms.mjs'
import {defaultPlan,quote} from '../game/monetary.mjs'
import {planField} from '../game/field.mjs'
import {shopQuote,shopPlan} from '../game/market.mjs'
import {validPlan} from '../game/actions.mjs'
import {bindMonetary,curveTerms} from '../game/commodity.mjs'
import {balanced} from './helpers/equipped.mjs'

for(const [region,crop,count,net] of [[0,0,6,15.80],[1,7,4,24.59],[2,2,3,34.43]]){
  test('a zero-balance player can produce, sell and resow on region '+region,()=>{
    const s=createPractice(true,{character:null})
    const f=practiceFarms(s,{region,hero:region===0?0:13+region})
    assert.equal(s.seed,0)
    assert.equal(f.playable,true)
    const start=planting(s)
    assert.equal(start.free,count)
    assert.equal(start.crop,crop)
    assert.equal(s.market.supply,77000)
    act(s,'claim')
    for(let i=0;i<count;i++){
      const cash=s.seed
      act(s,'plant')
      assert.throws(()=>act(s,'plant'),/occupied/)
      assert.equal(planting(s).free,count-i-1)
      for(let j=0;j<4;j++){
        if(j===3){
          // First watering advances maturity. The fourth pour cannot
          // prevent any further damage, so it must leave the can intact.
          const before=s.can
          assert.throws(()=>act(s,'water'),/No more water needed/)
          assert.equal(s.can,before)
        }else{
          if(s.can<start.water)act(s,'fillCan')
          act(s,'water')
        }
        advance(s,start.duration/4)
      }
      act(s,'harvest')
      assert.equal(s.seed,cash)
      assert.equal(s[start.key],start.units)
      const q=produceQuote(s,start.key,'sell')
      if(!i)assert.equal(q.total,net)
      tradeProduce(s,start.key,'sell',q)
      assert.equal(Math.round((s.seed-cash)*100),Math.round(q.total*100))
      balanced(s)
    }
    assert.equal(planting(s).free,0)
    const cash=s.seed
    act(s,'plant')
    assert.equal(Math.round((cash-s.seed)*100),start.cost*100)
    assert.deepEqual(Object.keys(s.market.active[s.market.day]),[String(f.active)])
    assert.equal(s.market.supply,77000)
    balanced(s)
  })
}

test('recovery requires every plot to resolve, no successful harvest, same farm, once in seven real days',()=>{
  for(const mode of ['failed','expired','harvested']){
    const s=createPractice(false,{starterCounts:[1,1,1]})
    act(s,'claim')
    act(s,'plant')
    assert.equal(planting(s).free,0)
    if(mode==='harvested')act(s,'rain')
    advance(s,1800)
    act(s,'harvest')
    if(mode==='expired')s.starters[0].expiresAt=Math.floor(Date.now()/1000)
    if(mode==='failed'){
      assert.equal(planting(s).rescue,true)
      act(s,'plant')
      advance(s,1800)
      act(s,'harvest')
    }
    assert.equal(planting(s).free,0)
    assert.throws(()=>act(s,'plant'),/SEED/)
    balanced(s)
  }
})

test('Editor applies market rates to future orders without replacing pool balances',async()=>{
  const s=createPractice()
  s.wheat=20
  let listener,plan=defaultPlan()
  const stop=watchPracticeRules(s,{read:t=>t==='economy'?plan:undefined,on:fn=>{listener=fn}},()=>{})
  await Promise.resolve()
  const q=produceQuote(s,'wheat','sell')
  const before=structuredClone(s.market.pools)
  plan.taxBps=1500
  listener({topic:'economy'})
  assert.throws(()=>tradeProduce(s,'wheat','sell',q),/Prices changed/)
  assert.deepEqual(s.market.pools,before)
  assert.equal(s.wheat,20)
  assert.throws(()=>tradeProduce(s,'wheat','sell',{...q,deadline:0}))
  tradeProduce(s,'wheat','sell')
  assert.ok(s.seed<q.total)
  balanced(s)
  stop()
})

const address=i=>'0x'+String(i).repeat(40)
const account=address(1)
const a={Monetary:address(2),Farm:address(3),Seed:address(4),Genesis:address(5),OfficialStore:address(6)}
const wei=n=>BigInt(Math.round(n*100))*10n**16n
test('wallet planting spends the entitlement before inventory and rechecks the first player and exact farm serial',async()=>{
  const spec={baseBlocks:2250,seedCost:5,buyback:4,units:4,plains:8,coast:10,highlands:15,water:1}
  const j={garden:{unlockedPlots:1,plots:[{used:false}],stock:[0n],climate:'plains'},draws:[{equipped:0n}],
    starters:{0:{eligible:true,assigned:false}},starterCounts:[6,4,3]}
  const state={account,playing:true,journey:j,rules:{crops:[spec]},farmRoster:{active:0}}
  let owner=account,farm=0n,assigned=false
  const c={
    PaidDraw:{starterPlanting:()=>[owner,farm,0n,assigned?6n:0n,assigned],starterRecovery:()=>[0n,0n,false,false]},
    FarmBalance:{starterCounts:()=>[6n,4n,3n],cropRule:()=>[spec,1],cropCare:()=>[2500,5000,7500,1]},
    Homestead:{inspect:()=>[{clock:{duration:0n}},false]},Farm:{balanceOf:()=>j.garden.stock[0]}
  }
  let hand=3000
  const plan=()=>planField({state,c,a,account,heldItem:()=>hand,section:'plot',detail:{site:'farm',plot:0},rows:[]},'plant',{plot:0,crop:0})
  for(const held of [0n,2n]){
    j.garden.stock=[held]
    for(hand of [null,7002,3001])await assert.rejects(plan(),/hotbar/)
    hand=3000
    const tx=await plan()
    assert.deepEqual(tx.steps,[{target:'Homestead',method:'plant',args:[0,0]}])
    assert.match(tx.summary,/no SEED cost/)
    await tx.validate()
    hand=3001
    await assert.rejects(tx.validate,/hotbar/i)
    hand=3000
    owner=address(7)
    await assert.rejects(tx.validate,/Starter planting changed/)
    owner=account
    farm=1n<<32n
    assigned=true
    await assert.rejects(tx.validate,/Starter planting changed/)
    assigned=false
  }
})

test('all 27 live commodities use one verified curve, cents, one tax and short-lived bounded approvals',async()=>{
  const s=createPractice()
  const market=s.market
  const c={
    Monetary:{
      pools:id=>[BigInt(market.pools[id].stock),wei(market.pools[id].reserve)/10n**16n],
      quote:(id,buy,qty)=>{
        const q=quote(market,Number(id),buy?'buy':'sell',Number(qty))
        return [wei(q.gross),wei(q.tax),wei(q.total)]
      }},
    Genesis:{active:()=>true,checkOpen:()=>{},requireService:()=>{},assetTraits:(_,id)=>({category:id<6000n?5n:7n,generation:1n,typeId:id})},
    Farm:{balanceOf:()=>100n,isApprovedForAll:()=>false},Seed:{balanceOf:()=>wei(2000),allowance:()=>0n},
    NpcBoard:{requireService:(id)=>assert.equal(id,0),npcs:()=>({enabled:true,categories:160n,actions:3n})}
  }
  const ctx={c,a,account,rows:[]}
  assert.equal(Object.keys(market.pools).length,27)
  for(const id of Object.keys(market.pools).map(BigInt)){
    const shown=await shopQuote(ctx,3,'Farm',id)
    for(const side of ['sell','buy']){
      const plan=await shopPlan(ctx,shown,4,side)
      const last=plan.steps.at(-1),q=quote(market,Number(id),side,4)
      assert.deepEqual(last.args.slice(0,4),[id,side==='buy',4n,wei(q.limit)])
      assert.equal(last.target,'Monetary')
      assert.equal(last.method,'trade')
      assert.match(plan.summary,/tax .* included/)
      assert.ok(validPlan(a,plan.steps,account))
      await plan.validate()
      const altered=structuredClone(plan.steps)
      altered[1].args[1]=side!=='buy'
      assert.ok(!validPlan(a,altered,account))
      last.args[4]=1n
      assert.ok(!validPlan(a,plan.steps,account))
      await assert.rejects(plan.validate,/expired/)
    }
  }
  const shown=await shopQuote(ctx,3,'Farm',6000)
  const large=await shopPlan(ctx,shown,30,'sell')
  assert.match(large.summary,/High price impact/)
  await assert.rejects(shopPlan(ctx,shown,441,'buy'))
  c.Monetary.quote=()=>[wei(4),wei(1),wei(7)]
  await assert.rejects(curveTerms(ctx,4000,true,1n))
})

test('refuse an unlinked market and disallow old produce buybacks on the new round',async()=>{
  const c={Seed:{monetary:()=>a.Monetary}},addresses={...a}
  const provider={getBlockNumber:()=>18,getCode:()=>'0xabcd'}
  class Market{
    game(){return a.Genesis}
    goods(){return a.Farm}
    seed(){return a.Seed}
  }
  const m=await bindMonetary(c,addresses,provider,Market,v=>v)
  assert.equal(m.address,a.Monetary)
  Market.prototype.seed=()=>a.Farm
  await assert.rejects(bindMonetary(c,addresses,provider,Market,v=>v),/binding/)
  assert.ok(!validPlan(a,[{target:'OfficialStore',method:'sellAt',args:[1n,a.Farm,4000n,1n,wei(4),1n]}],account))
})

test('Editor closes yesterday with the previous recipe when a new kitchen plan arrives',async()=>{
  const s=createPractice()
  const m=s.market
  const day=Math.floor(Date.now()/86400000)-1
  m.day=day
  m.active[day]={a:true,b:true,c:true}
  for(const id of [4000,6000,6001])m.pools[id].stock+=10
  const plan={...defaultPlan(),kitchen:[1,1,1,2]}
  const stop=watchPracticeRules(s,{read:key=>key==='economy'?plan:undefined},()=>{})
  await Promise.resolve()
  assert.equal(m.lastMeals,3)
  assert.deepEqual(m.lastRecipe,[2,1,0])
  assert.deepEqual(m.lastUse,[6,3,3])
  assert.deepEqual(m.kitchen,[1,1,1,2])
  assert.equal(m.pools[4000].kitchenUsed,6)
  stop()
})
