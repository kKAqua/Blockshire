import test from 'node:test'
import assert from 'node:assert/strict'
import {refreshBoard,refreshCamp} from '../game/board-refresh.mjs'
const a={Farm:'farm',Items:'items',Wildlife:'wild',Workshop:'workshop',Habitat:'habitat',RoundPolicy:'policy',FarmBalance:'bal',Houses:'houses'}
const account='account',at={blockTag:1}
const garden={unlockedPens:2,stock:Array(32).fill(0n)}
const state={playing:true,tick:20n,day:3n,journey:{garden},offers:[],tasks:[],balance:5n,items:Array(7).fill(1n),goods:Array(22).fill(0n),tools:[{id:7003},{id:7005}],
 ranch:{tick:1,camp:{visit:{stage:0}},animals:Array(11).fill(0n),pens:[{slot:0,locked:false,animals:[]},{slot:1,locked:false,animals:[]},{slot:2,locked:true,animals:[]}]}}
const old=structuredClone(state)
function mock(values){
  const calls=[]
  const c=new Proxy({},{get:(_,key)=>new Proxy({},{get:(_,method)=>(...args)=>{
    const name=key+'.'+method
    calls.push(name);assert.equal(args.pop(),at)
    assert.ok(name in values,'Unexpected RPC '+name)
    return Promise.resolve(typeof values[name]==='function'?values[name](...args):values[name])
  }})})
  return {c,a,at,account,state,rows:[],calls}
}
const step=(target,method,...args)=>({target,method,args})
const run=(ctx,...steps)=>refreshBoard({...ctx,steps})
const reward={npcId:1n,day:3n,expiresDay:5n,asset:'items',kind:0n,item:7001n,progress:3n,units:4n,reward:2n}
const room={globalAvailable:2n,walletAvailable:3n}
test('market purchase refreshes only the bought item and SEED',async()=>{
 const ctx=mock({'Marketplace.order':{asset:'farm',tokenId:4005n},'Farm.balanceOf':4n,'Seed.balanceOf':2n})
 const next=await run(ctx,step('Seed','approve'),step('Marketplace','buy',1n))
 assert.equal(next.balance,2n);assert.equal(next.journey.garden.stock[21],4n);assert.equal(next.ranch,state.ranch)
 assert.deepEqual(state,old)
})
test('core NFT sale refreshes ownership',async()=>{
 const ctx=mock({'Seed.balanceOf':3n});ctx.refreshOwnership=async s=>({...s,cards:true})
 const next=await run(ctx,step('OfficialStore','sellAt',0n,'houses',123n))
 assert.equal(next.balance,3n);assert.equal(next.cards,true)
})
test('discard follows wallet holdings, tools and orders without rereading unrelated keys',async()=>{
 const ctx=mock({'Farm.balanceOfBatch':(_,ids)=>{assert.deepEqual(ids,[4001,5005]);return [3n,2n]},'Items.balanceOfBatch':(_,ids)=>{assert.deepEqual(ids,[7001,7003]);return [2n,0n]},
  'NpcBoard.activeTasks':[reward],'Workshop.wear':0n,'Workshop.usesLeft':0n})
 ctx.state={...state,tasks:[{item:7001}]}
 const next=await run(ctx,step('WishingPool','discard',[['items',7001n],['items',7003n],['farm',4001n],['farm',5005n]]))
 assert.equal(ctx.calls.filter(x=>x==='Items.balanceOfBatch').length,1)
 assert.equal(next.tasks[0].progress,2n);assert.equal(next.ranch.feed,2n);assert.equal(next.tools[0].held,0n)
 assert.equal(next.items[3],0n);assert.equal(next.goods[5],2n);assert.equal(next.ranch.animals[5],2n)
 assert.equal(next.journey.garden.stock[17],3n);assert.deepEqual(state,old)
})
test('acceptance touches active tasks and the specific offer',async()=>{
 const ctx=mock({'NpcBoard.dailyTask':reward,'NpcBoard.accepted':true,'NpcBoard.activeTasks':[reward],'NpcBoard.availability':room})
 ctx.state={...state,offers:[{npcId:1n},{npcId:2n}]}
 const next=await run(ctx,step('NpcBoard','acceptAtTerms',1n))
 assert.equal(next.available,2n);assert.equal(next.offers[0].taken,true);assert.equal(next.offers[1],ctx.state.offers[1])
 assert.equal(next.tasks[0].progress,1n);assert.equal(next.journey,state.journey)
})
test('filling a trough rebases shared water anchors without pet or animal reads',async()=>{
 const ctx=mock({'Workshop.trough':(_,id)=>[20n-BigInt(id),3n],'Workshop.wear':3n,'Workshop.usesLeft':0n,'Items.balanceOf':1n})
 const next=await run(ctx,step('Workshop','fillTrough',0))
 assert.equal(next.ranch.tick,20);assert.deepEqual(next.ranch.pens.map(p=>p.level),[20,19,undefined])
 assert.equal(next.tools[0].wear,3n);assert.equal(next.tools[0].uses,0n);assert.deepEqual(state,old)
})
test('unlock reads the new pen and hammer, leaving other animals untouched',async()=>{
 const ctx=mock({'Workshop.unlockedPens':3n,'Workshop.trough':[0n,0n],'Workshop.wear':2n,'Items.balanceOf':1n,
 'Seed.balanceOf':23n,'Seed.allowance':1n,'Wildlife.pens':(_,id)=>{assert.equal(id,2);return [0n,false,0n]},
 'Workshop.penCare':[10n,20n,30n,2n],'FarmBalance.feederUnlocked':false})
 const next=await run(ctx,step('Workshop','unlockChecked',true,2))
 assert.equal(next.ranch.pens[2].locked,false);assert.equal(next.journey.garden.unlockedPens,3)
 assert.equal(next.tools[1].wear,2n);assert.equal(next.allowance,1n);assert.deepEqual(state,old)
})
test('automatic scout refresh reads camp and pets only',async()=>{
 const ctx=mock({'Wildlife.encounter':{stage:0n,species:0n,attempts:0n,deadline:0n,request:0n},
 'Wildlife.conditions':{region:1n,level:1n,kinds:0n,eligible:0n,harvests:4n},'Habitat.equipLimit':3n,'Habitat.repaired':true,
 'Habitat.repairPrice':50n,'Habitat.equipped':[],'Habitat.holdings':[],'Habitat.petTuning':0n})
 const next=await refreshCamp(ctx)
 assert.equal(next.ranch.camp.repaired,true);assert.equal(next.ranch.camp.harvests,4);assert.equal(next.ranch.pens,state.ranch.pens)
 assert.deepEqual(state,old)
})
test('mixed and unexpected requests are not misreported as partial success',async()=>{
 const ctx=mock({})
 assert.equal(await run(ctx,step('Village','eat',4001),step('Genesis','claim')),null)
 assert.deepEqual(ctx.calls,[])
})
test('dead animal in a changed pen retains chain-verified disposal fee',async()=>{
 const owner='0x'+'9'.repeat(40)
 const ctx=mock({'Workshop.trough':[0n,3n],'Wildlife.pens':[0n,true,0n],'Workshop.penRules':[1n,1n,0n,1n,1n,1n],
   'Workshop.penCare':[10n,40n,30n,1n],'FarmBalance.feederUnlocked':false,'FarmBalance.penFeeding':[10n,20n,30n,40n,100n],
   'Wildlife.animalAt':(_,i,j)=>[0n,j===0,0n],'Wildlife.animalOutcome':{dead:true,hungry:true},'FarmBalance.feederState':[4n,1n,0n],
   'RoundPolicy.serialAt':1n,'RoundPolicy.animalView':[owner,0n,0n,0n,1n,1n,100n,4n,0n,5n],'RoundPolicy.animalFarm':0n,
   'RoundPolicy.animalSale':[0n,0n,0n,5n],'Wildlife.disposalFee':10n**18n})
 ctx.account=owner
 ctx.state={...state,ranch:{...state.ranch,pens:[{slot:0,animals:[{individual:{id:1n}}]}]},
   rules:{breeds:[{cost:10}],disposal:{bps:1000,minFee:1,maxFee:10}}}
 const next=await run(ctx,step('RoundPolicy','cancelAnimal',1n))
 assert.equal(next.ranch.pens[0].disposalFee,10n**18n)
})
test('new day rotates daily NPC offers and accepted flags',async()=>{
 const ctx=mock({'NpcBoard.dailyTask':id=>({...reward,day:4n,npcId:id}),'NpcBoard.accepted':(_,id,day)=>day===3n,'NpcBoard.activeTasks':[reward],'NpcBoard.availability':room})
 ctx.state={...state,offers:[{npcId:1n},{npcId:2n}]}
 const next=await run(ctx,step('NpcBoard','acceptAtTerms',1n))
 assert.equal(ctx.calls.filter(x=>x==='NpcBoard.dailyTask').length,2)
 assert.equal(next.day,4n);assert.ok(next.offers.every(t=>!t.taken&&t.day===4n))
})
test('A trade caps both the repriced offer and the active task by the post-trade wallet',async()=>{
 const ctx=mock({'Seed.balanceOf':6n,'Items.balanceOf':0n,'NpcBoard.dailyTask':reward,
  'NpcBoard.accepted':false,'NpcBoard.availability':room,'NpcBoard.activeTasks':[reward]})
 ctx.state={...state,offers:[{npcId:1n,taken:false}],tasks:[{item:7001}]}
 const next=await run(ctx,step('Monetary','trade',7001n))
 assert.equal(next.balance,6n)
 assert.equal(next.ranch.feed,0n)
 assert.equal(next.offers[0].progress,0n)
 assert.equal(next.tasks[0].progress,0n)
 assert.deepEqual(state,old)
})
test('Market discovery runs alongside payment reads and skips unsupported mixed actions',async()=>{
 let finish
 const ctx=mock({'Marketplace.order':new Promise(resolve=>{finish=resolve}),'Seed.balanceOf':2n,'Farm.balanceOf':3n})
 assert.equal(await run(ctx,step('Marketplace','buy',1n),step('Unknown','action')),null)
 assert.deepEqual(ctx.calls,[])
 const pending=run(ctx,step('Marketplace','buy',1n))
 const started=ctx.calls.slice()
 finish({asset:'farm',tokenId:4001n})
 const next=await pending
 assert.ok(started.includes('Seed.balanceOf'))
 assert.equal(next.journey.garden.stock[17],3n)
})
test('The pen and its care state refresh while trough levels are still pending',async()=>{
 let finish
 const ctx=mock({'Workshop.trough':new Promise(resolve=>{finish=resolve}),'Wildlife.pens':[0n,false,0n],
 'Workshop.penCare':[10n,20n,30n,2n],'FarmBalance.feederUnlocked':true,'Seed.balanceOf':1n})
 const pending=run(ctx,step('FarmBalance','unlockFeeder',0))
 await new Promise(resolve=>setImmediate(resolve))
 const started=ctx.calls.slice()
 finish([2n,1n])
 const next=await pending
 assert.ok(started.includes('Workshop.penCare'))
 assert.ok(started.includes('FarmBalance.feederUnlocked'))
 assert.equal(next.ranch.pens[0].feeder,true)
 assert.equal(next.ranch.pens[1].level,2)
})
