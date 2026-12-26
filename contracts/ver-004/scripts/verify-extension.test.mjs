import test from 'node:test'
import assert from 'node:assert/strict'
import { Interface, ZeroAddress, getCreateAddress, id, keccak256, toBeHex, zeroPadValue } from 'ethers'
import { publicActions, releaseTag } from './deploy-core.mjs'
import { verifyEmptyLinks, verifyExtension } from './public/verify-extension.mjs'

const address=n=>toBeHex(n,20)
const getters=(...names)=>names.map(name=>'function '+name+'() view returns (address)')
const abi={
  Genesis:[...getters('owner','pendingOwner','wishingPool'),'function bindWishingPool(address pool)',
    'event WishingPoolBound(address indexed pool)'],
  GenesisCharacters:getters('wardrobe'),Houses:getters('furniture')
}
const roles=['Genesis','GenesisCharacters','Houses','Homestead','Seed','OfficialStore','ItemVault']
const a=Object.fromEntries(roles.map((role,i)=>[role,address(i+1)]))
const deployer=address(8)
const furniture=getCreateAddress({from:deployer,nonce:25})
const pool=getCreateAddress({from:deployer,nonce:26})
const apparel=getCreateAddress({from:pool,nonce:1})
const origin=new Interface(abi.Genesis)
const binding=origin.encodeFunctionData('bindWishingPool',[pool])
const event=origin.encodeEventLog(origin.getEvent('WishingPoolBound'),[pool])
const word=addr=>zeroPadValue(addr,32).slice(2)
const immutables=[a.Genesis,a.Homestead,a.Seed,a.OfficialStore,a.ItemVault]
const runtime='0x60'+immutables.map(word).join('')+'61'+word(a.Genesis)
const refs=immutables.map((_,i)=>[{start:i*32+1,length:32}])
refs[0].push({start:162,length:32})
const artifacts={
  Furniture:{abi:['constructor(address,address)',...getters('game','houses')],
    bytecode:{object:'0x6061'},deployedBytecode:{object:'0x61'}},
  WishingPool:{abi:['constructor(address,address)',...getters('game','home','seed','store','furniture','wardrobe'),
    'function DISCARD_VERSION() view returns (uint256)'],bytecode:{object:'0x6062'},
    deployedBytecode:{object:'0x60'+'00'.repeat(160)+'61'+'00'.repeat(32),immutableReferences:refs}},
  Apparel:{abi:getters('game','characters'),deployedBytecode:{object:'0x63'}}
}
const blockHash=n=>id('block'+n)
const base=publicActions.map((action,i)=>({action,hash:id(action),block:i+1,blockHash:blockHash(i+1)}))
const records=['Furniture','WishingPool','bindWishingPool'].map(action=>({action,hash:id(action)}))

function fixture(n) {
  const m={profile:'sepolia',chainId:84532,tag:releaseTag,addresses:{...a},deployer,receipts:base,
    codeHashes:Object.fromEntries(roles.map(name=>[name,keccak256('0x60')]))}
  const info=[...base,...records]
  const txs=records.map(({hash},i)=>({hash,blockHash:blockHash(23+i),blockNumber:23+i,nonce:25+i,from:deployer,
    to:i===2?a.Genesis:null,chainId:84532n,value:0n,data:[
      '0x6061'+word(a.Houses)+word(a.Genesis),'0x6062'+word(a.Genesis)+word(furniture),binding][i]}))
  const receipts=txs.map((tx,i)=>({...tx,status:1,index:0,gasUsed:70000n,
    contractAddress:[furniture,pool,null][i],logs:i===2?[{address:a.Genesis,...event}]:[]}))
  const codes={...Object.fromEntries(roles.map(key=>[a[key],'0x60'])),[pool]:runtime,
    [apparel]:'0x63',[furniture]:'0x61'}
  const values={
    [a.Genesis]:{owner:deployer,pendingOwner:ZeroAddress,wishingPool:n===3?pool:ZeroAddress},
    [a.GenesisCharacters]:{wardrobe:n===3?apparel:ZeroAddress},[a.Houses]:{furniture:n===3?furniture:ZeroAddress},
    [pool]:{game:a.Genesis,home:a.Homestead,seed:a.Seed,store:a.OfficialStore,furniture,wardrobe:apparel,DISCARD_VERSION:1n},
    [furniture]:{game:a.Genesis,houses:a.Houses},[apparel]:{game:a.Genesis,characters:a.GenesisCharacters}
  }
  const ifaces={...Object.fromEntries(Object.entries(abi).map(([k,v])=>[a[k],new Interface(v)])),
    [pool]:new Interface(artifacts.WishingPool.abi),[furniture]:new Interface(artifacts.Furniture.abi),
    [apparel]:new Interface(artifacts.Apparel.abi)}
  const simulations=[]
  const provider={
    final:26,chain:84532,
    async send(method){assert.equal(method,'eth_chainId');return this.chain},
    async getBlock(tag){
      const number=tag==='finalized'?this.final:tag==='latest'?30:tag
      return {number,hash:blockHash(number),transactions:[info[number-1]?.hash]}
    },
    async getTransaction(hash){return txs.find(tx=>tx.hash===hash)},
    async getTransactionReceipt(hash){
      const r=base.find(x=>x.hash===hash)
      return r?{...r,blockNumber:r.block,status:1,contractAddress:a.Genesis,from:deployer}:
        receipts.find(r=>r.hash===hash)
    },
    async getCode(addr,tag){assert.equal(tag,n<2?30:26);return codes[addr]},
    async call({to,data,from,blockTag}){
      assert.equal(blockTag,n<2?30:26)
      if(data===binding){
        assert.equal(to,a.Genesis)
        assert.equal(from,deployer)
        simulations.push(blockTag)
        if(this.revert)throw Error('revert')
        return '0x'
      }
      const fn=ifaces[to].getFunction(data)
      return ifaces[to].encodeFunctionResult(fn,[values[to][fn.name]])
    }
  }
  return {provider,m,receipts,txs,values,codes,simulations,empty:()=>verifyEmptyLinks(provider,m,abi),
    run:(progress=records.slice(0,n))=>verifyExtension(provider,m,abi,artifacts,progress)}
}

