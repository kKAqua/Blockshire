import test from 'node:test'
import assert from 'node:assert/strict'
import {getHeader,readMined,fastRefresh,batchReceipt,groupStatus,inspectRequest,sameRequest,reconcileRequest} from '../game/wallet-recovery.mjs'
import {walletReads} from '../game/wallet-reads.mjs'

const hex=(pair,n=32)=>'0x'+pair.repeat(n)
const hash=hex('aa'),other=hex('bb'),from=hex('ca',20),to=hex('de',20)
const block={blockNumber:'0x2a',blockHash:hex('cd'),transactionIndex:'0x1'}
const log={...block,transactionHash:hash,address:to,logIndex:'0x0',removed:false,topics:[other],data:'0x'}
const mined={...block,transactionHash:hash,from,to,status:'0x1',logs:[log]}
const tx={...block,hash,from,to,input:'0x12345678',value:'0x0',chainId:'0x14a34'}
function wallet({receipt=mined,indexed=tx,full=tx,header={},receipts=[mined]}={}){
  const seen=[]
  async function send(method,params){
    seen.push([method,params])
    if(method==='eth_getBlockByNumber'){
      assert.equal(params[0],block.blockNumber)
      const transactions=params[1]?[{...tx,hash:other},full]:[other,hash]
      return {hash:block.blockHash,number:block.blockNumber,transactions,...header}
    }
    if(method==='eth_getBlockReceipts'){
      assert.deepEqual(params,[block.blockNumber])
      return receipts
    }
    assert.deepEqual(params,[hash])
    if(method==='eth_getTransactionReceipt'&&receipt instanceof Error)throw receipt
    if(method==='eth_getTransactionReceipt')return receipt
    if(method==='eth_getTransactionByHash')return indexed
    assert.fail('Unexpected RPC '+method)
  }
  return {seen,read:(identity=async()=>{})=>readMined({send},hash,identity),send}
}

test('read only the receipt while the wallet has no result',async()=>{
  const w=wallet({receipt:null})
  assert.equal(await w.read(),null)
  assert.deepEqual(w.seen,[['eth_getTransactionReceipt',[hash]]])
})

test('recover a missing receipt from the wallet at the mined height, never by array position',async()=>{
  const unrelated={...mined,transactionHash:other}
  const w=wallet({receipt:null,receipts:[unrelated,mined]})
  const reads=walletReads({request:({method,params})=>w.send(method,params)})
  const retry=provider=>readMined(provider,hash,async()=>{},true)
  const result=await retry({send:(method,params)=>reads.request({method,params})})
  reads.close()
  assert.equal(result.receipt.hash,hash)
  assert.equal(result.transaction.hash,hash)
  assert.ok(w.seen.some(([method])=>method==='eth_getBlockReceipts'))
  for(const receipts of [[unrelated],[mined,mined],[{...mined,blockHash:other}]]){
    await assert.rejects(retry(wallet({receipt:null,receipts})))
  }
  const pending=wallet({receipt:null,indexed:{...tx,blockHash:null,blockNumber:null}})
  assert.equal(await retry(pending),null)
  assert.ok(!pending.seen.some(([method])=>method==='eth_getBlockReceipts'))
})

test('no fallback on denial or rate limiting, no success for a revert',async()=>{
  for(const code of [4001,429]){
    const w=wallet({receipt:Object.assign(Error('RPC'),{code})})
    await assert.rejects(readMined(w,hash,async()=>{},true),{code})
    assert.equal(w.seen.length,1)
  }
  const reverted=await wallet({receipt:{...mined,status:'0x0',logs:[]}}).read()
  assert.equal(reverted.receipt.status,0)
})

test('read a mined call without fee, signature or unsupported envelope metadata',async()=>{
  const w=wallet({indexed:{...tx,from:hex('CA',20),to:hex('DE',20),type:'0x7e',authorizationList:[{}]}})
  const {receipt,transaction}=await w.read()
  assert.equal(receipt.hash,hash)
  assert.equal(receipt.status,1)
  assert.equal(receipt.blockNumber,42)
  assert.equal(receipt.logs[0].topics[0],other)
  assert.equal(transaction.from.toLowerCase(),from)
  assert.equal(transaction.to.toLowerCase(),to)
  assert.equal(transaction.chainId,84532n)
  assert.equal(transaction.value,0n)
  assert.equal(transaction.data,tx.input)
  assert.equal(transaction.blockNumber,receipt.blockNumber)
  assert.ok(w.seen.every(([method,params])=>method!=='eth_getBlockByNumber'||params[1]===false))
})

