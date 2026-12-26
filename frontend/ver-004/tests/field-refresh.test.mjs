import test from 'node:test'
import assert from 'node:assert/strict'
import {refreshField} from '../game/field-refresh.mjs'
const account='0x9999be186673f0bab19f5716472576f6af199999'
const a={Workshop:'shop',Homestead:'home'},at={blockTag:3419}
const home=(method,...args)=>({target:'Homestead',method,args})
const shop=(method,...args)=>({target:'Workshop',method,args})
const approve=x=>({target:'Seed',method:'approve',args:[a[x],1n]})
const make=()=>{
  const calls=[],responses={
    Homestead:{inspect:[{clock:{duration:1800n,progress:4000000n},crop:0n,dead:false,weatherDead:false,watered:true,
      plantedAt:100n,hydratedAt:250n,waterCost:1n},false]},
    Farm:{balanceOf:5n,balanceOfBatch:[5n,7n]},Items:{balanceOf:1n,balanceOfBatch:[2n,1n]},
    Workshop:{wear:10000n,usesLeft:2n,claimed:true,wellLevel:7200n,wellPeriod:43200n,unlockedPlots:3n},
    NpcBoard:{activeTasks:[{day:2n,npcId:1n,progress:1n,lastWaterDay:2n},{day:1n,npcId:2n,progress:6n,lastWaterDay:0n}]},
    Seed:{balanceOf:367n,allowance:0n},
    Wildlife:{conditions:{farmId:0n,region:1n,kinds:1n,harvests:23n,eligible:0n,level:1n}},
    PaidDraw:{starterPlanting:[account,0n,0n,4n,true],starterRecovery:[4000n,1n,false,false]}
  }
  const c=Object.fromEntries(Object.entries(responses).map(([contract,methods])=>[contract,Object.fromEntries(Object.keys(methods).map(method=>[method,async(...args)=>{
    assert.equal(args.pop(),at);calls.push([contract,method,...args]);return responses[contract][method]
  }]))]))
  const garden={plots:[{crop:0,used:true},{crop:1,used:true},{locked:true}],stock:Array(32).fill(0n),farmKey:0n}
  const state={playing:true,balance:500n,allowance:15n,items:Array(7).fill(4n),goods:Array(22).fill(3n),
    tasks:[{day:2n,npcId:1n,water:true,progress:0n,lastWaterDay:1n},{day:1n,npcId:2n,water:false,item:4000,progress:1n,lastWaterDay:0n}],
    tools:[7002,7003,7004,7005,7006].map(id=>({id,wear:0n,held:4n,uses:3n,claimed:false,limit:4n})),
    journey:{garden,draws:[{equipped:0n}],starters:{0:{remaining:5}}},farmRoster:{active:0},
    ranch:{camp:{region:0,farmId:0n,visit:{stage:0}},pens:[]},merchants:{}}
  const run=(...steps)=>refreshField({c,a,at,state,account,rows:[],steps})
  return {run,state,garden,responses,calls}
}
test('Water reads one active plot, the can and matching tasks only, preserving other objects',async()=>{
  const {run,state,garden,calls}=make()
  const result=await run(home('water',0))
  assert.deepEqual(calls.map(c=>c[1]),['inspect','balanceOf','wear','usesLeft','activeTasks'])
  assert.equal(result.journey.garden.plots[0].hydratedAt,250n)
  assert.equal(result.tools[0].uses,2n)
  assert.equal(result.tools[0].wear,10000n)
  assert.equal(result.items[2],1n)
  assert.equal(result.tasks[0].progress,1n)
  assert.equal(result.tasks[1],state.tasks[1])
  assert.equal(result.ranch,state.ranch)
  assert.equal(result.journey.garden.plots[1],garden.plots[1])
  assert.equal(garden.plots[0].hydratedAt,undefined)
  assert.equal(state.items[2],4n)
  assert.equal(state.tools[0].uses,3n)
})
test('Refill only reads well state and tool charges',async()=>{
  const {run,state,calls}=make()
  const result=await run(shop('drawWater',7003))
  assert.deepEqual(calls.map(c=>c[1]),['wellLevel','wellPeriod','usesLeft'])
  assert.equal(result.journey.garden.level,7200n)
  assert.equal(result.tools[1].uses,2n)
  assert.equal(result.tools[0],state.tools[0])
})
test('Buy and plant dedupes balances and refreshes starter counters',async()=>{
  const {run,state,calls}=make()
  const result=await run(approve('Homestead'),home('buyAtPrice',3000,1,1n),home('plant',0,0))
  assert.equal(result.journey.garden.approved,0n)
  assert.equal(result.balance,367n)
  assert.equal(result.journey.starters[0].remaining,4)
  assert.equal(result.journey.garden.stock[0],5n)
  assert.equal(result.ranch.pens,state.ranch.pens)
  assert.equal(calls.filter(c=>c[0]==='Farm').length,1)
})
test('Harvest keeps regrowth, updates sickle, output balance and progress capped by held',async()=>{
  const {run,state}=make()
  const result=await run(home('harvest',0))
  assert.equal(result.journey.garden.stock[16],5n)
  assert.equal(result.tools[4].wear,10000n)
  assert.equal(result.ranch.camp.harvests,23)
  assert.equal(result.ranch.pens,state.ranch.pens)
  assert.equal(result.tasks[1].progress,5n)
})
test('Craft, fertilize, unlock and claim update only affected inventory',async()=>{
  const {run,state}=make()
  const result=await run(shop('craftAtCost',2n,4000n,1n))
  assert.equal(result.items[1],1n)
  assert.equal(result.ranch.feed,1n)
  assert.equal(result.journey.garden.stock[16],5n)
  assert.equal((await run(home('fertilize',0))).items[0],1n)
  const claim=await run(shop('claimToolAt',2n,7006))
  assert.ok(claim.tools[4].claimed)
  const expand=await run(approve('Workshop'),shop('unlockChecked',false,2,4n,1n))
  assert.equal(expand.journey.garden.unlockedPlots,3)
  assert.equal(expand.tools[2].wear,10000n)
  assert.equal(state.items[1],4n)
})
test('Mixed target, wrong farm, and pen updates are left for caller with no reads',async()=>{
  const {run,calls}=make()
  assert.equal(await run(home('water',0),home('equip',0,1n)),null)
  assert.equal(await run({...home('water',0),farmKey:1}),null)
  assert.equal(await run(shop('unlockChecked',true,1,2n,1n)),null)
  assert.deepEqual(calls,[])
})
test('A malformed plot aborts without touching prior state',async()=>{
  const {run,responses,state}=make()
  responses.Homestead.inspect[0].clock.duration=0n
  await assert.rejects(()=>run(home('water',0)),/verify this farm update/)
  assert.equal(state.tools[0].uses,3n)
})
test('A combined harvest and watering batches each contract and preserves tool and crop indexing',async()=>{
  const {run,calls,state}=make()
  const next=await run(home('harvest',0),home('harvest',1),home('water',0))
  assert.deepEqual(calls.filter(x=>x[0]==='Farm'||x[0]==='Items'),[
    ['Items','balanceOfBatch',[account,account],[7006,7002]],
    ['Farm','balanceOfBatch',[account,account],[4000,4001]]
  ])
  assert.deepEqual(next.journey.garden.stock.slice(16,18),[5n,7n])
  assert.equal(next.tools[4].held,2n)
  assert.equal(next.items[6],2n)
  assert.equal(next.tools[0].held,1n)
  assert.equal(next.tasks[1].progress,5n)
  assert.deepEqual(state.journey.garden.stock.slice(16,18),[0n,0n])
})
test('Incomplete or invalid stock responses abort without patching any previous holdings',async()=>{
  const {run,state,responses}=make()
  const before=structuredClone(state)
  for(const values of [[2n],[1n,-1n],[1n,undefined]]){
    responses.Farm.balanceOfBatch=values
    await assert.rejects(()=>run(home('harvest',0),home('harvest',1)),/verify this farm update/)
    assert.deepEqual(state,before)
  }
})
test('A mature crop triggers one encounter refresh while tool wear is still pending',async()=>{
  const {run,calls,responses}=make()
  let finish
  responses.Homestead.inspect[1]=true
  responses.Workshop.wear=new Promise(resolve=>{finish=resolve})
  const pending=run(home('water',0),home('water',1))
  await new Promise(resolve=>setImmediate(resolve))
  const reads=calls.filter(x=>x[1]==='conditions').length
  finish(10000n)
  const result=await pending
  assert.equal(reads,1)
  assert.equal(result.ranch.camp.harvests,23)
})
