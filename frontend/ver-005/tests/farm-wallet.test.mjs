import test from 'node:test'
import assert from 'node:assert/strict'
import {bindFarmRoster,farmView,readFarmRoster,farmSteps,checkFarmIntent} from '../game/farm-wallet.mjs'
import {feedData,playerAction,validPlan,verifyTargets} from '../game/actions.mjs'

const who='0x'+'a'.repeat(40)
const addresses={Homestead:'home',FarmRoster:'roster',FarmBalance:'balance',RoundPolicy:'policy'}
const second=4
const at={blockTag:97}
function records(focus=0n){
  return {
    Homestead:{farmKey:async()=>focus,propertyInfo:async(_,id)=>({climate:BigInt(id%3+1)})},
    FarmRoster:{houseOf:async(_,key)=>key===0n?0n:key===3n?6n:1n,limits:async()=>[3n,2n],list:async()=>[0n,BigInt(second),3n],typeName:async id=>id===3?'Volcano':''},
  }
}
test('select a second copy without signing, preserve type and distinguish future names from climate',async()=>{
  const farms={quantities:[2n,0n,0n,1n],tokens:[4n,3n,0n],designs:{0:0n,3:3n,4:0n},equipped:0n}
  const c=records()
  const snapshot=await readFarmRoster(c,who,at,farms,[],{key:second,strict:true})
  assert.equal(snapshot.active,second)
  assert.deepEqual(snapshot.equipped,[0,second,3])
  assert.equal(farms.equipped,0n)
  assert.deepEqual(snapshot.owned,[{id:0,quantity:2,tokens:[0,4]},{id:3,quantity:1,tokens:[3]}])
  assert.deepEqual(snapshot.types[3],{id:3,region:0,name:'Volcano'})
  assert.equal((await readFarmRoster(c,who,at,farms,[],{key:3})).active,3)
  assert.equal(farms.equipped,3n)
  assert.equal((await readFarmRoster(c,who,at,farms,[],{key:1})).active,0)
  await assert.rejects(readFarmRoster(c,who,at,farms,[],{key:1,strict:true}),/no longer equipped/)
  await assert.rejects(readFarmRoster(c,who,at,{quantities:[1n,0n,0n,1n]},[]),/farm changed/)
})
test('preview uses a simulated call pinned to one player, block, contract, and copy',async()=>{
  const calls=[]
  const c={FarmRoster:{preview:{staticCall:async(...args)=>{calls.push(args);return 'encoded'}}},
    Workshop:{target:'care',interface:{
      hasFunction:name=>name==='trough',getFunction:name=>({name,constant:true,inputs:[{},{}]}),
      encodeFunctionData:(fn,args)=>[fn.name,...args],
      decodeFunctionResult:(fn,data)=>[data,2n],
    },wear:async()=>777n}}
  const x=farmView(c,who,second)
  assert.deepEqual(await x.Workshop.trough(who,2,at),['encoded',2n])
  assert.deepEqual(await x.Workshop.trough(who,2),['encoded',2n])
  assert.equal(await x.Workshop.wear(who,7006),777n)
  assert.deepEqual(calls,[{from:who,...at},{from:who}].map(options=>[BigInt(second),'care',['trough',who,2],options]))
  assert.equal(farmView(c,who,undefined),c)
  assert.equal(await readFarmRoster({},who,at,{},[]),undefined)
  assert.equal(await bindFarmRoster({Homestead:{interface:{hasFunction:()=>false}}}),undefined)
})
test('selection is bound only after validation; raw routing, stale keys and cross-farm stock are rejected',()=>{
  const c=records()
  c.Homestead.interface={hasFunction:()=>true,encodeFunctionData:(m,args)=>[m,...args]}
  const r={active:second,equipped:[0,second,3]}
  const op={target:'Homestead',method:'harvest',args:[3]}
  assert.ok(validPlan(addresses,[op],who))
  const [bound]=farmSteps(c,addresses,r,[op])
  assert.deepEqual(bound,{target:'Homestead',method:'atFarm',args:[BigInt(second),['harvest',3]]})
  assert.equal(playerAction(addresses,bound,who),false)
  assert.throws(()=>farmSteps(c,addresses,r,[{...op,farmKey:0}]),/farm changed/)
  const voucher={target:'Farm',method:'safeTransferFrom',args:[who,'policy',5001,1n,'0x'+'0'.repeat(191)+'1']}
  const [adopt]=farmSteps(c,addresses,r,[voucher])
  assert.equal(adopt.args[4],voucher.args[4]+BigInt(second).toString(16).padStart(64,'0'))
  const deposit={target:'Farm',method:'safeTransferFrom',args:[who,'balance',4000,1n,feedData(0,BigInt(second)<<64n|4n,0,1)]}
  assert.deepEqual(farmSteps(c,addresses,r,[deposit]),[deposit])
  assert.throws(()=>farmSteps(c,addresses,{...r,active:0},[deposit]),/farm changed/)
  assert.deepEqual(farmSteps({},addresses,null,[op]),[op])
})
test('only typed roster edits are allowed and both the roster and its parent are verified',async()=>{
  const add={target:'FarmRoster',method:'addWithHouse',args:[3n,1n]},drop={target:'FarmRoster',method:'dropFarm',args:[0n]}
  assert.ok(validPlan(addresses,[add],who))
  assert.ok(validPlan(addresses,[drop],who))
  assert.ok(!validPlan(addresses,[drop,add],who))
  assert.ok(!playerAction({},add,who))
  assert.ok(playerAction(addresses,{...add,args:[BigInt(second),0n]},who))
  for(const invalid of [{method:'preview'},{args:[3]},{args:[-1n]},{args:[2n**53n,0n]},{args:[1n,2n,3n]}])
    assert.ok(!playerAction(addresses,{...add,...invalid},who))
  const m={addresses,codeHashes:{Homestead:'h'},farmRoster:{address:'roster',codeHash:'r'}}
  const provider={getBlockNumber:async()=>10,getCode:async x=>x[0]}
  await verifyTargets(addresses,m,[add],provider,x=>x)
  provider.getCode=async x=>x==='home'?'h':'changed'
  await assert.rejects(verifyTargets(addresses,m,[add],provider,x=>x),/Contract changed/)
})