test('use the exact transaction in the canonical block when the hash index lags',async()=>{
  for(const indexed of [null,{...tx,input:undefined},{...tx,input:'0x'},{...tx,input:'0x12'}]){
    const w=wallet({indexed})
    const {transaction}=await w.read()
    assert.equal(transaction.hash,hash)
    assert.equal(transaction.data,tx.input)
    assert.ok(w.seen.some(([method,params])=>method==='eth_getBlockByNumber'&&params[1]===true))
  }
  for(const full of [{...tx,hash:other},{...tx,blockNumber:'0x2b'},{...tx,blockHash:other}]){
    await assert.rejects(wallet({indexed:null,full}).read())
  }
})

test('never turn incomplete or conflicting RPC evidence into a transaction result',async()=>{
  for(const patch of [{transactionHash:other},{blockHash:other},{status:null},{status:'0x2'},
    {from:to},{to:from},{logs:[{...log,removed:true}]},{logs:[{...log,topics:['0x01']}]},
    {logs:[{...log,blockNumber:'0x2b'}]}]){
    await assert.rejects(wallet({receipt:{...mined,...patch}}).read(),JSON.stringify(patch))
  }
  for(const patch of [{chainId:'0x1'},{value:null},{input:'0x123'},{input:'0x123456'},
    {data:'0xabcdef12'},{from:to},{to:from}]){
    const bad={...tx,...patch}
    await assert.rejects(wallet({indexed:bad,full:bad}).read(),JSON.stringify(patch))
  }
})

test('retry a failed partial sync with the full farm and keep the original proof',()=>{
  const change={proofs:new Map([[42,block.blockHash]])}
  assert.equal(fastRefresh(change,42),true)
  assert.equal(fastRefresh(change,43),false)
  assert.equal(change.full,true)
  assert.equal(fastRefresh(change,42),false)
  assert.equal(change.proofs.get(42),block.blockHash)
  assert.equal(fastRefresh({proofs:change.proofs,full:true},42),false)
  assert.equal(fastRefresh(undefined,42),false)
})

test('reject stale headers and an account change during full-block recovery',async()=>{
  assert.equal((await getHeader(wallet(),42)).hash,block.blockHash)
  for(const header of [{number:'0x2b'},{hash:'0xab'},{hash:null}]){
    await assert.rejects(getHeader(wallet({header}),42))
  }
  const w=wallet({indexed:null})
  await assert.rejects(w.read(async()=>{
    if(w.seen.some(([method,params])=>method==='eth_getBlockByNumber'&&params[1]))throw Error('wallet changed')
  }),/wallet changed/)
})

test('a grouped read checks every hash, shares the block lookup and rejects partial results',async()=>{
  const second={...mined,transactionHash:other}
  let blocks=0
  const read=async(method,params)=>{
    if(method==='eth_getTransactionReceipt')return null
    assert.equal(method,'eth_getBlockReceipts')
    assert.deepEqual(params,['0x2a'])
    blocks++
    return [second,mined]
  }
  const cache=new Map()
  const result=await Promise.all([mined,second].map(row=>batchReceipt(read,row,cache)))
  assert.deepEqual(result,[mined,second])
  assert.equal(blocks,1)
  await assert.rejects(batchReceipt(read,{...second,transactionHash:hex('11')},cache))
  await assert.rejects(batchReceipt(read,{...second,blockHash:hex('22')},cache))
  await assert.rejects(batchReceipt(read,{...second,status:'0x0'},cache))
})

const prior={id:'wallet-group-01'}
const groupResult={...prior,chainId:'0x14a34',status:200,version:'2.0.0',atomic:true}
const checkGroup=result=>inspectRequest(null,{async request(request){
  assert.deepEqual(request,{method:'wallet_getCallsStatus',params:[prior.id]})
  if(result instanceof Error)throw result
  return result
}},prior)