test('base-only recovery checks latest owner and empty links before any additional creation',async()=>{
  const f=fixture(0)
  await f.empty()
  f.values[a.Genesis].pendingOwner=address(10)
  await assert.rejects(f.empty(),/管理员/)
  f.values[a.Genesis].pendingOwner=ZeroAddress
  f.values[a.Houses].furniture=furniture
  await assert.rejects(f.empty(),/部分绑定/)
  f.provider.chain=1
  await assert.rejects(f.empty(),/Base Sepolia/)
})
test('one, two and three receipts reconstruct the collections from verified chain data',async()=>{
  for(const n of [1,2,3]){
    const f=fixture(n)
    const before=JSON.stringify(f.m)
    const result=await f.run()
    assert.equal(JSON.stringify(f.m),before)
    assert.equal(result.furniture,furniture)
    assert.equal(result.pool,n===1?undefined:pool)
    assert.equal(result.apparel,n===1?undefined:apparel)
    assert.equal(result.codeHash,n===1?undefined:keccak256(runtime))
    assert.equal(result.receipts.length,n)
    assert.deepEqual(f.simulations,n===2?[26]:[])
    assert.deepEqual(await f.run(result.receipts),result)
    result.receipts[0].blockHash=id('reorg')
    await assert.rejects(f.run(result.receipts),/记录发生变化/)
  }
})
test('binding and completion both wait for finality, with a read-only rehearsal before binding',async()=>{
  for(const n of [2,3]){
    const f=fixture(n)
    f.provider.final=21+n
    await assert.rejects(f.run(),{code:'WAIT_FINALITY'})
    assert.equal(f.simulations.length,0)
  }
  const f=fixture(2)
  f.provider.revert=true
  await assert.rejects(f.run(),/revert/)
})
test('wrong source, chain, target, value, order, constructor, bytecode or receipt blocks completion',async()=>{
  for(const mutate of [
    f=>f.txs[0].from=address(12),f=>f.txs[1].chainId=1n,f=>f.txs[2].to=address(6),f=>f.txs[2].value=1n,
    f=>f.txs[1].nonce=24,f=>f.txs[0].data+='00',f=>f.txs[1].data+='00',f=>f.txs[2].data+='00',
    f=>f.receipts[1].status=0,f=>f.receipts[1].index=1,f=>f.receipts[1].contractAddress=apparel,
    f=>f.receipts[2].logs=[],f=>f.receipts[2].logs[0].address=furniture,
    f=>f.codes[apparel]='0x61',f=>f.codes[furniture]='0x63',f=>f.codes[a.Houses]='0x62',
    f=>f.codes[pool]='0x62'+runtime.slice(4),f=>f.codes[pool]=runtime.slice(0,-64)+word(a.Houses),
    f=>f.codes[pool]=runtime.replace(word(a.ItemVault),word(address(19))),
    f=>f.values[pool].wardrobe=address(12),f=>f.values[apparel].characters=a.Houses,
    f=>f.values[furniture].houses=a.GenesisCharacters,f=>f.values[a.Houses].furniture=ZeroAddress
  ]){
    const f=fixture(3)
    mutate(f)
    await assert.rejects(f.run(),undefined,String(mutate))
  }
  const f=fixture(2)
  f.values[a.Genesis].wishingPool=pool
  await assert.rejects(f.run(),/部分绑定/)
  assert.equal(f.simulations.length,0)
  await assert.rejects(f.run(records.slice().reverse()),/顺序/)
})

