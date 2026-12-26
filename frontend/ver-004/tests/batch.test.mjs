import test from 'node:test'
import assert from 'node:assert/strict'
import {capability, sendBatch, resumeBatch, pendingBatch, acknowledgeUnknown} from '../game/batch.mjs'

const chainId = '0x14a34'
const id = '0x' + 'dc'.repeat(32)
const version = '2.0.0'
const calls = ['0x1249c58b','0x095ea7b3','0xaabbccdd'].map((data,i)=>({to:'0x'+(i===2?'bb':'aa').repeat(20),data}))
const receipt = {status:'0x1',blockHash:'0x'+'65'.repeat(32),transactionHash:'0x'+'ef'.repeat(32)}
const success = {chainId,id,version,status:200,atomic:true,receipts:[receipt]}
const waiting = {chainId,id,version,status:100,atomic:true}
const fast = {pollMs:1,timeoutMs:200}
const fault = code => () => { throw Object.assign(Error('RPC'),{code}) }
const pendingFailure = e => e.pending === true && e.id === id
let next = 0
function fixture() {
  const account = '0x' + (++next).toString(16).padStart(40,'a')
  const seen = []
  const methods = {
    eth_accounts:()=>[account],
    eth_chainId:()=>chainId,
    wallet_getCapabilities:()=>({[chainId]:{atomic:{status:'supported'}}}),
    wallet_sendCalls:()=>({id}),
    wallet_getCallsStatus:()=>success,
    eth_getTransactionReceipt:()=>receipt,
  }
  const wallet = {
    async request({method,params}){
      seen.push([method,params])
      assert.ok(method in methods,'Unexpected RPC '+method)
      return methods[method](params)
    }
  }
  const writes = () => seen.filter(([name])=>/send|sign/i.test(name))
  const send = options=>sendBatch(wallet,account,calls,{...fast,...options})
  const resume = options=>resumeBatch(wallet,account,id,{...fast,...options})
  return {wallet,account,seen,methods,writes,send,resume}
}

test('capability discovery uses only the active account and Base Sepolia',async()=>{
  const {wallet,account,methods,seen,writes}=fixture()
  assert.equal(await capability(wallet,account),'supported')
  assert.deepEqual(seen.at(-1),['wallet_getCapabilities',[account,[chainId]]])
  methods.wallet_getCapabilities=()=>({'0x14A34':{atomic:{status:'ready'}}})
  assert.equal(await capability(wallet,account),'ready')
  methods.wallet_getCapabilities=()=>({'0x0':{atomic:{status:'supported'}},[chainId]:{atomic:{status:'unsupported'}}})
  assert.equal(await capability(wallet,account),'unsupported')
  methods.wallet_getCapabilities=()=>({'0x1':{atomic:{status:'supported'}}})
  assert.equal(await capability(wallet,account),'unsupported')
  methods.wallet_getCapabilities=fault(-32601)
  assert.equal(await capability(wallet,account),'unsupported')
  assert.deepEqual(writes(),[])
})

test('one ordered atomic request, ID persisted before polling, confirmation returned after inclusion',async()=>{
  const {account,methods,writes,send}=fixture()
  let count=0, observed
  const updates=[]
  methods.wallet_getCallsStatus=([batch])=>{
    assert.equal(batch,id)
    assert.deepEqual(pendingBatch(account),{id})
    return count++ ? success : waiting
  }
  const result=await send({onId:x=>{observed=x},onStatus:msg=>updates.push(msg)})
  assert.equal(observed,id)
  assert.deepEqual(result,{id,receipts:[receipt]})
  assert.equal(pendingBatch(account),null)
  assert.equal(count,2)
  assert.equal(updates.length,3)
  assert.deepEqual(writes(),[['wallet_sendCalls',[{version,chainId,from:account,atomicRequired:true,
    calls:calls.map(x=>({...x,value:'0x0'}))}]]])
})

