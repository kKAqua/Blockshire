// Run from the staged contracts/ver-005 after forge test. This only speaks to
// its own loopback Anvil. Both typed messages come from the real player schema.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {AbiCoder,ContractFactory,Interface,JsonRpcProvider,TypedDataEncoder,
  Wallet,keccak256,toBeHex} from 'ethers'
import {createRelay,sessionServer} from './session-relay.mjs'
import {sessionRelay} from '../../../frontend/ver-005/game/game-session-relay.mjs'
import {batchTypes,callsType,grantTypes,sessionABI,sessionDomain} from '../../../frontend/ver-005/game/game-session-types.mjs'

const temp=mkdtempSync(join(tmpdir(),'bs005-sponsored-'))
const anvil=spawn('anvil',['--host','127.0.0.1','--port','0','--chain-id','84532','--hardfork','cancun',
  '--accounts','1','--base-fee','1000000','--color','never'],{stdio:['ignore','pipe','ignore']})
let provider,server
try{
  const port=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Anvil startup timeout')),15000)
    anvil.once('error',reject)
    anvil.once('exit',()=>{clearTimeout(timeout);reject(Error('Anvil stopped'))})
    let output=''
    anvil.stdout.on('data',chunk=>{
      output=(output+chunk).slice(-1500)
      const match=output.match(/Listening on 127\.0\.0\.1:(\d+)\s/)
      if(match){clearTimeout(timeout);output='';resolve(match[1])}
    })
  })
  provider=new JsonRpcProvider('http://127.0.0.1:'+port,84532,{cacheTimeout:-1,pollingInterval:100})
  const admin=await provider.getSigner(),player=Wallet.createRandom().connect(provider)
  const key=Wallet.createRandom(),sponsor=Wallet.createRandom()
  for(const account of [player,sponsor])await provider.send('anvil_setBalance',[account.address,toBeHex(10n**19n)])
  async function deploy(source,name,args){
    const artifact=JSON.parse(readFileSync('out/'+source+'/'+name+'.json','utf8'))
    const instance=await new ContractFactory(artifact.abi,artifact.bytecode.object,admin).deploy(...args)
    return instance.waitForDeployment()
  }
  const sessions=await deploy('GameSessions.sol','GameSessions',[admin.address])
  const gateway=sessions.target
  const mock=await deploy('RelayMock.t.sol','RelayMock',[gateway,player.address])
  const runtime=await provider.getCode(mock.target)
  const targets=Array.from({length:9},(_,i)=>toBeHex(10100+i,20))
  for(const address of targets)await provider.send('anvil_setCode',[address,runtime])
  await (await sessions.bind(targets)).wait()
  const workshop=mock.attach(targets[1])
  const codeHash=keccak256(await provider.getCode(gateway))
  const relay=createRelay({provider,sponsor,gateway,codeHash,file:join(temp,'ledger.json'),
    cooldownMs:1,maxFeeWei:10000000000})
  const domain=sessionDomain(gateway),wire=new Interface(sessionABI)
  const validAfter=(await provider.getBlock('latest')).timestamp
  const grant={player:player.address,key:key.address,farm:7,permissions:1,seedLimit:0,itemLimit:100,
    actionLimit:100,validAfter,validUntil:validAfter+7200,epoch:0,revision:1}
  const approval=await player.signTypedData(domain,grantTypes,grant)
  const grantId=TypedDataEncoder.hash(domain,grantTypes,grant)
  const draw=id=>({target:targets[1],data:mock.interface.encodeFunctionData('drawWater',[id])})
  async function sign(calls,nonce=0,signer=key,until=validAfter+75){
    const callsHash=keccak256(AbiCoder.defaultAbiCoder().encode([callsType],[calls]))
    const signature=await signer.signTypedData(domain,batchTypes,{grantId,nonce,deadline:until,callsHash})
    return wire.encodeFunctionData('execute',[grant,approval,nonce,until,calls,signature])
  }
  async function denied(...args){
    const data=await sign(...args)
    await assert.rejects(relay.submit(data),{status:422})
  }
  const calls=[draw(7002),draw(7003)]
  await denied(calls,0,Wallet.createRandom())
  await denied([draw(7002),{target:targets[1],data:'0x095ea7b3'+'00'.repeat(64)}])
  assert.equal(await provider.getTransactionCount(sponsor.address),0)
  const data=await sign(calls)
  const origin='https://game.invalid'
  server=sessionServer(relay,origin)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  let result
  const client=sessionRelay({
    account:player.address,gateway,provider,abi:wire,relayURL:'http://127.0.0.1:'+server.address().port+'/session',
    transport:(url,init)=>fetch(url,{...init,headers:{...init.headers,origin}}),
    identity:async()=>assert.equal((await provider.getNetwork()).chainId,84532n),
    canonical:async(number,hash)=>assert.equal((await provider.getBlock(number)).hash,hash),
    finish:record=>{result=record}
  })
  await client.submit({data,grantId,nonce:0,deadline:validAfter+75,work:calls},()=>{})
  assert.equal(result.id,keccak256(data))
  assert.equal(client.pending(),null)
  const mined=await provider.getTransactionReceipt(result.hash)
  assert.equal(mined?.status,1)
  assert.equal(mined.from,sponsor.address)
  assert.equal(mined.to,gateway)
  const tx=await provider.getTransaction(result.hash)
  assert.equal(tx.data,data)
  assert.equal(await workshop.draws(),2n)
  assert.equal((await sessions.usage(grantId))[0],1n)
  assert.equal((await relay.submit(data)).hash,result.hash)
  await denied([draw(7002)],0)
  await provider.call({from:sponsor.address,to:gateway,data:await sign([draw(7002)],1)})
  await (await sessions.connect(player).revokeAll()).wait()
  await denied([draw(7002)],1)
  assert.equal(await provider.getTransactionCount(sponsor.address),1)
  console.log('Verified player signatures, two sponsored draws, one transaction, bad signer, forbidden call, replay and revocation')
}finally{
  server?.close()
  provider?.destroy()
  anvil.kill()
  rmSync(temp,{recursive:true,force:true})
}
