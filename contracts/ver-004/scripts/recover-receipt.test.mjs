import test from 'node:test'
import assert from 'node:assert/strict'
import { getCreateAddress, id, toBeHex } from 'ethers'
import { publicActions, releaseTag } from './deploy-core.mjs'
import { recoverReceipt } from './public/recover-receipt.mjs'

const blockHash=n=>id('block'+n)
const old=id('pending'), replacement=id('speed up')
const account=toBeHex(1,20), genesis=toBeHex(2,20)
const actions=['Furniture','WishingPool','bindWishingPool']
function scenario(n=1,hash=replacement) {
  const m={tag:releaseTag,profile:'sepolia',chainId:84532,deployer:account,addresses:{Genesis:genesis},
    receipts:publicActions.map((action,i)=>({action,hash:id(action),block:i+1,blockHash:blockHash(i+1)}))}
  const rows=actions.slice(0,n).map((action,i)=>({action,hash:i===n-1?old:id(action)}))
  const expectedTx={data:'0x60011234',...n===3?{to:genesis}:{}}
  const prev=rows.at(-2)??m.receipts.at(-1)
  const before={hash:prev.hash,blockNumber:21+n,blockHash:blockHash(21+n),status:1,index:0}
  const source={chainId:84532n,value:0n,from:account,to:expectedTx.to??null,data:expectedTx.data}
  const previous={...source,...before,nonce:n+22}
  const original={...source,hash:old,nonce:n+23,blockNumber:null,blockHash:null}
  const tx={...original,hash,blockNumber:22+n,blockHash:blockHash(22+n)}
  const receipt={...tx,status:1,index:0,contractAddress:n===3?null:getCreateAddress(tx)}
  const provider={
    chain:84532,tip:30,final:27,original,
    async send(method){assert.equal(method,'eth_chainId');return this.chain},
    async getBlockNumber(){return this.tip},
    async getTransaction(key){return key===tx.hash?tx:key===old?this.original:key===prev.hash?previous:null},
    async getTransactionReceipt(key){return key===hash?receipt:key===old?this.origReceipt:key===prev.hash?before:null},
    async getBlock(tag){
      const number=tag==='finalized'?this.final:tag
      const transactions=[]
      if(number===before.blockNumber)transactions[0]=prev.hash
      if(number===22+n)transactions[0]=hash
      return {number,hash:blockHash(number),transactions}
    }
  }
  const run=(manual=hash)=>recoverReceipt(provider,m,rows,manual,expectedTx)
  return {run,rows,receipt,tx,expectedTx,provider,previous,original,before}
}

test('a confirmed speed-up replaces only the final extension hash, without mutating the record',async()=>{
  for(const n of [1,2,3]) {
    const f=scenario(n)
    const saved=structuredClone(f.rows)
    const wanted=[...saved.slice(0,-1),{action:actions[n-1],hash:replacement}]
    assert.deepEqual(await f.run(),{rows:wanted})
    assert.deepEqual(f.rows,saved)
    f.provider.original=null
    assert.deepEqual(await f.run(),{rows:wanted})
    f.receipt.status=0
    await assert.rejects(f.run(),/成功/)
  }
})
test('a finalized failure of this exact operation rolls back one hash only',async()=>{
  for(const n of [1,2,3]) {
    const f=scenario(n,old)
    assert.deepEqual(await f.run(''),{rows:f.rows})
    f.receipt.status=0
    const wanted={rows:f.rows.slice(0,-1),failed:true}
    assert.deepEqual(await f.run(''),wanted)
    assert.deepEqual(await f.run(old),wanted)
    f.provider.final=f.receipt.blockNumber-1
    await assert.rejects(f.run(),/最终确认/)
    f.provider.final=29
    f.tx.data='0x6000'
    await assert.rejects(f.run(),/调用数据/)
  }
})
test('a cancellation requires a known original intent, the same nonce and finality',async()=>{
  const f=scenario()
  f.tx.to=f.receipt.to=account
  f.tx.data='0x'
  f.receipt.contractAddress=null
  assert.deepEqual(await f.run(),{rows:[],failed:true})
  f.provider.final=22
  await assert.rejects(f.run(),/最终确认/)
  f.provider.final=29
  f.original.nonce++
  await assert.rejects(f.run(),/nonce/)
  f.provider.original=null
  await assert.rejects(f.run(),/调用数据/)
})
test('no replacement of confirmed transactions, conflicting operations or stale proofs',async()=>{
  for(const change of [
    f=>f.provider.origReceipt={status:1},f=>f.original.blockNumber=24,
    f=>f.rows[2].block=25,f=>f.provider.chain=1,f=>f.original.data='0x60',
    f=>f.original.from=genesis,f=>f.original.nonce++,f=>f.tx.data+='00',
    f=>f.tx.from=genesis,f=>f.tx.to=f.receipt.to=account,f=>f.tx.chainId=1n,
    f=>f.tx.value=1n,f=>f.provider.tip=25,f=>f.previous.nonce=f.tx.nonce,
    f=>f.before.status=0,f=>f.receipt.blockHash=id('orphan'),
    f=>f.tx.blockHash=f.receipt.blockHash=id('other fork'),f=>f.receipt.index=1,
    f=>f.receipt.contractAddress=account,f=>f.provider.getTransactionReceipt=async()=>null,
    f=>f.provider.getTransaction=async()=>null,f=>f.rows.reverse()
  ]) {
    const f=scenario(3)
    change(f)
    await assert.rejects(f.run(),undefined,String(change))
  }
  const f=scenario()
  f.provider.original=null
  await assert.rejects(f.run(''),/未查到/)
  await assert.rejects(f.run('not-a-hash'),/交易哈希/)
  await assert.rejects(f.run(f.before.hash),/其他步骤/)
})
test('an original receipt appearing during reconciliation prevents replacement',async()=>{
  const f=scenario()
  let calls=0
  Object.defineProperty(f.provider,'origReceipt',{get:()=>++calls>1?{status:1}:null})
  await assert.rejects(f.run(),/禁止替换/)
})