test('capacity is wallet-wide, house selection follows the farm and stale house changes block signing',async()=>{
  const c=records(),provider={getBlockNumber:async()=>97}
  const farms={quantities:[2n,0n,0n,1n],tokens:[0n,3n,4n],designs:{0:0n,3:3n,4:0n}}
  const draws=[{equipped:0n},{quantities:[1n,2n],tokens:[0n,1n,6n],designs:{0:0n,1:1n,6:1n}},farms]
  c.Homestead.equipped=async()=>({hasCharacter:true,character:0n})
  const roster=await readFarmRoster(c,who,at,farms,[],{key:second},draws)
  assert.equal(roster.character,0)
  assert.equal(roster.limit,3)
  assert.equal(draws[1].equipped,1n)
  assert.deepEqual(roster.bindings,[{key:0,house:0},{key:second,house:1},{key:3,house:6}])
  const edit={target:'FarmRoster',method:'changeHouse',args:[BigInt(second),0n]}
  assert.ok(playerAction(addresses,edit,who))
  await checkFarmIntent(c,who,roster,[edit],provider)
  c.FarmRoster.houseOf=async()=>0n
  await assert.rejects(checkFarmIntent(c,who,roster,[edit],provider),/farm changed/)
  await assert.rejects(checkFarmIntent(c,who,roster,[{method:'atFarm'}],provider),/farm changed/)
  await assert.rejects(readFarmRoster(c,who,at,farms,[],{},draws),/farm changed/)
})

test('ownership of a farm cannot be inferred from another copy of the same design',async()=>{
  const c=records()
  const house=8n,token=11n
  c.FarmRoster.list=()=>[0n,token]
  c.FarmRoster.houseOf=(_,id)=>id?house:0n
  const farms={quantities:[2n,0n,0n],tokens:[0n,token],designs:{0:0n,11:0n,4:0n}}
  const draws=[{equipped:0n},{tokens:[0n,house],designs:{0:2n,8:1n}},farms]
  const selection={key:Number(token),strict:true}
  const load=()=>readFarmRoster(c,who,at,farms,[],selection,draws)
  const roster=await load()
  assert.deepEqual(roster.owned,[{id:0,quantity:2,tokens:[0,Number(token)]}])
  assert.equal(draws[1].equippedToken,house)
  assert.equal(draws[1].equipped,1n)
  assert.equal(farms.equippedToken,token)
  c.FarmRoster.houseOf=()=>house
  await assert.rejects(load(),/farm changed/)
  c.FarmRoster.houseOf=()=>2n**256n-1n
  farms.tokens[1]=BigInt(second)
  await assert.rejects(load(),/farm changed/)
})
