import test from 'node:test'
import assert from 'node:assert/strict'
import {createGameSDK} from '../game/game-sdk.mjs'
import {refreshAction} from '../game/refresh.mjs'
const state=blockTag=>({blockTag,account:'Alice'})
test('reads share work by farm, a stale response cannot replace another farm',async()=>{
 const requests=[],sdk=createGameSDK({account:'Alice',initial:state(2),read:k=>new Promise(done=>requests.push({k,done}))})
 const a=sdk.reload(0),same=sdk.reload(0),b=sdk.reload(1)
 assert.equal(a,same);await Promise.resolve();assert.equal(requests.length,2)
 requests[1].done(state(5));sdk.commit(await b)
 requests[0].done(state(3));await assert.rejects(a,/newer/)
 assert.throws(()=>sdk.commit(state(4)),/current block/);assert.throws(()=>sdk.commit({account:'Eve',blockTag:7}),/Wallet/)
 assert.equal(sdk.snapshot().state.blockTag,5)
})
test('unresolved writes cannot be duplicated and failures are not resent',async()=>{
 let calls=0,finish
 const sdk=createGameSDK({account:'Alice',submit:()=>new Promise((_,reject)=>{calls++;finish=reject})})
 const a=sdk.execute()
 await assert.rejects(sdk.execute(),/pending/)
 finish(Object.assign(Error('wait'),{pending:true}));await assert.rejects(a)
 assert.equal(sdk.snapshot().phase,'pending')
 assert.equal(calls,1);sdk.close()
 await assert.rejects(sdk.execute(),/closed/)
})
test('preview cannot write and closing invalidates pending work',async()=>{
 let resolve
 const sdk=createGameSDK({mode:'preview',submit:()=>assert.fail(),read:()=>new Promise(r=>resolve=r)})
 await assert.rejects(sdk.execute(),/Read-only/)
 const a=sdk.reload();await Promise.resolve();sdk.close();resolve({})
 await assert.rejects(a);assert.equal(sdk.snapshot().state,undefined)
})
test('a verified result cannot arrive late at the same height and undo a farm switch',async()=>{
 const initial=state(5)
 const sdk=createGameSDK({account:'Alice',initial,read:key=>({...state(5),farm:key})})
 const old=await sdk.reload(0)
 const current=sdk.commit(await sdk.reload(1))
 assert.throws(()=>sdk.commit(old),/newer/)
 assert.throws(()=>sdk.commit(initial),/newer/)
 assert.equal(sdk.snapshot().state,current)
})
test('a new receipt invalidates in-flight reads even at the same height and prevents stale commits',async()=>{
 let dirty
 const requests=[]
 const sdk=createGameSDK({account:'Alice',initial:state(3),changes:()=>dirty,
   read:()=>new Promise(resolve=>requests.push(resolve))})
 const prior=sdk.reload(0)
 await Promise.resolve()
 dirty={blockNumber:5}
 const fresh=sdk.reload(0)
 assert.notEqual(prior,fresh)
 await Promise.resolve()
 requests[0](state(5))
 await assert.rejects(prior,/newer/)
 requests[1](state(5))
 const next=await fresh
 dirty={blockNumber:5}
 assert.throws(()=>sdk.commit(next),/newer/)
 assert.throws(()=>sdk.commit(state(4)),/current block/)
 assert.equal(sdk.snapshot().state.blockTag,3)
 const retry=sdk.reload(0,dirty)
 await Promise.resolve()
 requests[2](state(5))
 sdk.commit(await retry)
 assert.equal(sdk.snapshot().state.blockTag,5)
})
test('the requested receipt floor applies even before the adapter records a pending change',async()=>{
 const sdk=createGameSDK({account:'Alice',initial:state(4),read:()=>state(6)})
 await assert.rejects(sdk.reload(undefined,{blockNumber:7,full:true}),/current block/)
 assert.equal(sdk.snapshot().state.blockTag,4)
})
test('clock advances during and after a read cannot be rolled back by a partial refresh',async()=>{
 const initial={...state(4),live:{blockTag:6}}
 const sdk=createGameSDK({account:'Alice',initial,read:key=>key===0?initial:state(key)})
 assert.equal(await sdk.reload(0),initial)
 const read=sdk.reload(6)
 initial.live={blockTag:7}
 await assert.rejects(read,/current block/)
 const next=await sdk.reload(7)
 initial.live={blockTag:8}
 assert.throws(()=>sdk.commit(next),/current block/)
 assert.throws(()=>sdk.commit({...state(9),live:{blockTag:7}}),/current block/)
 assert.equal(sdk.snapshot().state,initial)
 sdk.commit(await sdk.reload(8))
 assert.equal(sdk.snapshot().state.blockTag,8)
})
test('ownership changes advance the live clock at the confirmed height and preserve the well anchor',async()=>{
 const initial={...state(4),playing:true,tick:100n,calendar:{dayIndex:0n,dayBlock:98n},
   live:{blockTag:7},journey:{draws:[{},{},{equipped:9}]}}
 const at={blockTag:8},change={blockNumber:8,steps:[{target:'Homestead',method:'equip'}]}
 const c={Homestead:{async currentWorld(farm,pinned){
   assert.equal(farm,9)
   assert.equal(pinned,at)
   return [{dayIndex:0n,dayBlock:102n},2n]
 }}}
 let dirty
 const sdk=createGameSDK({account:'Alice',initial,changes:()=>dirty,read:(_,patch)=>
   refreshAction({state:initial,c,at,...patch,refreshOwnership:async prior=>({...prior,blockTag:at.blockTag})})})
 dirty=change
 const next=sdk.commit(await sdk.reload(undefined,change))
 assert.equal(next.live.blockTag,8)
 assert.equal(next.live.tick,104n)
 assert.equal(next.live.weather,2)
 assert.equal(next.tick,100n)
 assert.equal(initial.live.blockTag,7)
})
test('unchanged draw polling skips world reads even when the live clock is ahead',async()=>{
 const initial={...state(4),playing:true,live:{blockTag:6},
   journey:{draws:[{state:2,key:1n,pool:0,stale:false,relayReady:false}]}}
 const c={Genesis:{status:async()=>2n},RoundRandomness:{requests:async()=>({state:1n}),stale:async()=>false}}
 const sdk=createGameSDK({account:'Alice',initial,read:()=>refreshAction({c,state:initial,at:{blockTag:8},scope:'draws'})})
 assert.equal(await sdk.reload(),initial)
})
test('pre-play payments and deliveries return the confirmed read height',async()=>{
 const initial={...state(4),playing:false,journey:{payment:{allowance:0n}}}
 const at={blockTag:8}
 const c={USDC:{allowance:async()=>10n},Seed:{balanceOf:async()=>42n}}
 const sdk=createGameSDK({account:'Alice',initial,read:(_,change)=>
   refreshAction({state:initial,at,c,a:{Genesis:'Genesis'},steps:change.steps})})
 const payment=await sdk.reload(undefined,{blockNumber:8,steps:[{target:'USDC',method:'approve'}]})
 assert.equal(payment.blockTag,8)
 assert.equal(payment.journey.payment.allowance,10n)
 const delivery=await sdk.reload(undefined,{blockNumber:8,steps:[{target:'PaidDraw',method:'buyDraw'}]})
 assert.equal(delivery.blockTag,8)
 assert.equal(delivery.balance,42n)
})
