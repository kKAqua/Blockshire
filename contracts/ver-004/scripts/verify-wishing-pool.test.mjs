import test from 'node:test'
import assert from 'node:assert/strict'
import {getCreateAddress, getAddress,keccak256,sha256,zeroPadValue} from 'ethers'
import {artifactPath,json} from './rounds.mjs'
import {checkCreation,checkPoolRuntime,trustedBase,checkLinks} from './verify-wishing-pool.mjs'

const artifact=json(artifactPath('WishingPool.sol','WishingPool'))
const address=n=>getAddress('0x'+n.toString(16).padStart(40,'0'))
const a={Genesis:address(1),Homestead:address(2),Seed:address(3),OfficialStore:address(4),ItemVault:address(5)}

test('pre-bind and post-bind require distinct, consistent collection states',()=>{
  const expected=[6,7,8].map(address)
  const empty=expected.map(()=>address(0))
  checkLinks(true,empty,expected)
  checkLinks(false,expected,expected)
  for(let i=0;i<3;i++){
    assert.throws(()=>checkLinks(true,empty.with(i,expected[i]),expected),/already linked/)
    assert.throws(()=>checkLinks(false,expected.with(i,address(0)),expected),/inconsistent/)
    assert.throws(()=>checkLinks(false,expected.with(i,address(20)),expected),/inconsistent/)
  }
  assert.throws(()=>checkLinks(true,empty,expected.with(1,expected[0])),/linked/)
})

test('a prefilled pool or untrusted base fails before RPC',()=>{
  const bytes=Buffer.from('{"profile":"sepolia","tag":"ver-004-rc7","wishingPool":{}}')
  assert.throws(()=>trustedBase(bytes,'0'.repeat(64)),/independently reviewed/)
  assert.throws(()=>trustedBase(bytes,sha256(bytes).slice(2)),/base round only/)
})

test('pool runtime checks the compiled template and all five immutable addresses including the shared vault',()=>{
  const {object,immutableReferences}=artifact.deployedBytecode
  const runtime=Buffer.from(object.slice(2),'hex')
  const refs=Object.values(immutableReferences)
  assert.equal(refs.length,5)
  refs.forEach((group,i)=>{
    const word=Buffer.from(zeroPadValue(Object.values(a)[i],32).slice(2),'hex')
    for(const {start} of group) word.copy(runtime,start)
  })
  const code='0x'+runtime.toString('hex')
  assert.equal(checkPoolRuntime(artifact,code,a),keccak256(code))
  assert.throws(()=>checkPoolRuntime(artifact,code,{...a,ItemVault:address(6)}),/immutable/)
  runtime[0]^=1
  assert.throws(()=>checkPoolRuntime(artifact,'0x'+runtime.toString('hex'),a),/runtime differs/)
  assert.throws(()=>checkPoolRuntime(artifact,'0x',a),/layout/)
})

test('only the finalized direct creation with matching chain, receipt, bytecode and constructor is accepted',async()=>{
  const hash='0x'+'aa'.repeat(32),blockHash='0x'+'bb'.repeat(32)
  const tx={hash,blockHash,blockNumber:42,chainId:84532n,nonce:7,from:address(9),to:null,value:0n,
    data:artifact.bytecode.object+zeroPadValue(a.Genesis,32).slice(2)+zeroPadValue(address(6),32).slice(2)}
  const pool=getCreateAddress(tx)
  const receipt={hash,blockHash,blockNumber:42,status:1,to:null,from:tx.from,contractAddress:pool}
  const run=(change={},other={},height=42)=>checkCreation({
    getTransaction:async()=>({...tx,...change}),getTransactionReceipt:async()=>({...receipt,...other}),
    getBlock:async()=>({hash:blockHash})
  },artifact,[a.Genesis,address(6)],pool,hash,height)
  await run()
  await assert.rejects(run({to:pool}),/creation origin/)
  await assert.rejects(run({chainId:1n}),/chain/)
  await assert.rejects(run({data:tx.data.slice(0,-1)+'2'}),/Genesis argument/)
  await assert.rejects(run({data:'0xff'+tx.data.slice(4)}),/initcode/)
  await assert.rejects(run({},{status:0}),/receipt/)
  await assert.rejects(run({},{contractAddress:address(8)}),/receipt/)
  await assert.rejects(run({},{blockHash:hash}),/receipt/)
  await assert.rejects(run({},{},41),/receipt/)
})
