import test from 'node:test'
import assert from 'node:assert/strict'
import { waitReceipt, waitFinal } from './public/receipt-watch.mjs'

const row=Object.freeze({hash:'0x'+'ab'.repeat(32),action:'WishingPool'})
const receipt=Object.freeze({hash:row.hash,blockNumber:42,status:1})
function fixture(provider,options={}){
  const messages=[],states=[]
  const ctx={provider,wallet:{request:()=>assert.fail('No signing while waiting')},
    unchanged(){},waiting:on=>states.push(on),status:msg=>messages.push(msg),
    intervalMs:1,rpcTimeoutMs:500,receiptTimeoutMs:3000,finalTimeoutMs:3000,...options}
  return {ctx,messages,states}
}

test('watch the submitted hash through propagation, pending, mining and a changed receipt',async()=>{
  const receipts=[null,null,null,receipt,null,{...receipt,blockNumber:46}]
  const transactions=[null,{blockNumber:null},{blockNumber:42},null]
  const heads=[42,47]
  const hashes=[]
  const {ctx,messages,states}=fixture({
    getTransactionReceipt(hash){hashes.push(hash);return receipts.shift()},
    getTransaction(hash){hashes.push(hash);return transactions.shift()},
    getBlockNumber(){return heads.shift()}
  })
  const mined=await waitReceipt(ctx,row,24)
  assert.equal(mined.blockNumber,46)
  assert.deepEqual(hashes,Array(10).fill(row.hash))
  assert.deepEqual(states,[true,false])
  assert.match(messages[0],/第 24 项.*暂未找到/)
  assert.match(messages[1],/等待打包/)
  assert.match(messages[2],/同步回执/)
  assert.match(messages[3],/已打包.*42.*下一个区块/)
})

test('already mined transactions do not open a wait dialog, including reverted transactions',async()=>{
  const reverted={...receipt,status:0}
  const {ctx,states}=fixture({
    getTransactionReceipt:()=>reverted,getBlockNumber:()=>43,
    getBlock:tag=>{assert.equal(tag,'finalized');return {number:42}}
  })
  assert.equal(await waitReceipt(ctx,row,23),reverted)
  assert.deepEqual(await waitFinal(ctx,receipt,25),{number:42})
  assert.deepEqual(states,[])
})

test('finality uses only finalized blocks and reports the target after transient RPC errors',async()=>{
  const blocks=[null,40,41,42],tags=[]
  const {ctx,messages,states}=fixture({
    getBlock(tag){tags.push(tag);const number=blocks.shift();return number?{number}:null}
  })
  assert.equal((await waitFinal(ctx,receipt,25)).number,42)
  assert.deepEqual(tags,Array(4).fill('finalized'))
  assert.match(messages[0],/重试/)
  assert.match(messages[1],/第 25 项.*最终确认.*40.*42/)
  assert.match(messages[1],/网络最终确认.*当前区块 40，目标 42.*已等 \d+ 秒.*无需重复签名/)
  assert.match(messages[2],/41.*42/)
  assert.deepEqual(states,[true,false])
})

test('only the pre-bind check can use a safe block after explicit consent',async()=>{
  const tags=[],safeHeights=[41,42]
  let allowed=false
  const {ctx,states}=fixture({
    getBlock(tag){
      tags.push(tag)
      return tag==='finalized'?{number:40}:{number:safeHeights.shift(),hash:'safe'}
    }
  },{allowSafe:()=>allowed,status:()=>{allowed=true}})
  assert.deepEqual(await waitFinal(ctx,receipt,24),{number:42,hash:'safe',prebindSafe:true})
  assert.deepEqual(tags,['finalized','finalized','safe','finalized','safe'])
  assert.deepEqual(states,[true,false])
})

test('the safe option never bypasses finality for binding, failed transactions or missing consent',async()=>{
  for(const [n,status,consent] of [[25,1,true],[23,1,true],[24,0,true],[24,1,false],[24,1,'true'],[24,1,undefined]]){
    const tags=[]
    const {ctx}=fixture({
      getBlock(tag){tags.push(tag);return {number:40+tags.length}}
    },consent===undefined?{}:{allowSafe:()=>consent})
    assert.deepEqual(await waitFinal(ctx,{...receipt,status},n),{number:42})
    assert.deepEqual(tags,['finalized','finalized'])
  }
  const tags=[]
  const {ctx}=fixture({getBlock(tag){tags.push(tag);return {number:42}}},{allowSafe:()=>true})
  assert.deepEqual(await waitFinal(ctx,receipt,24),{number:42})
  assert.deepEqual(tags,['finalized'])
})

