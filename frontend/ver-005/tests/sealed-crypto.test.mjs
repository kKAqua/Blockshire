import test from 'node:test'
import assert from 'node:assert/strict'
import {generateBackup,recoverBackup,seal,unseal,senderIndex} from '../game/sealed-crypto.mjs'

const addr=n=>'0x'+n.repeat(40)
const scope='blockshire:sealed:v1:84532:'+addr('a')+':'+addr('b')
const from=addr('1'),to=addr('2')
const alice=await generateBackup(scope+':'+from)
const bob=await generateBackup(scope+':'+to)
const other=await generateBackup(scope+':'+addr('3'))
const meta={scope,from,to,keyIndex:bob.keyIndex,sessionId:'0x'+'57'.repeat(32)}
const subject='Midnight meeting',body='雨停后在广场相见。\nBring the harvest 🌿'
const msg=()=>seal(meta,alice,bob,subject,body)
const flip=(h,byte)=>h.slice(0,2+byte*2)+(h[2+byte*2]==='0'?'1':'0')+h.slice(3+byte*2)

test('a backup is scoped, encrypted, and recoverable independently of social services',async()=>{
  const {backup,code,keyIndex}=bob
  assert.equal(JSON.parse(backup).scope,scope+':'+to)
  assert.equal(backup.includes(code),false)
  const restored=await recoverBackup(scope+':'+to,backup,code)
  assert.equal(restored.keyIndex,keyIndex)
  assert.equal(restored.privateKey.extractable,false)
  assert.deepEqual(restored.privateKey.usages,['deriveBits'])
  await assert.rejects(crypto.subtle.exportKey('pkcs8',restored.privateKey))
  assert.deepEqual(await unseal(meta,await msg(),structuredClone(restored.privateKey),false),{subject,body})
  for(const changed of [scope+':'+from,scope.replace('84532','1')+':'+to,scope.replace(addr('a'),addr('c'))+':'+to])
    await assert.rejects(recoverBackup(changed,backup,code))
  await assert.rejects(recoverBackup(scope+':'+to,backup,alice.code))
  const data=JSON.parse(backup)
  for(const k of ['keyIndex','iv','encrypted'])
    await assert.rejects(recoverBackup(scope+':'+to,JSON.stringify({...data,[k]:flip(data[k],0)}),code))
})
test('one envelope, two authenticated readers, no subject or body in wallet calldata',async()=>{
  const payload=await msg()
  assert.equal(senderIndex(payload),alice.keyIndex)
  assert.notEqual(payload,await msg())
  for(const piece of [subject,body,alice.code,bob.code])assert.ok(!payload.includes(Buffer.from(piece).toString('hex')))
  assert.deepEqual(await unseal(meta,payload,alice.privateKey,true),{subject,body})
  assert.deepEqual(await unseal(meta,payload,bob.privateKey,false),{subject,body})
  await assert.rejects(unseal(meta,payload,bob.privateKey,true))
  await assert.rejects(unseal(meta,payload,other.privateKey,false))
  await assert.rejects(unseal(meta,payload,other.privateKey,true))
})
test('bind deployment, both wallets, recipient key, envelope header, session and both key wraps',async()=>{
  const payload=await msg()
  for(const change of [{scope:scope+'x'},{from:addr('4')},{to:addr('5')},{keyIndex:other.keyIndex},{sessionId:flip(meta.sessionId,0)}]){
    await assert.rejects(unseal({...meta,...change},payload,bob.privateKey,false))
  }
  for(const byte of [0,4,36,68,80,128,176,194,(payload.length-2)/2-1])
    await assert.rejects(unseal(meta,flip(payload,byte),bob.privateKey,false))
  await assert.rejects(unseal(meta,payload.slice(0,-2),bob.privateKey,false))
})
test('Unicode lengths use bytes and each padded packet fits the contract',async()=>{
  for(const [subject,body,size] of [['x','y',256],['信'.repeat(32),'🚜'.repeat(128),832]]){
    const cipher=await seal(meta,alice,bob,subject,body)
    assert.equal((cipher.length-2)/2,size)
    assert.deepEqual(await unseal(meta,cipher,bob.privateKey,false),{subject,body})
  }
  for(const [title,body] of [['a\nb','x'],['信'.repeat(33),'y'],['x','🚜'.repeat(129)],['x',' '],['x','\ud800']])
    await assert.rejects(seal(meta,alice,bob,title,body))
  await assert.rejects(seal(meta,alice,other,'x','y'))
})
test('administrator feedback has an authenticated purpose separate from generic sealed letters',async()=>{
  const addressed={...meta,feedback:true}
  const cipher=await seal(addressed,alice,bob,subject,body)
  assert.deepEqual(await unseal(addressed,cipher,bob.privateKey,false),{subject,body})
  assert.deepEqual(await unseal(addressed,cipher,alice.privateKey,true),{subject,body})
  await assert.rejects(unseal(meta,cipher,bob.privateKey,false))
  await assert.rejects(unseal(addressed,await msg(),bob.privateKey,false))
})
