import test from 'node:test'
import assert from 'node:assert/strict'
import {Interface,getCreate2Address,getCreateAddress,id,keccak256,toBeHex} from 'ethers'
import {releaseTag,publicActions,circleUSDC,fundIndex} from './deploy-core.mjs'
import {combined,extensionCalls,prepareFinal,proxy,proxyCode,recoverBase,recoverFinal,sendRecorded,verifyFinal} from './public/atomic-deploy.mjs'
import {compatibleProgress,readExtension} from './public/extension.mjs'

const address=n=>toBeHex(n,20)
const abi={Genesis:['function setPrice(address,uint256)','event QuoteChanged(address indexed token,uint256 price,uint256 version)',
  'function bindWishingPool(address)','event WishingPoolBound(address indexed pool)']}
const iface=new Interface(abi.Genesis)
const artifacts=Object.fromEntries(['Furniture','WishingPool'].map((name,i)=>[name,{
  bytecode:{object:'0x600'+i},abi:['constructor(address,address)']}]))
const m={deployer:address(10),roundId:id('fresh'),tag:releaseTag,profile:'sepolia',chainId:84532,
  budgetWei:'3900',addresses:{USDC:circleUSDC,Genesis:address(11),Houses:address(12),RoundRandomness:address(13)},
  receipts:publicActions.slice(0,fundIndex).map((action,i)=>({action,hash:id(action),block:i+1}))}
const request={version:'2.0.0',atomicRequired:true,chainId:'0x14a34',from:m.deployer,calls:[
  {to:m.addresses.RoundRandomness,value:'0xf3c'},
  {to:m.addresses.Genesis,value:'0x0',data:iface.encodeFunctionData('setPrice',[circleUSDC,1000000n])}]}
const provider={getBlockNumber:async()=>123,getCode:async x=>x===proxy?proxyCode:'0x'}
const hash=id('receipt'),blockHash=id('block')
const base={...m,receipts:[...m.receipts,...publicActions.slice(fundIndex).map(action=>({action,hash,block:21,blockHash}))]}
const tx={from:address(14),to:address(15),value:0n,data:'0x1234',chainId:84532n,blockHash,blockNumber:21,hash}
const digest='e'.repeat(64)

test('one atomic request combines funding, activation, the two CREATE2 calls and the binding',async()=>{
  const full=await prepareFinal(provider,m,abi,artifacts,request)
  assert.equal(full.atomicRequired,true)
  assert.equal(full.calls.length,5)
  assert.deepEqual(full.calls.slice(0,2),request.calls)
  assert.equal(request.calls.length,2)
  assert.equal(full.calls.reduce((v,c)=>v+BigInt(c.value),0n),3900n)
  const [,,decor,pool,binding]=full.calls
  const derive=call=>getCreate2Address(proxy,m.roundId,keccak256('0x'+call.data.slice(66)))
  for(const c of [decor,pool]){
    assert.equal(c.to,proxy)
    assert.equal(c.data.slice(0,66),m.roundId)
  }
  assert.equal(pool.data.slice(-40),derive(decor).slice(2).toLowerCase())
  assert.equal(binding.to,m.addresses.Genesis)
  assert.equal(binding.data,iface.encodeFunctionData('bindWishingPool',[derive(pool)]))
  assert.equal((await extensionCalls(m,abi,artifacts)).apparel,getCreateAddress({from:derive(pool),nonce:1}))
})

test('incompatible proxy, occupied target, wrong network, modified value and non-atomic mode abort before submission',async()=>{
  for(const bad of [{...provider,getCode:async()=> '0x'},{...provider,getCode:async()=>proxyCode}])
    await assert.rejects(prepareFinal(bad,m,abi,artifacts,request))
  for(const mutate of [r=>r.calls[0].value='0x0',r=>r.atomicRequired=false,r=>r.from=address(2),
    r=>r.chainId='0x1',r=>r.calls[1].data='0x',r=>r.calls.push(r.calls[0])]){
    const r=structuredClone(request);mutate(r)
    await assert.rejects(prepareFinal(provider,m,abi,artifacts,r))
  }
})

test('a receipt after step 20 restores all five actions, requiring pinned proxy and canonical Genesis logs',async()=>{
  const {pool}=await extensionCalls(m,abi,artifacts)
  const logs=[iface.encodeEventLog(iface.getEvent('QuoteChanged'),[circleUSDC,1000000n,1n]),
    iface.encodeEventLog(iface.getEvent('WishingPoolBound'),[pool])].map(x=>({...x,address:m.addresses.Genesis}))
  const receipt={...tx,index:0,contractAddress:null,status:1,logs}
  const p={...provider,getBlock:async()=>({hash:blockHash,transactions:[hash]}),
    getTransaction:async()=>tx,getTransactionReceipt:async()=>receipt}
  const rows=await recoverFinal(p,base,abi)
  assert.ok(combined(base,rows))
  const result=await verifyFinal(p,base,abi,artifacts,rows,receipt)
  assert.ok(result.receipts.every(r=>r.hash===hash&&r.gas==='0'))
  assert.equal(readExtension({...base,extension:{receipts:result.receipts,digest}},digest).length,3)
  for(const bad of [logs.toReversed(),logs.slice(0,1),[...logs,logs[0]],[logs[0],{...logs[1],address:tx.from}]])
    await assert.rejects(verifyFinal(p,base,abi,artifacts,rows,{...receipt,logs:bad}))
  for(const bad of [rows.slice(0,2),[rows[0],rows[1],{...rows[2],hash:id('other')}]]){
    assert.equal(combined(base,bad),false)
    assert.throws(()=>readExtension({...base,extension:{digest,receipts:bad}},digest))
  }
})

test('journal blocks ambiguous repeats and only restores the exact ordered base request',async()=>{
  let marker,restored=0,sends=0
  const save=record=>{marker=structuredClone(record)}
  const inject=request=>sendRecorded({request},{method:'wallet_sendCalls'},m,save,()=>restored++)
  await assert.rejects(inject(async()=>{sends++;assert.equal(marker.sending.index,fundIndex);throw Error('unknown result')}))
  assert.equal(restored,0)
  assert.ok(!compatibleProgress(marker,m))
  await assert.rejects(recoverBase(provider,marker,''))
  const reconstructed=await recoverBase({getTransactionReceipt:async()=>({status:1,hash})},marker,hash)
  assert.deepEqual(reconstructed.receipts.slice(-2),publicActions.slice(-2).map(action=>({action,hash})))
  assert.equal(sends,1)
  assert.ok(compatibleProgress(marker,reconstructed))
  await assert.rejects(inject(async()=>{throw Object.assign(Error('denied'),{code:4001})}))
  assert.equal(restored,1)
  await sendRecorded({request:async()=>hash},{method:'eth_sendTransaction'},{...m,receipts:[]},save,()=>restored++)
  const p={getTransactionReceipt:async()=>({status:1,hash,from:m.deployer,to:null,contractAddress:address(31)})}
  assert.equal((await recoverBase(p,marker,'')).addresses.EstateFactory,address(31))
  await assert.rejects(recoverBase(p,marker,id('another')))
})
