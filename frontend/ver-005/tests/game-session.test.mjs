import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Interface,Wallet,keccak256,verifyTypedData,AbiCoder,TypedDataEncoder,ZeroAddress} from '../ethers.min.js'
import {createGameSession,sessionRoute} from '../game/game-session.mjs'
import {sessionABI,grantTypes,batchTypes,sessionDomain,callsType} from '../game/game-session-types.mjs'
import {createWorkQueue} from '../game/game-session-queue.mjs'

const water=i=>({target:'Homestead',method:'water',args:[i]})
const plan=step=>({steps:[step]})

test('authorize exact method pairs only, preserve approvals and mixed checkouts',()=>{
  const route=(steps,mask=127)=>sessionRoute({steps},mask,0)
  assert.equal(route([water(0)]),'queue')
  assert.equal(route([water(0)],2),null)
  assert.equal(route([{...water(0),farmKey:1}]),null)
  assert.equal(route([{...water(0),target:'Village'}]),null)
  assert.equal(route([water(9)]),null)
  assert.equal(route(Array.from({length:10},()=>water(0))),null)
  assert.equal(route([{target:'NpcBoard',method:'deliver',args:[1n,3n]}]),'review')
  assert.equal(route([{target:'WishingPool',method:'wish',args:[1]}],32),null)
  assert.equal(route([{target:'WishingPool',method:'wish',args:[5]}],48),'review')
  assert.equal(route([{target:'Village',method:'wake',args:[]}]),'quick')
  for(const [target,method] of [['Homestead','atFarm'],['Workshop','unlockChecked'],['Wildlife','removeAnimalAt'],
      ['Seed','approve'],['Farm','safeTransferFrom'],['WishingPool','discard'],['Monetary','trade'],
      ['Genesis','activate'],['RoundPolicy','sellAnimalAt'],['Farm','setApprovalForAll']]){
    assert.equal(route([water(0),{target,method,args:[0]}]),null)
  }
})

test('distinct chores batch, duplicates are ignored and validation runs on each fresh operation',async()=>{
  const queue=createWorkQueue(1)
  const checked=[],batches=[],notify=()=>{}
  const send=async p=>{await p.validate();batches.push(p.steps);return true}
  const run=i=>queue.enqueue({...plan(water(i)),validate:()=>checked.push(i)},'a',send,notify)
  assert.deepEqual(await Promise.all([run(0),run(0),run(2)]),[true,false,true])
  assert.deepEqual(checked,[0,2])
  assert.deepEqual(batches,[[water(0),water(2)]])
  const waiting=run(4)
  queue.cancel()
  assert.equal(await waiting,false)
  assert.equal(batches.length,1)
})

test('queued follow-up is cancelled on uncertain first submission; never replayed',async()=>{
  const q=createWorkQueue(1)
  let inFlight=0,queued
  const first=q.enqueue(plan(water(0)),'id',async()=>{
    inFlight++
    queued=q.enqueue(plan(water(1)),'id',async()=>{inFlight++;return true},()=>{})
    return false
  },()=>{})
  assert.equal(await first,false)
  assert.equal(await queued,false)
  assert.equal(inFlight,1)
})

