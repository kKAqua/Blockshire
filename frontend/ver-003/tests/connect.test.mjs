import {test} from 'node:test'
import assert from 'node:assert/strict'
import {authorize,readFailure,walletReads} from '../game/wallet-reads.mjs'

const chain='0x14a34'
const busy={code:-32603,message:'Internal JSON-RPC error.',data:{originalError:{code:429,message:'Too many requests'}}}
const read={method:'eth_call',params:[{to:'contract',data:'0xaabbccdd'},'0x42']}

test('a returning wallet needs no prompts, and fresh access or a network switch is requested only once',async()=>{
  for(const first of [true,false]){
    const calls=[]
    let network=first?'0x1':chain
    const wallet={async request({method}){
      calls.push(method)
      if(method==='eth_chainId')return network
      if(method==='eth_accounts')return first?[]:['player']
      if(method==='wallet_switchEthereumChain'){network=chain;return}
      if(method==='eth_requestAccounts')return ['player']
      assert.fail(method)
    }}
    const reads=walletReads(wallet)
    assert.equal(await authorize(wallet,reads,chain),'player')
    assert.deepEqual(calls,first?['eth_chainId','wallet_switchEthereumChain','eth_chainId','eth_accounts','eth_requestAccounts']:['eth_chainId','eth_accounts'])
    reads.close()
  }
})
test('a rejected connection never prompts twice',async()=>{
  let prompts=0
  const wallet={async request({method}){
    if(method==='eth_chainId')return chain
    if(method==='eth_accounts')return []
    prompts++
    throw Object.assign(Error('User rejected'),{code:4001})
  }}
  await assert.rejects(authorize(wallet,walletReads(wallet),chain),{code:4001})
  assert.equal(prompts,1)
})
test('a rate limit or lagging block retries just the failed read with its original tag',async()=>{
  const failures=[busy,new Error('header not found')]
  let calls=0
  const reads=walletReads({async request(input){
    assert.deepEqual(input,read)
    calls++
    if(failures.length)throw failures.shift()
    return '0x01'
  }},{backoff:0})
  assert.equal(await reads.request(read),'0x01')
  assert.equal(calls,3)
  assert.equal(readFailure({info:{error:busy}}),'temporary')
  reads.close()
})
test('timeouts are bounded and no signature or transaction can enter the retry queue',async()=>{
  let calls=0
  const reads=walletReads({request:()=>{calls++;return new Promise(()=>{})}},{timeout:5,backoff:0})
  for(const method of ['eth_requestAccounts','wallet_switchEthereumChain','personal_sign','eth_signTypedData_v4','wallet_sendCalls','eth_sendTransaction'])
    await assert.rejects(reads.request({method}),/Not a read/)
  assert.equal(calls,0)
  await assert.rejects(reads.request(read),{code:429})
  assert.equal(calls,4)
  reads.close()
})
test('wallet denials, bad parameters and actual contract reverts stop immediately',async()=>{
  for(const error of [{code:4001},{code:4901},{code:-32602},{code:3},{code:-32603,message:'Internal JSON-RPC error.',data:{originalError:{message:'execution reverted'}}}]){
    let attempts=0
    const reads=walletReads({async request(){attempts++;throw error}},{backoff:0})
    await assert.rejects(reads.request(read),e=>e===error)
    assert.equal(attempts,1)
  }
})
test('only four requests may run concurrently and closing discards all queued reads',async()=>{
  const jobs=[]
  const reads=walletReads({request:()=>new Promise(r=>jobs.push(r))})
  const results=Promise.allSettled(Array.from({length:40},()=>reads.request(read)))
  assert.equal(jobs.length,4)
  reads.close()
  for(const done of jobs)done('0x01')
  assert.ok((await results).every(r=>r.status==='rejected'))
  assert.equal(jobs.length,4)
})