test('wallet upgrade must be reviewed if capability changed, refusals do not trigger another transaction',async()=>{
  const {methods,writes,send,account}=fixture()
  methods.wallet_getCapabilities=()=>({[chainId]:{atomic:{status:'ready'}}})
  await assert.rejects(send({expectedCapability:'supported'}),/upgrade/)
  assert.equal(writes().length,0)
  for(const code of [4001,5750,5760,4100,-32601,-32602]) {
    const n=writes().length
    methods.wallet_sendCalls=fault(code)
    await assert.rejects(send(),{code})
    assert.equal(pendingBatch(account),null)
    assert.equal(writes().length,n+1)
  }
  methods.wallet_getCapabilities=()=>({})
  const n=writes().length
  await assert.rejects(send(),{code:5760})
  assert.equal(writes().length,n)
})

test('prevent wrong accounts, wrong networks, malformed calldata and native value before any write',async()=>{
  const {wallet,account,methods,writes,send}=fixture()
  methods.eth_chainId=()=> '0x1'
  await assert.rejects(send(),/Base Sepolia/)
  methods.eth_chainId=()=>chainId
  methods.eth_accounts=()=>[]
  await assert.rejects(send(),/account/)
  methods.eth_accounts=()=>[account]
  for(const bad of [[],[{...calls[0],value:5n}],[{...calls[0],data:'0x123'}],[{...calls[0],to:'0x0'}]])
    await assert.rejects(sendBatch(wallet,account,bad))
  methods.wallet_getCapabilities=()=>{
    methods.eth_accounts=()=>['0x'+'ef'.repeat(20)]
    return {[chainId]:{atomic:{status:'supported'}}}
  }
  await assert.rejects(send(),/account/)
  assert.equal(writes().length,0)
})

test('pending status survives timeout and blocks resend, recovery is read only',async()=>{
  const {send,account,methods,resume,writes}=fixture()
  methods.wallet_getCallsStatus=()=>waiting
  await assert.rejects(send({timeoutMs:18}),pendingFailure)
  assert.deepEqual(pendingBatch(account),{id})
  assert.equal(await acknowledgeUnknown(account),false)
  await assert.rejects(send(),pendingFailure)
  methods.wallet_getCallsStatus=fault(5730)
  await assert.rejects(resume(),pendingFailure)
  assert.equal(writes().length,1)
  methods.wallet_getCallsStatus=()=>success
  assert.deepEqual(await resume(),{id,receipts:[receipt]})
  assert.equal(pendingBatch(account),null)
  assert.equal(writes().length,1)
})

test('a stalled status request times out safely, no resend after an account switch',async()=>{
  const {send,account,methods,resume,writes}=fixture()
  methods.wallet_getCallsStatus=()=>new Promise(()=>{})
  await assert.rejects(send({timeoutMs:17}),pendingFailure)
  methods.eth_accounts=()=>[]
  await assert.rejects(resume(),pendingFailure)
  assert.equal(writes().length,1)
  assert.deepEqual(pendingBatch(account),{id})
})

test('mismatched, partial or unconfirmed results never authorize an automatic retry',async()=>{
  for(const change of [{status:600},{chainId:'0x1'},{id:'unrelated'},{atomic:false},{receipts:[]},
      {receipts:[{...receipt,status:'0x0'}]},{status:500},{status:400},{version:'1.0'}]) {
    const {methods,send,writes}=fixture()
    methods.wallet_getCallsStatus=()=>({...success,...change})
    await assert.rejects(send(),pendingFailure)
    await assert.rejects(send(),pendingFailure)
    assert.equal(writes().length,1)
  }
  const {methods,send,writes}=fixture()
  methods.eth_getTransactionReceipt=()=>({...receipt,blockHash:'0x'+'45'.repeat(32)})
  await assert.rejects(send(),pendingFailure)
  assert.equal(writes().length,1)
})

test('an RPC error cannot stand in for a confirmed failed batch',async()=>{
  const {methods,send,writes,account}=fixture()
  methods.wallet_getCallsStatus=()=>{throw {terminal:true,code:500}}
  await assert.rejects(send(),pendingFailure)
  assert.deepEqual(pendingBatch(account),{id})
  await assert.rejects(send(),pendingFailure)
  assert.equal(writes().length,1)
})