const abi=new Interface(sessionABI)
const home=new Interface(['function water(uint8 plot)','function buyAtPrice(uint256 item,uint256 quantity,uint256 price)'])
const defaults={duration:7200,permissions:15,seedLimit:0n,itemLimit:100n,actionLimit:100n}
const noop=()=>{}
const hash=value=>keccak256('0x'+value.repeat(32))
function fixture(){
  const wallet=Wallet.createRandom(),account=wallet.address
  const gateway=Wallet.createRandom().address,target=Wallet.createRandom().address,sponsor=Wallet.createRandom().address
  const relayURL='https://relay.example/session'
  const config={gateway,gatewayHash:keccak256('0x6000'),relayURL}
  const domain=sessionDomain(gateway)
  const state={playing:true,farmRoster:{active:0,equipped:[0]}}
  const log={posts:0,gets:0,prompts:0,commits:[],nonce:0n,count:0n,epoch:0n,revision:1n,code:'0x6000',
    head:{number:12,timestamp:Math.floor(Date.now()/1000),hash:hash('02')}}
  let transaction,receipt
  const provider={
    getBlock:async()=>({...log.head}),
    getCode:async()=>log.code,
    async call({to,data}){
      assert.equal(to,gateway)
      const {name,args}=abi.parseTransaction({data})
      const result=(...values)=>abi.encodeFunctionResult(name,values)
      switch(name){
        case 'policy':return result(86400,100n*10n**18n,500,500,127,log.revision)
        case 'epoch':return result(log.epoch)
        case 'usage':return result(log.nonce,0,0,log.count)
        case 'modules':return result(log.module||target)
        case 'revokeAll':return '0x'
        case 'execute':{
          const {grant,approval,nonce,deadline,calls,signature}=args
          assert.equal(grant.player,account)
          assert.notEqual(grant.key,account)
          assert.equal(grant.farm,0n)
          assert.equal(grant.validUntil-grant.validAfter,7200n)
          assert.equal(verifyTypedData(domain,grantTypes,grant,approval),account)
          const grantId=TypedDataEncoder.hash(domain,grantTypes,grant)
          const callsHash=keccak256(AbiCoder.defaultAbiCoder().encode([callsType],[calls]))
          assert.equal(verifyTypedData(domain,batchTypes,{grantId,nonce,deadline,callsHash},signature),grant.key)
          assert.equal(nonce,log.nonce)
          assert.equal(deadline,BigInt(log.head.timestamp+75))
          for(const call of calls){
            assert.equal(call.target,target)
            assert.ok(home.parseTransaction({data:call.data}))
          }
          if(log.failSimulation)throw Error('Simulation failed.')
          return '0x'
        }
        default:throw Error(name)
      }
    },
    async getTransaction(){return transaction},
    async getTransactionReceipt(){return receipt}
  }
  async function transport(url,options){
    assert.equal(options.credentials,'omit')
    assert.equal(options.redirect,'error')
    if(options.method==='POST'){
      log.posts++
      assert.equal(url,relayURL)
      const payload=JSON.parse(options.body)
      assert.deepEqual(Object.keys(payload),['data'])
      const {data}=payload
      const {grant,nonce,calls}=abi.decodeFunctionData('execute',data)
      const grantId=TypedDataEncoder.hash(domain,grantTypes,grant)
      const event=abi.encodeEventLog('Executed',[grantId,account,nonce,calls.length])
      const common={hash:hash('04'),blockHash:log.head.hash,blockNumber:log.head.number,from:sponsor,to:gateway}
      transaction={...common,chainId:84532n,data:log.badData?'0x00':data,value:0n}
      receipt={...common,status:log.revert?0:1,logs:[{address:gateway,...event}]}
      if(!log.revert){log.nonce++;log.count+=BigInt(calls.length)}
      log.id=keccak256(data)
      if(log.offline)throw Error('Disconnected.')
    }else{
      log.gets++
      assert.equal(url,relayURL+'?id='+log.id)
      if(log.offline)return {ok:false,status:404}
    }
    return {ok:true,status:200,json:async()=>({id:log.id,hash:transaction.hash})}
  }
  async function request(method,params){
    assert.equal(method,'eth_signTypedData_v4')
    assert.equal(params[0],account)
    log.prompts++
    const typed=JSON.parse(params[1])
    assert.equal(typed.primaryType,'Grant')
    assert.equal(typed.domain.verifyingContract,gateway.toLowerCase())
    return wallet.signTypedData(typed.domain,grantTypes,typed.message)
  }
  const make=()=>createGameSession({account,config,provider,request,transport,state:()=>state,
    addresses:{Homestead:target},contracts:{Homestead:{interface:home}},identity:async()=>{
      if(log.wrongNetwork)throw Error('Wrong network.')
    },verify:async steps=>{log.verified=steps},blocked:()=>false,
    canonical:async(number,blockHash)=>{assert.equal(number,log.head.number);assert.equal(blockHash,log.head.hash)},
    confirmed:(id,height,steps)=>log.commits.push({id,height,steps}),
    revokeTransaction:async call=>{assert.equal(abi.parseTransaction(call).name,'revokeAll');log.epoch++}
  })
  return {service:make(),make,log,state}
}

test('one typed owner grant covers consecutive signed batches with a new nonce and validated receipts',async()=>{
  const {service,log}=fixture()
  const grant=await service.start(defaults)
  assert.equal(log.prompts,1)
  assert.equal(log.posts,0)
  assert.equal(typeof grant.key,'string')
  assert.equal(grant.approval,undefined)
  let validated=0
  for(const steps of [[water(0),water(1)],[water(2)]]){
    await service.execute({steps,validate:()=>validated++},false,noop)
    assert.deepEqual(log.verified,steps)
    assert.deepEqual(log.commits.at(-1),{id:log.id,height:12,steps})
  }
  assert.deepEqual([validated,log.prompts,log.posts,log.nonce],[2,1,2,2n])
  assert.equal((await service.inspect()).session.actionsUsed,3n)
  await service.revoke()
  assert.equal(log.epoch,1n)
  assert.equal(service.current(),undefined)
  assert.equal(service.route(plan(water(0))),null)
})

test('paid actions require explicit in-game confirmation, grants bind the farm, limits and policy',async()=>{
  const {service,log,state}=fixture()
  await assert.rejects(service.start({...defaults,seedLimit:1n}),/SEED/)
  await assert.rejects(service.start({...defaults,permissions:32}),/permissions/)
  await assert.rejects(service.start({...defaults,duration:3600}),/length/)
  await assert.rejects(service.start({...defaults,actionLimit:501n}),/limits/)
  assert.equal(log.prompts,0)
  await service.start({...defaults,permissions:31,seedLimit:7n*10n**18n,actionLimit:1n})
  const paid=plan({target:'Homestead',method:'buyAtPrice',args:[3000,1,5n*10n**18n]})
  assert.equal(service.route(paid),'review')
  await assert.rejects(service.execute(paid,false,noop),/Session ended/)
  state.farmRoster.active=3
  assert.equal(service.route(paid),null)
  state.farmRoster.active=0
  await service.execute(paid,true,noop)
  await assert.rejects(service.execute(plan(water(1)),false,noop),/limit/)
  log.revision++
  assert.equal((await service.inspect()).session,undefined)
  assert.equal(log.posts,1)
})

