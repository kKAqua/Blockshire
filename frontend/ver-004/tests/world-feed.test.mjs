import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorldFeed} from '../game/world-feed.mjs'

const home={target:'0x'+'42'.repeat(20),interface:{
  encodeFunctionData:(key,args)=>{assert.equal(key,'currentWorld');assert.deepEqual(args,[1n]);return '0x1234'},
  decodeFunctionResult:(key,raw)=>{assert.equal(key,'currentWorld');assert.equal(raw,'0x0022');return [{season:1n},0n]}
}}
function fixture(network='0x14a34'){
  const calls=[]
  const read=createWorldFeed(home,async(url,request)=>{
    assert.equal(url,'https://sepolia.base.org')
    assert.equal(request.credentials,'omit')
    assert.equal(request.referrerPolicy,'no-referrer')
    assert.equal(request.redirect,'error')
    const {method,id,jsonrpc,params}=JSON.parse(request.body)
    calls.push([method,params])
    const result={eth_chainId:network,eth_blockNumber:'0x100',eth_call:'0x0022'}[method]
    return {ok:true,json:async()=>({id,jsonrpc,result})}
  })
  return {read,calls}
}
test('public requests reveal only the public design and the world contract',async()=>{
  const {read,calls}=fixture()
  assert.equal((await read(1n,240)).blockTag,256)
  assert.deepEqual(calls,[['eth_chainId',[]],['eth_blockNumber',[]],['eth_call',[{to:home.target,data:'0x1234'},'0x100']]])
  assert.equal(await read(1n,256),null)
  assert.equal(calls.length,4)
})
test('a different network never gets a contract query',async()=>{
  const {read,calls}=fixture('0x1')
  await assert.rejects(read(1n,240),/Wrong network/)
  assert.equal(calls.length,2)
})

