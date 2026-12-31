import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {Wallet,Transaction,keccak256,Interface} from 'ethers'
import {createRelay,sessionServer,relayABI} from './session-relay.mjs'

const gateway='0x'+'11'.repeat(20), origin='https://game.invalid'
const owner='0x'+'22'.repeat(20), other='0x'+'33'.repeat(20), code='0x1234'
const iface=new Interface(relayABI)
function action(player,nonce){
  const grant=[player,'0x'+'55'.repeat(20),1,15,0,100,100,1,7201,0,1]
  const signature='0x'+'11'.repeat(65)
  return iface.encodeFunctionData('execute',[grant,signature,nonce,60,[[other,'0x01020304']],signature])
}
const stateFixture=t=>{
  const dir=mkdtempSync(join(tmpdir(),'bs005-relay-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const sent=[], clock={now:Date.UTC(2026,11,31,12)}
  const sponsor=Wallet.createRandom()
  const provider={
    getNetwork:async()=>({chainId:84532n}),getCode:async()=>code,
    call:async()=> '0x',estimateGas:async()=>100000n,
    getFeeData:async()=>({maxFeePerGas:10000000n,maxPriorityFeePerGas:1000000n}),
    getTransactionCount:async()=>sent.length,
    getTransactionReceipt:async()=>({status:1}),
    broadcastTransaction:async raw=>{
      const tx=Transaction.from(raw)
      sent.push(tx)
      return {hash:tx.hash}
    }
  }
  const file=join(dir,'ledger.json')
  const start=overrides=>createRelay({provider,sponsor,gateway,codeHash:keccak256(code),file,now:()=>clock.now,...overrides})
  return {sent,clock,start,file,sponsor,provider}
}

test('Relay accepts only canonical, simulation-approved player calls to a pinned 005 gateway',async t=>{
  const {sent,start,provider,sponsor}=stateFixture(t)
  const relay=start()
  const data=action(owner,1)
  for(const invalid of [null,{},'0x',data+'00','0xa9059cbb'+data.slice(10),action(sponsor.address,1)])
    await assert.rejects(relay.submit(invalid),{status:400})
  provider.getNetwork=async()=>({chainId:1n})
  await assert.rejects(relay.submit(data))
  provider.getNetwork=async()=>({chainId:84532n})
  provider.getCode=async()=>'0x01'
  await assert.rejects(relay.submit(data))
  provider.getCode=async()=>code
  provider.call=async()=>{throw Object.assign(Error('rejected'),{code:'CALL_EXCEPTION'})}
  await assert.rejects(relay.submit(data),{status:422})
  assert.equal(sent.length,0)
})

test('Concurrent submissions cannot race nonces. Restarts preserve exact-request deduplication and quotas',async t=>{
  const {sent,start,file,sponsor,clock}=stateFixture(t)
  const relay=start({walletGas:200000,dailyGas:300000})
  const data=action(owner,1)
  const [first,replay,second]=await Promise.all([relay.submit(data),relay.submit(data),relay.submit(action(other,1))])
  assert.deepEqual(replay,first)
  assert.deepEqual(first,{id:keccak256(data),hash:sent[0].hash})
  assert.notEqual(second.hash,first.hash)
  assert.deepEqual(sent.map(x=>x.nonce),[0,1])
  assert.equal(sent[0].from,sponsor.address)
  assert.equal(sent[0].chainId,84532n)
  assert.equal(sent[0].to,gateway)
  assert.equal(sent[0].value,0n)
  assert.equal(sent[0].data,data)
  assert.equal(sent[0].gasLimit,120000n)
  const ledger=readFileSync(file,'utf8')
  assert.equal(ledger.includes(sponsor.privateKey),false)
  assert.equal(ledger.includes(data),false)
  clock.now+=4000
  const reboot=start({walletGas:200000})
  assert.deepEqual(reboot.lookup(first.id),first)
  assert.deepEqual(await reboot.submit(data),first)
  await assert.rejects(reboot.submit(action(owner,2)),{status:429})
  await assert.rejects(relay.submit(action('0x'+'44'.repeat(20),1)),{status:429})
  clock.now+=86400000
  await reboot.submit(action(owner,2))
  assert.equal(sent.length,3)
})

test('Cooldown, pending receipt, gas and fee ceiling reject before signing',async t=>{
  const {sent,start,clock,provider}=stateFixture(t)
  const relay=start()
  await relay.submit(action(owner,1))
  const next=action(owner,2)
  await assert.rejects(relay.submit(next),{status:429})
  clock.now+=5000
  provider.getTransactionReceipt=async()=>null
  await assert.rejects(relay.submit(next),{status:429})
  provider.getTransactionReceipt=async()=>({status:1})
  provider.getFeeData=async()=>({maxFeePerGas:1000000001n,maxPriorityFeePerGas:1000000n})
  await assert.rejects(relay.submit(next))
  provider.getFeeData=async()=>({maxFeePerGas:10000000n,maxPriorityFeePerGas:1000000n})
  provider.estimateGas=async()=>5000000n
  await assert.rejects(relay.submit(next))
  assert.equal(sent.length,1)
})

test('Lost send response preserves a recoverable tx hash without rebroadcast',async t=>{
  const {start,provider}=stateFixture(t)
  const data=action(owner,2)
  let count=0,hash
  provider.broadcastTransaction=async raw=>{
    count++
    hash=keccak256(raw)
    throw Error('timeout')
  }
  await assert.rejects(start().submit(data))
  const reboot=start()
  assert.deepEqual(reboot.lookup(keccak256(data)),{hash,id:keccak256(data)})
  assert.equal((await reboot.submit(data)).hash,hash)
  await assert.rejects(reboot.submit(action(other,1)))
  assert.equal(count,1)
})

test('HTTP endpoint enforces same game origin and never accepts a user-defined target',async t=>{
  const {start,sent}=stateFixture(t)
  const app=sessionServer(start(),origin)
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  t.after(()=>app.close())
  const endpoint='http://127.0.0.1:'+app.address().port+'/session'
  const data=action(owner,4)
  const post=(body,originHeader=origin)=>fetch(endpoint,{method:'POST',
    headers:{origin:originHeader,'content-type':'application/json'},body:JSON.stringify(body)})
  assert.equal((await post({data},'https://other.invalid')).status,403)
  assert.equal((await post({data,to:other})).status,400)
  assert.equal((await post({data:'a'.repeat(50000)})).status,413)
  const res=await post({data})
  assert.equal(res.status,200)
  assert.equal(res.headers.get('access-control-allow-origin'),origin)
  const recovered=await fetch(endpoint+'?id='+keccak256(data),{headers:{origin}})
  assert.deepEqual(await recovered.json(),await res.json())
  assert.equal(sent.length,1)
})