test('no submissions after stop, network change, stale validation, expiry, epoch change or simulation failure',async()=>{
  const {service,log}=fixture()
  log.code='0x6001'
  await assert.rejects(service.start(defaults),/contract unavailable/)
  assert.equal(log.prompts,0)
  log.code='0x6000'
  await service.start(defaults)
  const go=validate=>service.execute({...plan(water(1)),validate},false,noop)
  log.wrongNetwork=true
  await assert.rejects(go(),/network/)
  log.wrongNetwork=false
  await assert.rejects(go(()=>{throw Error('Stale.')}),/Stale/)
  log.failSimulation=true
  await assert.rejects(go(),/Simulation/)
  log.failSimulation=false
  await assert.rejects(go(()=>service.stop()),/Session ended/)
  await service.start(defaults)
  log.epoch++
  await assert.rejects(go(),/Session ended/)
  await service.start(defaults)
  log.head.timestamp+=7201
  await assert.rejects(go(),/Session ended/)
  assert.equal(log.posts,0)
})

test('lost POST reply persists only public receipt coordinates, then reconciles by GET without resubmitting',async t=>{
  const storage=new Map()
  const old=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)
  }})
  t.after(()=>{if(old)Object.defineProperty(globalThis,'sessionStorage',old);else delete globalThis.sessionStorage})
  const {service,log,make}=fixture()
  log.offline=true
  await service.start(defaults)
  await assert.rejects(service.execute(plan(water(1)),false,noop),{pending:true})
  const data=JSON.parse([...storage.values()][0])
  assert.deepEqual(Object.keys(data).sort(),['count','deadline','grantId','id','nonce'])
  const recovered=make()
  assert.equal(recovered.current(),undefined)
  await assert.rejects(recovered.resume(),{pending:true})
  assert.equal(log.commits.length,0)
  log.offline=false
  await recovered.resume()
  assert.equal(storage.size,0)
  assert.deepEqual([log.posts,log.gets,log.commits.length],[1,2,1])
})

test('atomic reverts and altered calldata never credit game changes',async()=>{
  for(const issue of ['revert','badData']){
    const {service,log}=fixture()
    log[issue]=true
    await service.start(defaults)
    await assert.rejects(service.execute(plan(water(0)),false,noop))
    assert.equal(log.commits.length,0)
    assert.equal(log.posts,1)
  }
})

test('preflight sends capped users to a manual review before any session signature',async()=>{
  const {service,log}=fixture()
  await service.start({...defaults,permissions:127,seedLimit:5n*10n**18n,itemLimit:0n,actionLimit:4n})
  const before=log.posts
  assert.match(await service.budget(plan({target:'WishingPool',method:'wish',args:[10]})),/SEED limit/)
  assert.match(await service.budget(plan({target:'Homestead',method:'plant',args:[0,2]})),/Item limit/)
  assert.match(await service.budget({steps:[0,1,2,3,4].map(water)}),/Action limit/)
  assert.equal(await service.budget(plan(water(1))),'')
  assert.equal(log.posts,before)
})

test('distinguish watering rewards from inventory consumption and restrict official purchases by asset and ID',()=>{
  const tasks=[{npcId:5n,day:3n,water:true}]
  const addresses={Farm:'0x'+'1'.repeat(40),Items:'0x'+'2'.repeat(40)}
  const deliver=plan({target:'NpcBoard',method:'deliver',args:[5n,3n]})
  assert.equal(sessionRoute(deliver,8,0,tasks),'quick')
  assert.equal(sessionRoute(deliver,8,0,[]),null)
  assert.equal(sessionRoute(deliver,64,0,[]),'review')
  const buy=(item,id)=>sessionRoute(plan({target:'OfficialStore',method:'buyAt',
    args:[1n,item,id,1n,5n*10n**18n,7n]}),16,0,tasks,addresses)
  assert.equal(buy(addresses.Farm,3000n),'review')
  assert.equal(buy(addresses.Items,7001n),'review')
  assert.equal(buy(addresses.Farm,4000n),null)
  assert.equal(buy(addresses.Items,7002n),null)
  assert.equal(buy(ZeroAddress,7001n),null)
})

test('unverified requests stop the local grant after expiry and require a full read, never an optimistic credit',async()=>{
  const {service,log}=fixture()
  log.offline=true
  await service.start(defaults)
  await assert.rejects(service.execute(plan(water(0)),false,noop),{pending:true})
  log.head.timestamp+=91
  await assert.rejects(service.resume(),/unverified/)
  assert.equal(service.current(),undefined)
  assert.equal(service.pending(),null)
  assert.equal(log.commits.length,1)
  assert.equal(log.commits[0].steps,null)
  assert.equal(log.posts,1)
})