test('a single receipt for an atomic group is normalized without inventing missing evidence',()=>{
  const raw={...groupResult,receipts:{...mined,status:'0x01'},chainId:'0x014A34',status:'200'}
  assert.deepEqual(groupStatus(raw),{...groupResult,receipts:[mined]})
  assert.equal(groupStatus({...raw,atomic:false}).atomic,false)
  assert.equal(groupStatus({status:100}).receipts,undefined)
  assert.equal(groupStatus({chainId:'0x1'}).chainId,'0x1')
  assert.equal(raw.receipts.status,'0x01')
})
test('manual group review keeps all observed blocks for canonical farm reconciliation',async()=>{
  for(const status of [200,600]){
    const result={...groupResult,status,receipts:[mined,{...mined,blockNumber:'0x2b',blockHash:other}]}
    assert.deepEqual(await checkGroup(result),new Map([[42,block.blockHash],[43,other]]))
    await assert.rejects(checkGroup({...result,receipts:[mined,{...mined,blockHash:other}]}),{review:'conflict'})
  }
})
test('an unavailable batch ID can start a user-reviewed resync, never a receipt or a write',async()=>{
  for(const code of [5730,4200,-32601,-32602]){
    assert.deepEqual(await checkGroup(Object.assign(Error('No calls status'),{code})),new Map())
  }
  for(const result of [null,groupResult,{status:'CONFIRMED'}])assert.deepEqual(await checkGroup(result),new Map())
  for(const code of [4001,4100,4900,429]){
    await assert.rejects(checkGroup(Object.assign(Error('No response'),{code})),{code})
  }
})
test('a pending wallet response or conflicting account request cannot be dismissed',async()=>{
  for(const status of [100,'100','PENDING','0x64',150]){
    await assert.rejects(checkGroup({...groupResult,status}),{review:'pending'})
  }
  for(const patch of [{chainId:'0x1'},{id:'newer'}]){
    await assert.rejects(checkGroup({...groupResult,...patch}),{review:'conflict'})
  }
  assert.equal(sameRequest(prior,{...prior}),true)
  assert.equal(sameRequest(prior,{id:null}),false)
  assert.equal(sameRequest(prior,{id:'other'}),false)
  assert.equal(sameRequest({sync:true},{sync:true}),false)
  assert.equal(sameRequest({hash},{hash,expected:{to,digest:other}}),false)
  assert.equal(sameRequest({hash},{hash:other}),false)
})
test('manual single review distinguishes an unindexed hash from a known pending transaction',async()=>{
  assert.deepEqual(await inspectRequest(wallet({receipt:null,indexed:null}),null,{hash}),new Map())
  assert.deepEqual(await inspectRequest(wallet(),null,{hash}),new Map([[42,block.blockHash]]))
  await assert.rejects(inspectRequest(wallet({receipt:null,indexed:{...tx,blockNumber:null,blockHash:null}}),null,{hash}),{review:'pending'})
})

test('manual reconciliation only refreshes verified state, never signs or credits a wallet result',async()=>{
  const reads=[],verified=[],next={blockTag:43}
  const options={
    current:()=>prior,identity:async()=>{},canonical:(height,hash)=>verified.push([height,hash]),
    wallet:{request:async({method,params})=>{
      assert.equal(method,'wallet_getCallsStatus')
      assert.deepEqual(params,[prior.id])
      reads.push(method)
      return {...groupResult,receipts:[mined]}
    }},
    reload:async(key,change)=>{
      assert.equal(key,undefined)
      assert.deepEqual(change,{blockNumber:42,full:true})
      return next
    }
  }
  assert.equal(await reconcileRequest(prior,options),next)
  assert.deepEqual(verified,[[42,block.blockHash]])
  assert.equal(reads.length,2)
  for(const stale of [{session:true,...prior},{sync:true},{id:null},{id:'replacement'}])
    await assert.rejects(reconcileRequest(prior,{...options,current:()=>stale}),{review:'conflict'})
  await assert.rejects(reconcileRequest(prior,{...options,reload:async()=>({blockTag:41})}),/Waiting/)
  await assert.rejects(reconcileRequest(prior,{...options,canonical:()=>{throw Error('reorg')}}),/reorg/)
  let status=200
  await assert.rejects(reconcileRequest(prior,{...options,
    wallet:{request:()=>({...groupResult,status})},reload:()=>{status=100;return next}}),{review:'pending'})
  let record=prior
  await assert.rejects(reconcileRequest(prior,{...options,
    current:()=>record,reload:()=>{record={id:'other'};return next}}),{review:'conflict'})
})

test('manual transaction recovery preserves the original call commitment and never replaces a pending hash',async()=>{
  const record={hash,expected:{to,digest:other}},next={blockTag:42}
  const it={current:()=>record,identity:()=>{},provider:wallet(),reload:()=>next,
    canonical:()=>{},verifyTransaction:reviewed=>{assert.equal(reviewed,record);throw Error('call mismatch')}}
  await assert.rejects(reconcileRequest(record,it),/call mismatch/)
  assert.equal(await reconcileRequest(record,{...it,provider:wallet({receipt:null,indexed:null})}),next)
  await assert.rejects(reconcileRequest(record,{...it,provider:wallet({receipt:null,indexed:{...tx,blockNumber:null}})}),
    {review:'pending'})
})
