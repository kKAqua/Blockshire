import test from 'node:test'
import assert from 'node:assert/strict'
import {readConfirmedSnapshot,verifyBlock} from '../game/confirmed-refresh.mjs'

const hash='0x'+'ab'.repeat(32)
const state={blockTag:101,live:{blockTag:104}}
function rpc(head,lookup=number=>({number,hash})){
  const reads=[]
  return {
    reads,
    async send(method,params){
      assert.equal(method,'eth_blockNumber')
      assert.deepEqual(params,[])
      return '0x'+head.toString(16)
    },
    async getBlock(height){
      reads.push(height)
      return lookup(height,reads.length)
    }
  }
}

test('ordinary reloads respect the current game state and live clock even on a slower node',async()=>{
  for(const [current,minimum] of [[{blockTag:101},101],[state,104]]){
    const provider=rpc(100)
    const next=await readConfirmedSnapshot({provider,state:current},async at=>at)
    assert.equal(next.blockTag,minimum)
    assert.deepEqual(provider.reads,[minimum,minimum])
  }
})

test('a confirmed receipt also protects full and scoped refreshes while its read is pending',async()=>{
  const pending={blockNumber:108}
  for(const change of [undefined,{scope:'camp'},{blockNumber:107}]){
    const provider=rpc(102)
    const next=await readConfirmedSnapshot({provider,state,change,pending},async at=>at)
    assert.equal(next.blockTag,108)
    assert.deepEqual(provider.reads,[108,108])
  }
})

test('read at or beyond the receipt block and prefer a newer head',async()=>{
  for(const head of [102,111]){
    const provider=rpc(head),change={blockNumber:109}
    const next=await readConfirmedSnapshot({provider,state,change},async at=>at)
    assert.equal(next.blockTag,Math.max(109,head))
  }
})

test('a lagging node cannot substitute a lower block and retrying only reads state',async()=>{
  const pending=Object.freeze({blockNumber:108})
  let reads=0
  const read=async at=>{reads++;return at}
  for(const stale of [null,{number:103,hash}]){
    const provider=rpc(103,()=>stale)
    await assert.rejects(readConfirmedSnapshot({provider,state,pending},read),/confirmed block/)
    assert.equal(reads,0)
    assert.deepEqual(provider.reads,[108])
  }
  const next=await readConfirmedSnapshot({provider:rpc(108),state,pending},read)
  assert.equal(next.blockTag,108)
  assert.equal(reads,1)
})

test('a full snapshot is discarded if its block changes while reading',async()=>{
  const provider=rpc(104,(number,n)=>({number,hash:n===1?hash:'0x'+'cd'.repeat(32)}))
  await assert.rejects(readConfirmedSnapshot({provider,state},async at=>at),/matching Base Sepolia block/)
  assert.deepEqual(provider.reads,[104,104])
})

test('confirmation verification rejects missing hashes and wrong block heights',async()=>{
  await assert.rejects(verifyBlock(rpc(110),110,null),/Invalid/)
  await assert.rejects(verifyBlock(rpc(110),110,'0x1234'),/Invalid/)
  await assert.rejects(verifyBlock(rpc(110,()=>({number:109,hash})),110,hash),/matching/)
  await verifyBlock(rpc(110),110,hash.toUpperCase())
})