test('unsupported safe reads and withdrawing consent during the read fall back to finalized',async()=>{
  for(const mode of ['absent','unsupported','revoked']){
    let allowed=true
    const tags=[]
    const {ctx}=fixture({
      getBlock(tag){
        tags.push(tag)
        if(tag==='finalized')return {number:tags.length===1?40:43}
        if(mode==='absent')return null
        if(mode==='unsupported')throw Error('unsupported block tag')
        allowed=false
        return {number:42}
      }
    },{allowSafe:()=>allowed})
    assert.deepEqual(await waitFinal(ctx,receipt,24),{number:43})
    assert.deepEqual(tags,['finalized','safe','finalized'])
  }
})

test('aborting an optional safe read still pauses recovery immediately',async()=>{
  const control=new AbortController()
  const {ctx}=fixture({
    getBlock(tag){
      if(tag==='finalized')return {number:40}
      control.abort()
      return {number:42}
    }
  },{signal:control.signal,allowSafe:()=>true})
  await assert.rejects(waitFinal(ctx,receipt,24),{code:'WAIT_PAUSED'})
})

test('a stuck RPC times out and rate limits are retried without exposing raw provider errors',async()=>{
  let calls=0
  const {ctx,messages,states}=fixture({
    getTransactionReceipt(){
      if(++calls===1)return new Promise(()=>{})
      if(calls===2)throw Error('429 secret-endpoint')
      return receipt
    },
    getBlockNumber:()=>45
  },{rpcTimeoutMs:12})
  assert.equal(await waitReceipt(ctx,row,24),receipt)
  assert.equal(calls,3)
  assert.equal(messages.length,2)
  assert.doesNotMatch(messages.join(''),/secret-endpoint/)
  assert.deepEqual(states,[true,false])
})

test('bounded failures stop without accepting a foreign receipt or resending',async()=>{
  let calls=0
  const {ctx,states}=fixture({
    getTransactionReceipt(){calls++;return {...receipt,hash:'0x'+'00'.repeat(32)}},
    getBlockNumber:()=>100
  })
  await assert.rejects(waitReceipt(ctx,row,24),{code:'WAIT_RPC',message:/检查已有连接.*勿重发/})
  assert.equal(calls,5)
  assert.deepEqual(states,[true,false])
})

test('both deadlines stop pending work even when a read or delay would last longer',async()=>{
  const {ctx,states}=fixture({
    getTransactionReceipt:()=>null,getTransaction:()=>null,getBlock:()=>new Promise(()=>{})
  },{intervalMs:60000,receiptTimeoutMs:80,finalTimeoutMs:80})
  await assert.rejects(waitReceipt(ctx,row,24),{code:'WAIT_TIMEOUT',message:/交易确认超时/})
  assert.deepEqual(states,[true,false])
  await assert.rejects(waitFinal(ctx,receipt,25),{code:'WAIT_TIMEOUT',message:/最终确认超时/})
})

test('abort interrupts an in-flight read, ignores late results and closes the wait dialog',async()=>{
  const control=new AbortController()
  let resolveLate,reads=0
  const {ctx,states}=fixture({
    getTransactionReceipt(){
      if(++reads===1)return null
      return new Promise(resolve=>{resolveLate=resolve;control.abort()})
    },
    getTransaction:()=>({blockNumber:null}),
    getBlockNumber:()=>assert.fail('Late receipt must be ignored')
  },{signal:control.signal})
  await assert.rejects(waitReceipt(ctx,row,24),{code:'WAIT_PAUSED'})
  resolveLate(receipt)
  await assert.rejects(waitReceipt(ctx,row,24),{code:'WAIT_PAUSED'})
  assert.equal(reads,2)
  assert.deepEqual(states,[true,false])
})

test('pause and changed progress both stop read-only recovery without retries',async()=>{
  let reads=0,paused=false
  const {ctx,states}=fixture({getBlock(){reads++;return {number:40}}},
    {paused:()=>paused,status:()=>{paused=true}})
  await assert.rejects(waitFinal(ctx,receipt,25),{code:'WAIT_PAUSED',message:/检查已有连接/})
  assert.deepEqual(states,[true,false])
  paused=false
  ctx.unchanged=()=>{if(reads===2)throw Error('progress changed')}
  await assert.rejects(waitFinal(ctx,receipt,25),/progress changed/)
  assert.equal(reads,2)
})
