import test from 'node:test'
import assert from 'node:assert/strict'
import {limitedRead,chooseReadSource,checkWallet,reviewUnknown} from './health.mjs'

const account='0x0000000000000000000000000000000000000011'
const ops={eth_chainId:'0x14a34',eth_accounts:[account],eth_blockNumber:'0x11',eth_getBlockByNumber:{hash:'verified'},eth_getCode:'0xabc1'}
const rpc=(values={})=>async(method)=>({...ops,...values})[method]
const good=rpc(), bad=async()=>{throw Error('unavailable')}

test('only read calls may be probed',async()=>{
 let calls=0
 for(const method of ['eth_sendTransaction','wallet_sendCalls','wallet_switchEthereumChain']){
  await assert.rejects(limitedRead(async()=>calls++,method))
 }
 assert.equal(calls,0)
 await assert.rejects(limitedRead(()=>new Promise(()=>{}),'eth_getCode',[],3))
})
test('independent snapshot survives wallet failure and rejects wrong networks',async()=>{
 const sources=[{name:'offline',send:bad},{name:'wrong',send:rpc({eth_chainId:'0x1'})},{name:'ok',send:good}]
 const out=await chooseReadSource(sources,async send=>{assert.equal(send,good);return 'snapshot'},()=>{})
 assert.equal(out.name,'ok');assert.equal(out.snapshot,'snapshot')
 await assert.rejects(chooseReadSource(sources.slice(0,2),async()=>true,()=>{}))
})
test('complete scan retries from a different source on a partial outage',async()=>{
 const order=[]
 const out=await chooseReadSource([{name:'A',send:good},{name:'B',send:good}],async()=>{
  if(order.length===1)throw Error('truncated')
  return 5
 },x=>order.push(x))
 assert.equal(out.snapshot,5);assert.equal(order.length,2)
})
test('preflight needs the same operator, chain, block and deployed contract',async()=>{
 const probe=send=>checkWallet(send,account,'Genesis',{block:17,hash:'verified'})
 assert.equal(await probe(good),'0xabc1')
 for(const values of [{eth_chainId:'0x1'},{eth_getCode:'0x'},{eth_accounts:[]},{eth_getBlockByNumber:{hash:'fork'}}]){
  await assert.rejects(probe(rpc(values)))
 }
 await assert.rejects(probe(bad))
})
test('an unknown request stays locked until explicit user review of this wallet and chain',async()=>{
 let acknowledgements=0
 const safe={account,send:good,confirmed:true,pending:()=>({id:null}),acknowledge:async()=>!!++acknowledgements}
 for(const variant of [{confirmed:false},{pending:()=>({id:'known'})},{pending:()=>null},{send:bad},{send:rpc({eth_chainId:'0x1'})},{send:rpc({eth_accounts:['0xdead']})},{acknowledge:async()=>false}]){
  await assert.rejects(reviewUnknown({...safe,...variant}))
 }
 assert.equal(acknowledgements,0)
 await reviewUnknown(safe)
 assert.equal(acknowledgements,1)
})