// CI only. Run inside the staged contracts/ver-005 with the compiled fixtures.
// Use the local node's unlocked test identities. No RPC or key from the environment.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as ethers from 'ethers'
import {createSealed} from '../../../frontend/ver-005/game/sealed-service.mjs'

const rpc=new ethers.JsonRpcProvider('http://127.0.0.1:8545',84532,{
  staticNetwork:true,cacheTimeout:-1,batchMaxCount:1,pollingInterval:75
})
const artifact=(source,name)=>JSON.parse(readFileSync('out/'+source+'/'+name+'.json','utf8'))
const normalize=ethers.getAddress

// Structured cloning mirrors browser IndexedDB, including non-exportable CryptoKeys.
function keyStore(){
  const entries=new Map()
  return {
    async put(key,value){entries.set(key,structuredClone(value))},
    async get(key){return structuredClone(entries.get(key))},
    async delete(key){entries.delete(key)},
    async keys(prefix){return [...entries.keys()].filter(k=>k.startsWith(prefix))}
  }
}
async function run(){
  assert.match(await rpc.send('web3_clientVersion',[]),/anvil/i)
  assert.equal(BigInt(await rpc.send('eth_chainId',[])),84532n)
  const [owner,alice,bob]=await Promise.all([0,1,2].map(i=>rpc.getSigner(i)))
  const deploy=async(compiled,...args)=>{
    const factory=new ethers.ContractFactory(compiled.abi,compiled.bytecode.object,owner)
    const contract=await factory.deploy(...args)
    await contract.waitForDeployment()
    return contract
  }
  const game=await deploy(artifact('SealedPost.t.sol','SealedMockGenesis'),
    owner.address,alice.address,bob.address)
  const genesis=await game.getAddress()
  const compiled=artifact('SealedPost.sol','SealedPost')
  const post=await deploy(compiled,genesis)
  const address=await post.getAddress()
  const codeHash=ethers.keccak256(await rpc.getCode(address))
  assert.equal(codeHash,ethers.keccak256(compiled.deployedBytecode.object))
  assert.equal(await post.genesis(),genesis)
  const transactions=[]
  function device(signer,store=keyStore()){
    const account=signer.address
    return createSealed({account,genesis,provider:rpc,ethers,config:{address,codeHash},store,
      async identity(){assert.equal(await signer.getAddress(),account)},
      async transact({to,data}){
        assert.equal(normalize(to),address)
        const call=post.interface.parseTransaction({data})
        assert.ok(['updatePublicKey','revokeKey','sendMessage'].includes(call.name))
        const tx=await signer.sendTransaction({to,data})
        const receipt=await tx.wait()
        assert.equal(receipt.status,1)
        assert.equal(receipt.from,account)
        assert.equal(receipt.to,address)
        assert.equal(tx.value,0n)
        transactions.push({tx,receipt})
        return true
      }
    })
  }
  async function publish(client){
    const before=transactions.length
    const key=await client.prepareKey()
    assert.equal(transactions.length,before)
    assert.ok(key.backup.length>0&&key.code.length>0)
    assert.ok(!key.backup.includes(key.code))
    assert.equal(await client.publishKey(key.keyIndex),true)
    assert.equal(transactions.length,before+1)
    const status=await client.status()
    assert.equal(status.keyIndex,key.keyIndex)
    assert.equal(status.ready,true)
    return key
  }
  async function send(client,from,to,recipient,subject,body){
    const before=transactions.length
    assert.equal(await client.send(to,subject,body),true)
    assert.equal(transactions.length,before+1)
    const {tx,receipt}=transactions.at(-1)
    const record=await rpc.getTransaction(tx.hash)
    const call=post.interface.parseTransaction(record)
    assert.equal(call.name,'sendMessage')
    const logs=receipt.logs.filter(l=>l.address===address)
    assert.equal(logs.length,1)
    const event=post.interface.parseLog(logs[0])
    assert.equal(event.name,'MessageSent')
    assert.equal(event.args.from,from)
    assert.equal(event.args.to,to)
    assert.equal(event.args.keyIndex,recipient.keyIndex)
    assert.equal(event.args.sessionId,call.args[2])
    assert.equal(event.args.encryptedMessage,call.args[3])
    const stored=await post.inboxAt(to,(await post.inboxCount(to))-1n)
    assert.equal(stored.encryptedMessage,event.args.encryptedMessage)
    // Check the mined transaction, topics, log data and persisted payload.
    const wire=[record.data,...logs.flatMap(l=>[l.data,...l.topics]),stored.encryptedMessage]
    for(const text of [subject,body]){
      const plain=ethers.hexlify(ethers.toUtf8Bytes(text)).slice(2)
      assert.ok(!wire.some(x=>x.toLowerCase().includes(plain)),'Plaintext in a public record')
    }
    return {from,to,subject,body,official:from===owner.address}
  }
  async function read(client,folder,id,expected){
    const opened=await client.open(folder,id)
    assert.equal(opened.subject,expected.subject)
    assert.equal(opened.body,expected.body)
    assert.equal(normalize(opened.from),expected.from)
    assert.equal(normalize(opened.to),expected.to)
    assert.equal(opened.official,expected.official)
  }
  async function expectNoSend(client,recipient){
    const before=transactions.length
    await assert.rejects(()=>client.send(recipient,'Unavailable recipient','Do not publish this message'))
    assert.equal(transactions.length,before)
  }
  async function advance(){
    await rpc.send('evm_increaseTime',[31])
    await rpc.send('evm_mine',[])
  }

  const a=device(alice),b=device(bob)
  const aliceKey=await publish(a)
  await expectNoSend(a,bob.address)
  const original=await publish(b)
  const letter=await send(a,alice.address,bob.address,original,
    'The riverside meeting','明天收获后，去蓝灯酒馆碰面。')
  const inbox=await b.page('inbox'),sent=await a.page('sent')
  assert.equal(inbox.total,1)
  assert.equal(sent.total,1)
  const first=inbox.items[0].id
  await read(b,'inbox',first,letter)
  await read(a,'sent',sent.items[0].id,letter)

  const phone=device(bob)
  assert.equal((await phone.page('inbox')).items[0].locked,true)
  await assert.rejects(()=>phone.open('inbox',first))
  await assert.rejects(()=>phone.restore(original.backup,aliceKey.code))
  await assert.rejects(()=>phone.restore(aliceKey.backup,aliceKey.code))
  assert.equal((await phone.status()).ready,false)
  assert.equal(await phone.restore(original.backup,original.code),original.keyIndex)
  await read(phone,'inbox',first,letter)

  const next=await publish(phone)
  assert.notEqual(next.keyIndex,original.keyIndex)
  assert.equal((await b.status()).ready,false)
  await expectNoSend(b,alice.address)
  const reply=await send(phone,bob.address,alice.address,aliceKey,
    'Re: The riverside meeting','I will bring the harvest.')
  await read(a,'inbox',(await a.page('inbox')).items[0].id,reply)
  await advance()
  const second=await send(a,alice.address,bob.address,next,
    'Meeting at the bridge','Use the new address book entry.')
  const newest=await phone.page('inbox',null,1)
  assert.equal(newest.total,2)
  assert.ok(newest.next!=null)
  assert.equal((await phone.page('inbox',newest.next,1)).items[0].id,first)
  const another=device(bob)
  await another.restore(next.backup,next.code)
  await read(another,'inbox',newest.items[0].id,second)
  await assert.rejects(()=>another.open('inbox',first))
  await another.restore(original.backup,original.code)
  await read(another,'inbox',first,letter)
  await read(another,'sent',(await another.page('sent')).items[0].id,reply)

  const admin=device(owner)
  await publish(admin)
  const notice=await send(admin,owner.address,bob.address,next,
    'Official invitation','The autumn fair opens at sunrise.')
  await read(another,'inbox',(await another.page('inbox')).items[0].id,notice)
  assert.equal(await phone.revokeKey(next.keyIndex),true)
  assert.equal(await post.currentKeyIndex(bob.address),ethers.ZeroHash)
  await advance()
  await expectNoSend(a,bob.address)
  await read(another,'inbox',newest.items[0].id,second)
  const beforeLocal=transactions.length
  assert.equal(await another.forgetKey(next.keyIndex),true)
  await assert.rejects(()=>another.open('inbox',newest.items[0].id))
  await read(another,'inbox',first,letter)
  await another.restore(next.backup,next.code)
  await read(another,'inbox',newest.items[0].id,second)
  assert.equal(transactions.length,beforeLocal)
  assert.equal(await post.inboxCount(bob.address),3n)
  console.log('SealedPost on Anvil passed: encrypted delivery, backup recovery, rotation, reply, official mail and revocation.')
}
try{await run()}finally{rpc.destroy()}
