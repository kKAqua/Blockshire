import test from 'node:test'
import assert from 'node:assert/strict'
import * as ethers from '../ethers.min.js'
import {walletDelivery} from '../game/sealed-wallet.mjs'
import {createSealed,sealedABI} from '../game/sealed-service.mjs'

const abi=new ethers.Interface(sealedABI)
const address='0x'+'1'.repeat(40),genesis='0x'+'2'.repeat(40),account='0x'+'3'.repeat(40)
const runtime='0x6060',config={address,codeHash:ethers.keccak256(runtime)}
const hash='0x'+'4'.repeat(64),blockHash='0x'+'5'.repeat(64)
const key='0x'+'6'.repeat(64)
const data=abi.encodeFunctionData('revokeKey',[key])
function fixture(){
  const sent=[],tx={chainId:84532n,status:1,value:0n,to:address,from:account,hash,blockNumber:40,blockHash,data}
  const opts={account,genesis,config,identity:async()=>{},allowed:()=>true,delay:async()=>{},
    wallet:{async request(call){sent.push(call);return hash}},
    provider:{
      async getNetwork(){return {chainId:84532n}},
      async getCode(){return runtime},
      async call(call){return call.data===abi.encodeFunctionData('genesis')?abi.encodeFunctionResult('genesis',[genesis]):'0x'},
      async getBlockNumber(){return 41},
      async getTransactionReceipt(){return tx},
      async getBlock(){return {hash:blockHash}},
      async getTransaction(){return tx}
    }}
  return {opts,tx,sent}
}
test('sealed call is simulated and matched against a zero-value Base Sepolia receipt',async()=>{
  const {opts,sent}=fixture()
  const send=walletDelivery(opts)
  assert.ok(await send({to:address,data}))
  assert.deepEqual(sent,[{method:'eth_sendTransaction',params:[{from:account,to:address,chainId:'0x14a34',data}]}])
  for(const args of [[key,['0x'+'12'.repeat(32),2n**64n-1n,2]]]){
    const {opts,tx}=fixture()
    tx.data=abi.encodeFunctionData('updatePublicKey',args)
    assert.equal(await walletDelivery(opts)({to:address,data:tx.data}),true)
  }
})
test('reject a stale session, wrong binding, network, simulation or call before asking the wallet',async()=>{
  for(const change of [
    o=>o.allowed=()=>false,o=>o.identity=async()=>{throw Error('switch')},
    o=>o.provider.getCode=async()=>'0x1111',o=>o.provider.getNetwork=async()=>({chainId:1n}),
    o=>o.provider.call=async()=>abi.encodeFunctionResult('genesis',[address]),
    o=>o.provider.call=async()=>{throw Error('revert')}
  ]){
    const {opts,sent}=fixture()
    change(opts)
    await assert.rejects(walletDelivery(opts)({to:address,data}))
    assert.equal(sent.length,0)
  }
  const {opts,sent}=fixture()
  for(const change of [{to:genesis},{data:'0x095ea7b3'},{data:abi.encodeFunctionData('genesis')},{data:data+'00'}])
    await assert.rejects(walletDelivery(opts)({to:address,data,...change}))
  assert.equal(sent.length,0)
})
test('an unrelated receipt cannot confirm a letter or a key update',async()=>{
  const {opts,tx}=fixture()
  tx.value=1n
  await assert.rejects(walletDelivery(opts)({to:address,data}),{code:'CALL_MISMATCH'})
})
test('no duplicate transaction after timeout, even if the dialog was reopened',async()=>{
  const {opts,sent,tx}=fixture()
  opts.provider.getTransactionReceipt=async()=>null
  await assert.rejects(walletDelivery(opts)({to:address,data}),/pending/)
  await assert.rejects(walletDelivery(opts)({to:address,data}),/pending/)
  opts.provider.getTransactionReceipt=async()=>tx
  await assert.rejects(walletDelivery(opts)({to:address,data}),/Previous action confirmed/)
  assert.equal(sent.length,1)
})
test('without a sealed deployment it stays unavailable, independently of ordinary mail',()=>{
  assert.equal(createSealed({account,genesis,ethers}).configured,false)
  assert.equal(createSealed({account,genesis,ethers,config:{address:genesis,codeHash:config.codeHash}}).configured,false)
})
test('feedback submits only the reviewed target and envelope and checks the exact receipt',async()=>{
  const expected=abi.encodeFunctionData('sendFeedback',[genesis,key,blockHash,'0x1234'])
  const {opts,sent,tx}=fixture()
  tx.data=expected
  assert.equal(await walletDelivery(opts)({to:address,data:expected}),true)
  assert.deepEqual(sent,[{method:'eth_sendTransaction',params:[{from:account,to:address,chainId:'0x14a34',data:expected}]}])
  tx.data=abi.encodeFunctionData('sendFeedback',[address,key,blockHash,'0x1234'])
  await assert.rejects(walletDelivery(opts)({to:address,data:expected}),{code:'CALL_MISMATCH'})
})
test('only the administrator sees the Dashboard feedback inbox, even without social sync',async()=>{
  const {mailPanel}=await import('../../../contracts/ver-005/admin/mail.mjs')
  const panel=owner=>mailPanel({s:{account,owners:{Genesis:owner}},live:{account,social:{configured:false}},
    btn:(cmd,title)=>cmd+' '+title,head:(_,tools)=>tools,tag:()=>''})
  assert.match(panel(account),/mailFeedback 玩家反馈/)
  assert.doesNotMatch(panel(address),/mailFeedback/)
})
