import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {walletReads} from '../game/wallet-reads.mjs'
import {snapshotContracts} from '../game/snapshot-reads.mjs'
const src=readFileSync(new URL('../game/session.mjs',import.meta.url),'utf8')
const methods=src.slice(src.indexOf('  let flight,dirty'),src.indexOf('  async function receipt('))+
  src.slice(src.indexOf('  async function reload(key,change)'),src.indexOf('  try {\n    await identity()\n    report('))
const hash='0x'+'12'.repeat(32)
const tx='0x'+'34'.repeat(32)
function sessionTest(){
  const state={blockTag:110,journey:{},farmRoster:{active:9}}
  const events=[]
  const f={events,state,tip:111,block:hash,identity:0}
  const deps={session:{state},c:{},a:{},data:{rows:[]},account:'A',aggregate:null,
    farmView:c=>c,snapshotContracts,check:assert.ok,identity:async()=>{f.identity++},
    provider:{getBlock:async n=>{events.push('header '+n);return {hash:f.block}},
      send:async method=>{assert.equal(method,'eth_blockNumber');events.push('height');return f.tip}},
    refreshAction:async({at})=>{events.push('action '+at.blockTag);return {blockTag:at.blockTag}},
    loadState:async(...args)=>{events.push('full '+args.at(-1).blockTag);return {blockTag:args.at(-1).blockTag}}
  }
  const init=new Function(...Object.keys(deps),methods+
    '\nreturn {reload,changes,applied,confirm(hash,tx,plan){flight=plan;confirmed(tx,112,[{transactionHash:tx,blockNumber:112,blockHash:hash}])}}')
  Object.assign(f,init(...Object.values(deps)))
  f.confirm(hash,tx,{id:tx,steps:[{method:'water'}],farm:9})
  return f
}
test('confirmed action reads immediately at its receipt, checking block and identity before apply',async()=>{
  const f=sessionTest(),change=f.changes()
  assert.equal((await f.reload(undefined,change)).blockTag,112)
  assert.deepEqual(f.events,['action 112','header 112'])
  assert.deepEqual(change.hashes,[tx])
  assert.equal(f.identity,2)
  f.applied(change)
  assert.equal(f.changes(),undefined)
})
test('mismatching block cannot publish or clear the update, retry reads fresh data',async()=>{
  const f=sessionTest(),change=f.changes()
  f.block='0x'+'56'.repeat(32)
  await assert.rejects(f.reload(undefined,change),/matching Base Sepolia/)
  assert.equal(f.changes(),change)
  f.block=hash
  f.tip=115
  assert.equal((await f.reload(undefined,change)).blockTag,115)
  assert.deepEqual(f.events.slice(-5),['height','header 115','action 115','header 112','header 115'])
})
test('a recovered hash without a plan always refreshes all data, even if its block is old',async()=>{
  const f=sessionTest()
  f.state.live={blockTag:123}
  f.confirm(hash,tx,null)
  assert.equal((await f.reload(undefined,f.changes())).blockTag,123)
  assert.ok(f.events.includes('full 123'))
  assert.ok(!f.events.some(e=>e.includes('action')))
})
test('ordinary reads switch to a header when blockNumber stalls but never on wallet rejection',async()=>{
  const methods=[]
  const reads=walletReads({request:({method})=>{
    methods.push(method)
    return method==='eth_blockNumber'?new Promise(()=>{}):{number:'0x70'}
  }},{timeout:10})
  assert.equal(await reads.request({method:'eth_blockNumber'}),'0x70')
  assert.deepEqual(methods,['eth_blockNumber','eth_getBlockByNumber'])
  reads.close()
  const denied=walletReads({request:async({method})=>{assert.equal(method,'eth_blockNumber');throw {code:4001}}})
  await assert.rejects(denied.request({method:'eth_blockNumber'}),{code:4001})
  denied.close()
})