test('recovery rejects stale progress, unknown versions, reused hashes and out-of-order operations',async()=>{
  const {baseOnly,readExtension,compatibleProgress}=await import('./public/extension.mjs')
  const {m}=fixture(0)
  const digest='d'.repeat(64)
  const journal=rows=>({...m,extension:{digest,receipts:rows}})
  const partial=journal(records.slice(0,2))
  assert.deepEqual(baseOnly(partial),m)
  assert.deepEqual(readExtension(m,digest),[])
  assert.equal(readExtension(partial,digest).length,2)
  assert.ok(compatibleProgress(partial,journal(records)))
  assert.equal(compatibleProgress(partial,m),false)
  assert.equal(compatibleProgress({...partial,extension:{...partial.extension,pending:'bindWishingPool'}},partial),false)
  for(const bad of [
    {...partial,extension:{...partial.extension,digest:'0'.repeat(64)}},
    {...partial,receipts:base.slice(0,-1)},journal(records.toReversed()),
    journal([{...records[0],hash:base[4].hash}]),journal([...records,records[0]]),
    {...partial,wishingPool:{address:pool}},journal([records[0],{...records[1],hash:records[0].hash}])
  ])assert.throws(()=>readExtension(bad,digest))
})

test('a rejected extension request is resumable and an ambiguous one requires the original hash',async()=>{
  const {runExtensions}=await import('./public/extension.mjs')
  const {m,provider}=fixture(0)
  provider.estimateGas=async()=>1500000n
  let saved,requests=0,code=4001
  const wallet={async request({method}){
    if(method==='eth_accounts')return [m.deployer]
    if(method==='eth_chainId')return '0x14a34'
    assert.equal(method,'eth_sendTransaction')
    assert.equal(saved.extension.pending,'Furniture')
    requests++
    throw Object.assign(Error('wallet error'),{code})
  }}
  const ctx={provider,wallet,abi,artifacts,digest:'d'.repeat(64),unchanged:()=>{},
    save:r=>{saved=structuredClone(r)},review:async()=>true,status:()=>{}}
  const blank=await runExtensions(ctx,m)
  assert.equal(requests,0)
  await assert.rejects(runExtensions(ctx,blank,false),/wallet error/)
  assert.equal(saved.extension.pending,undefined)
  code=-32000
  await assert.rejects(runExtensions(ctx,saved,false),/wallet error/)
  assert.equal(saved.extension.pending,'Furniture')
  await assert.rejects(runExtensions(ctx,saved),/交易哈希/)
  await assert.rejects(runExtensions(ctx,saved,false),/交易哈希/)
  assert.equal(requests,2)
})

test('a restore-only link recovers steps 23 and 24 from either old checkpoint without signatures',async()=>{
  const {runExtensions,resumePair}=await import('./public/extension.mjs')
  const hashes=records.slice(0,2).map(r=>r.hash)
  const resumeHashes=resumePair('#resume='+hashes.join(','))
  assert.deepEqual(resumeHashes,hashes)
  assert.equal(resumePair(''),null)
  assert.throws(()=>resumePair('#resume='+hashes[0]))
  assert.throws(()=>resumePair('#resume='+hashes[0]+','+hashes[0]))
  for(let n=0;n<=2;n++){
    const {provider,m}=fixture(2)
    provider.getBlockNumber=async()=>30
    const digest='a'.repeat(64)
    const record=n?{...m,extension:{digest,receipts:records.slice(0,n)}}:m
    const wallet={request:async({method})=>method==='eth_chainId'?'0x14a34':
      method==='eth_accounts'?[m.deployer]:assert.fail('No wallet transaction on resume')}
    const saved=[]
    const ctx={provider,wallet,abi,artifacts,digest,resumeHashes,unchanged(){},save:v=>saved.push(v),status(){}}
    const restored=await runExtensions(ctx,record)
    assert.deepEqual(restored.extension.receipts.map(r=>r.hash),hashes)
    assert.equal(restored.extension.apparel,apparel)
    assert.equal(restored.wishingPool,undefined)
    if(n<2)await assert.rejects(runExtensions(ctx,record,false),/先用原账户/)
    await assert.rejects(runExtensions({...ctx,resumeHashes:[hashes[1],hashes[0]]},restored),/不一致/)
    assert.equal(saved.length,1)
  }
})

test('a safe snapshot is opt-in only for preflight and will never finalize the deployment',async()=>{
  const f=fixture(2)
  const get=f.provider.getBlock.bind(f.provider)
  f.provider.getBlock=async tag=>tag==='safe'?get(26):get(tag)
  f.provider.final=20
  await assert.rejects(f.run(),{code:'WAIT_FINALITY'})
  const result=await verifyExtension(f.provider,f.m,abi,artifacts,records.slice(0,2),{prebindSafe:true})
  assert.equal(result.prebindSafe,true)
  assert.deepEqual(f.simulations,[26])
  await assert.rejects(verifyExtension(f.provider,f.m,abi,artifacts,records,{prebindSafe:true}),/仅第 24 项/)
})