test('definitive off-chain failures and full reverts reset only the pending marker',async()=>{
  for(const status of [400,500]){
    const {account,methods,send,writes}=fixture()
    methods.wallet_getCallsStatus=()=>({...waiting,status})
    await assert.rejects(send(),{code:status,terminal:true})
    assert.equal(writes().length,1)
    assert.equal(pendingBatch(account),null)
  }
})

test('a timeout during submission with no ID requires manual review, including after reload',async t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const store=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem(k,v){store.set(k,v)},getItem(k){return store.get(k)},removeItem(k){store.delete(k)}
  }})
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage})
  const {wallet,account,methods,send,writes}=fixture()
  const previous='blockshire:ver-003-rc5:84532:batch:v1:'+account
  store.set(previous,JSON.stringify({id}))
  assert.equal(pendingBatch(account),null)
  methods.wallet_sendCalls=fault(-32000)
  await assert.rejects(send(),{pending:true,id:null})
  assert.equal(store.get(previous),JSON.stringify({id}))
  assert.ok(store.has('blockshire:ver-004-rc7:84532:batch:v1:'+account))
  const fresh=await import('../game/batch.mjs?reloaded')
  assert.deepEqual(fresh.pendingBatch(account),{id:null})
  await assert.rejects(fresh.sendBatch(wallet,account,calls),{pending:true,id:null})
  assert.equal(await fresh.acknowledgeUnknown(account),true)
  assert.equal(writes().length,1)
  assert.equal(pendingBatch(account),null)
  methods.wallet_sendCalls=()=>({id})
  methods.wallet_getCallsStatus=()=>waiting
  await assert.rejects(send({timeoutMs:12}),pendingFailure)
  assert.deepEqual(fresh.pendingBatch(account),{id})
  methods.wallet_getCallsStatus=()=>success
  await fresh.resumeBatch(wallet,account,id,fast)
  assert.equal(pendingBatch(account),null)
  assert.equal(writes().length,2)
})

test('concurrent duplicate requests are suppressed and every receipt must be included',async()=>{
  const {send,methods,writes}=fixture()
  const second = {...receipt,transactionHash:'0x'+'23'.repeat(32)}
  let lookups=0
  methods.wallet_getCallsStatus=()=>({...success,receipts:[receipt,second]})
  methods.eth_getTransactionReceipt=([h])=> {
    ++lookups
    if(lookups===2) return null
    return h===receipt.transactionHash ? receipt : second
  }
  const result=send()
  await assert.rejects(send(),{pending:true})
  assert.deepEqual((await result).receipts,[receipt,second])
  assert.equal(lookups,4)
  assert.equal(writes().length,1)
})

test('fast follow-up status reads account for wallet latency and return to normal cadence',async t=>{
  const {send,methods,writes}=fixture()
  const checks=[]
  const original=globalThis.setTimeout
  let now=10000
  t.mock.method(Date,'now',()=>now)
  t.mock.method(globalThis,'setTimeout',(fn,delay,...args)=>{
    if(delay<=1200){
      now+=delay
      return original(fn,0,...args)
    }
    return original(fn,delay,...args)
  })
  methods.wallet_getCallsStatus=()=>{
    checks.push(now)
    now+=100
    return checks.length===4?success:waiting
  }
  await send({pollMs:1200,timeoutMs:10000})
  assert.deepEqual(checks,[10000,10450,11250,12450])
  assert.equal(writes().length,1)
})

test('switching accounts during a terminal reply keeps the original pending marker',async()=>{
  const {methods,send,account,writes,resume}=fixture()
  methods.wallet_getCallsStatus=()=>{
    methods.eth_accounts=()=>[]
    return {...waiting,status:400}
  }
  await assert.rejects(send(),pendingFailure)
  assert.deepEqual(pendingBatch(account),{id})
  methods.eth_accounts=()=>[account]
  methods.wallet_getCallsStatus=()=>success
  await resume()
  assert.equal(pendingBatch(account),null)
  assert.equal(writes().length,1)
})
