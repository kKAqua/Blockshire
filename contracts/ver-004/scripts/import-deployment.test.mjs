import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {getAddress,getCreateAddress,Interface,keccak256,zeroPadValue} from 'ethers'
import {kitData} from './browser-kit.mjs'
import {atomicGroups,balanceProxyRuntime,circleUSDC,publicActions,releaseTag,validGenesisReceipt,wrapper} from './deploy-core.mjs'
import {directory, json} from './rounds.mjs'
import {checkDownload as publishedCheck} from './import-deployment.mjs'
import {offlineImporter} from './offline-import.mjs'
import {predict} from './solo-addresses.mjs'
import {publicRound} from '../admin/round-link.mjs'

// Independently pinned Linux/Foundry v1.11.0 rehearsal. It has no publication directory.
const extensionsSha256='9bb915b36e41854773006649bb6aed8525d10f13f7934e26ed7a09f773617d6f'
const {checkDownload,importDeployment}=offlineImporter({
  extensionsSha256,
  buildSha256:'86b23dc66629b6cc8e6f3c46c23d3c0a1063e87866d0a6a26709940b5c8999cd',
  abiSha256:'3cdbdc9d74d2d790b3a8a94f21282ea786b20ddebf49e85e2200d7fe6ba0b23b',
  dashboard:'0xf5bc64d90daf83ee277ad3700570dec93aa97b9389ee58e510d54791b2625a34',
  original:'0x64c331d3871b9d5d8acb0a2cfc6b103dc331cf1979b48579676a202a743323bc',
})

const hash=i=>'0x'+i.toString(16).padStart(64,'0')
const address=i=>getAddress('0x'+i.toString(16).padStart(40,'0'))
const deployer=address(100)
const dashboard=json('config/genesis.dashboard.json')
const {abiText}=kitData(releaseTag,deployer,dashboard,1)
function sample(genesis=dashboard,atomic=false) {
  const {bytecode,...meta}=kitData(releaseTag,deployer,structuredClone(genesis),1).plan
  const names=Object.keys(bytecode)
  const addresses=Object.fromEntries(names.map((name,i)=>[name,name==='Wrapper'?wrapper:name==='USDC'?circleUSDC:address(i+1)]))
  const codeHashes=Object.fromEntries(names.map((name,i)=>[name,hash(i+1)]))
  for (const [primary, ...aliases] of [
    ['Seed','GenesisPlan'], ['Marketplace','RoundPolicy'], ['MintController','TriggerRegistry'],
    ['CharacterVault','HouseVault','FarmVault','PetVault','ItemVault']
  ]) {
    for (const alias of aliases) {
      addresses[alias]=addresses[primary]
      codeHashes[alias]=codeHashes[primary]
    }
  }
  codeHashes.FarmBalance=keccak256(balanceProxyRuntime(addresses.BalanceFactory))
  let block=1000
  const receipts=publicActions.map(action=>{
    const group=atomic && atomicGroups.find(g=>g.includes(action))
    const repeated=group && group[0]!==action
    if(!repeated) block++
    return {action,hash:hash(block),block,blockHash:hash(block+500),gas:repeated?'0':'42000',
      sender:group ? address(200) : deployer}
  })
  return {...meta,created:'2026-12-19T00:00:00.000Z',roundId:hash(50),addresses,receipts,
    budgetWei:'10000000000000000',maxFeeWei:'100000000000000',codeHashes}
}
test('the published RC7 importer refuses a mismatched bundle before any writes',()=>{
  const m=sample()
  assert.equal(publishedCheck(m,Buffer.from(abiText)).preset,'dashboard')
  m.buildSha256='bd45df39975f34de3dfbed5bd5aac8ca0b3dbd7c78f58518e4cc4ed4f6cf11dc'
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
  m.buildSha256='8e379b521ac1b688614dd1c9c1a6c4b10cdca79da406adcd29dddf68482a7dff'
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
  m.buildSha256='81857a312fdec93d31009ee07162070315bf924aab78efeee86f95f674a13801'
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
  m.buildSha256='ae9df18177408872b074f6342223211a5cb9f9e0553c704d178ee86b233760ca'
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
  m.buildSha256='34a33c7a58a37d2eb4152cc5d8f2e2d3af26508814afdb08ee4e7ddfcf59eef9'
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
  // The earlier strict-milk release has the same ABI but different creation code.
  m.buildSha256='45653ac013b6d3d2ad1294687477dc0896d093f59d0616dc19f6eefb9198068a'
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
  m.buildSha256='0'.repeat(64)
  assert.throws(()=>publishedCheck(m,Buffer.from(abiText)),/Manifest differs from published/)
})
test('Base Sepolia imports use one external USDC contract with a standard token ABI',()=>{
  assert.equal(circleUSDC,'0x036CbD53842c5426634e7929541eC2318f3dCF7e')
  const abi=JSON.parse(abiText)
  assert.ok(!abi.MockUSDC && !abi.MockUSDT)
  const methods=abi.USDC.filter(e=>e.type==='function').map(e=>e.name)
  for(const method of ['symbol','decimals','balanceOf','allowance','approve','transfer','transferFrom'])
    assert.ok(methods.includes(method))
  assert.ok(!methods.some(name=>['faucet','claimed','mint'].includes(name)))
  for(const factory of ['BalanceFactory','RoundFactory']){
    assert.ok(abi[factory].some(e=>e.type==='function' && e.name==='usdc' && !e.inputs.length && e.outputs[0]?.type==='address'))
    assert.ok(!abi[factory].some(e=>e.name==='mockUSDC' || e.name==='mockUSDT'))
  }
  const m=sample()
  assert.equal(m.addresses.USDC,circleUSDC)
  assert.deepEqual(m.receipts.slice(-2).map(r=>r.action),['fund','open USDC'])
  assert.deepEqual(atomicGroups[3],['fund','open USDC'])
  for(const legacy of [false,true]){
    const old=structuredClone(m)
    if(legacy){
      old.addresses.MockUSDC=address(91)
      old.addresses.MockUSDT=address(92)
      old.codeHashes.MockUSDC=hash(91)
      old.codeHashes.MockUSDT=hash(92)
      delete old.addresses.USDC
      delete old.codeHashes.USDC
      old.receipts.at(-1).action='open MockUSDC'
      old.receipts.push({...old.receipts.at(-1),action:'open MockUSDT',hash:hash(2000)})
    } else old.addresses.USDC=address(91)
    assert.throws(()=>checkDownload(old,Buffer.from(abiText)))
    assert.throws(()=>publishedCheck(old,Buffer.from(abiText)))
  }
})
test('candidate accepts both reviewed presets, full receipts and atomic wallet batches',()=>{
  for(const [plan,atomic,preset] of [[dashboard,false,'dashboard'],[json('config/genesis.example.json'),true,'original']]) {
    const m=sample(plan,atomic)
    const data=checkDownload(m,Buffer.from(abiText))
    assert.equal(data.preset,preset)
    assert.equal(data.abiText,abiText)
    assert.deepEqual(data.manifest,m)
    assert.equal(new Set(Object.values(m.addresses)).size,32)
    assert.equal(new Set(m.receipts.map(r=>r.hash)).size,atomic?16:22)
  }
})

const session=getCreateAddress({from:deployer,nonce:27})
const payer=address(275)
function sessionSample() {
  const m=sample()
  m.roundId=zeroPadValue(session,32)
  for(const [name,location] of Object.entries(predict(session))){
    if(Object.hasOwn(m.addresses,name)) m.addresses[name]=location
  }
  m.codeHashes.FarmBalance=keccak256(balanceProxyRuntime(m.addresses.BalanceFactory))
  for(const row of m.receipts) row.sender=payer
  return m
}
test('the offline session manifest pins deterministic addresses and a single payer for all 22 transactions',()=>{
  const m=sessionSample()
  assert.deepEqual(checkDownload(m,Buffer.from(abiText)).manifest,m)
  for(const change of [
    m=>m.roundId=hash(50),
    m=>m.addresses.Genesis=address(501),m=>m.addresses.Houses=address(502),
    m=>m.addresses.NpcBoard=address(503),m=>m.addresses.OfficialStore=address(504),
    m=>m.receipts[7].sender=deployer,m=>m.receipts[21].sender=address(505),
    m=>m.receipts.forEach(r=>r.sender=deployer),m=>m.receipts.forEach(r=>r.sender=session),
    m=>Object.assign(m.receipts[7],m.receipts[6],{action:'finalizeGenesis',gas:'0'}),
  ]){
    const bad=structuredClone(m)
    change(bad)
    assert.throws(()=>checkDownload(bad),undefined,String(change))
  }
})
test('the complete session download checks all 25 steps and publishes only the base schema',t=>{
  const base=sessionSample()
  const {Furniture:furniture,WishingPool:pool,Apparel:apparel}=predict(session)
  const receipts=['Furniture','WishingPool','bindWishingPool'].map((action,i)=>({
    action,hash:hash(1023+i),block:1023+i,blockHash:hash(1523+i),gas:'41000',sender:payer
  }))
  // Pool runtime with this fixture's five addresses embedded.
  const codeHashes={
    WishingPool:'0x6376a51530fd37eb97b15d0dc0e00ba56f94f70bf467616ba755e1f07197aa9c',
    Furniture:keccak256(json('out/Furniture.sol/Furniture.json').deployedBytecode.object),
    Apparel:keccak256(json('out/Apparel.sol/Apparel.json').deployedBytecode.object)
  }
  const m={...base,wishingPool:{address:pool,codeHash:codeHashes.WishingPool},extension:{
    digest:extensionsSha256,receipts,furniture,pool,apparel,blockTag:1025,blockHash:hash(1525),
    animalNFT:getCreateAddress({from:base.addresses.RoundPolicy,nonce:1}),codeHashes}}
  const result=publishedCheck(m)
  assert.equal(result.transactions,25)
  assert.deepEqual(result.manifest,base)
  const root=mkdtempSync(join(tmpdir(),'blockshire-rc7-archive-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const manifest=join(root,'input.json')
  writeFileSync(manifest,JSON.stringify(m))
  assert.equal(importDeployment({manifest,write:true},root).status,'imported')
  const dir=directory('sepolia',releaseTag,root).dir
  const archive=join(dir,'deployment.json')
  writeFileSync(archive,JSON.stringify(m))
  assert.equal(importDeployment({manifest:archive},root).status,'unchanged')
  assert.equal(importDeployment({manifest:join(dir,'manifest.json')},root).status,'unchanged')
  writeFileSync(archive,JSON.stringify({...m,extra:'unexpected'}))
  assert.throws(()=>importDeployment({manifest,write:true},root))
  writeFileSync(archive,JSON.stringify({...m,extension:{...m.extension,blockHash:hash(777)}}))
  assert.throws(()=>importDeployment({manifest,write:true},root))
  for(const change of [
    m=>delete m.wishingPool,m=>delete m.extension,m=>m.extension.pending='secret',
    m=>m.extension.receipts.pop(),m=>m.extension.receipts[1].sender=deployer,
    m=>m.extension.receipts[0].hash=m.receipts[0].hash,m=>m.extension.receipts[1].block=12,
    m=>m.extension.receipts[1].action='Furniture',m=>m.extension.receipts[2].gas='0',
    m=>m.extension.digest='0'.repeat(64),m=>m.extension.apparel=address(290),
    m=>m.extension.codeHashes.Furniture=hash(42),m=>m.extension.blockHash=hash(128),
    m=>m.extension.codeHashes.WishingPool=m.wishingPool.codeHash=hash(99),
  ]){
    const bad=structuredClone(m)
    change(bad)
    assert.throws(()=>checkDownload(bad),undefined,String(change))
  }
})
test('Genesis receipts distinguish direct creation from the session Step event, also in the public projection',()=>{
  const direct=sample(dashboard,true),m=sessionSample()
  const row=m.receipts[5]
  const mined={hash:row.hash,blockHash:row.blockHash,blockNumber:row.block,status:1}
  const created={...mined,to:null,contractAddress:direct.addresses.Genesis,from:deployer,logs:[]}
  const iface=new Interface(['event Step(uint8 indexed index,address indexed target)'])
  const log=(index=5,target=m.addresses.Genesis)=>({
    address:session,...iface.encodeEventLog(iface.getEvent('Step'),[index,target])
  })
  const executed={...mined,to:session,from:payer,contractAddress:null,logs:[log()]}
  for(const project of [input=>input,publicRound]) {
    assert.ok(validGenesisReceipt(project(direct),created))
    assert.ok(!validGenesisReceipt(project(direct),{...created,contractAddress:session}))
    assert.ok(!validGenesisReceipt(project(direct),{...created,status:0}))
    assert.ok(!validGenesisReceipt(project(direct),executed))
    assert.ok(validGenesisReceipt(project(m),executed))
    assert.ok(!validGenesisReceipt(project({...m,roundId:hash(50)}),executed))
    for(const patch of [
      {status:0},{hash:hash(555)},{blockHash:hash(556)},{blockNumber:1001},
      {to:deployer},{to:null,contractAddress:m.addresses.Genesis},{contractAddress:m.addresses.Genesis},
      {logs:[]},{logs:[log(4)]},{logs:[log(5,m.addresses.Homestead)]},{logs:[log(),log()]},
      {logs:[{...log(),address:payer}]},{logs:[{...log(),removed:true}]},{logs:[{...log(),data:hash(1)}]},
      {logs:[{...log(),transactionHash:hash(733)}]},{logs:[{...log(),blockNumber:123}]},
    ]) assert.ok(!validGenesisReceipt(project(m),{...executed,...patch}),JSON.stringify(patch))
  }
  assert.ok(!validGenesisReceipt(m,{...executed,from:deployer}))
  m.receipts[21].sender=address(555)
  assert.ok(!validGenesisReceipt(m,executed))
})
test('custom toolbox plan needs explicit independent match and a valid configuration',()=>{
  const custom=structuredClone(dashboard)
  custom.crops[0].seedCost++
  const m=sample(custom)
  assert.throws(()=>checkDownload(m),/Unrecognized Genesis/)
  assert.throws(()=>checkDownload(m,undefined,dashboard),/Unrecognized Genesis/)
  assert.equal(checkDownload(m,undefined,custom).preset,'custom')
  custom.crops[0].seedCost=0
  assert.throws(()=>checkDownload(sample(custom),undefined,custom))
})
test('rejects incomplete records, stale releases, mismatched ABI, fields outside the public schema and invalid batches',()=>{
  const good=sample(dashboard,true)
  assert.throws(()=>checkDownload(good,abiText+' '),/ABI differs/)
  for(const change of [
    m=>m.tag='ver-003-rc5',m=>m.tag='ver-003-rc4',m=>m.tag='ver-004-rc1',m=>m.tag='ver-004-rc2',m=>m.tag='ver-004-rc3',m=>m.tag='ver-004-rc4',m=>m.tag='ver-004-rc5',m=>m.tag='ver-004-rc6',m=>m.chainId=31337,m=>m.speed=10,m=>m.schema=2,
    m=>m.receipts.pop(),m=>m.receipts.at(-1).action='open MockUSDT',m=>m.codeHashes.USDC=hash(0),
    m=>m.addresses.USDC=address(123),m=>m.receipts[0].sender=address(123),m=>m.receipts[1].block=1,
    m=>m.receipts[7].gas='100',m=>m.receipts[7].sender=deployer,m=>m.receipts[4].hash=m.receipts[0].hash,
    m=>m.codeHashes.TriggerRegistry=hash(555),m=>m.addresses.ItemVault=address(129),
    m=>m.addresses.GenesisPlan=address(130),m=>m.addresses.NpcBoard=m.addresses.RoundPolicy,
    m=>delete m.codeHashes.FarmSupport,m=>m.addresses.FarmSupport=m.addresses.BalanceFactory,
    m=>m.codeHashes.FarmBalance=hash(10),m=>m.addresses.BalanceFactory=address(128),
    m=>m.codeHashes.Genesis=hash(0),m=>m.addresses.Wrapper=address(77),m=>m.addresses.Seed=m.addresses.Farm,
    m=>m.maxFeeWei='12000000000000000',m=>m.budgetWei='10000000000000001',m=>m.created='now',
    m=>m.abiPath='../abi.json',m=>m.randomness='local',m=>m.buildSha256='0'.repeat(64),
    m=>m.abiSha256='0'.repeat(64),m=>m.genesisDigest=hash(50),
    m=>m.pendingBatch='pending',m=>m.privateKey='secret',m=>m.codeHashes.extra='secret',
    m=>m.genesis.crops[0].key='secret',m=>m.receipts[1].signature='secret',
  ]) {
    const input=structuredClone(good)
    change(input)
    assert.throws(()=>checkDownload(input),undefined,String(change))
  }
})
test('dry run, exclusive import, idempotency and isolation from current and older deployments',t=>{
  const dir=mkdtempSync(join(tmpdir(),'blockshire-import-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const root=join(dir,'deployments')
  const paths=directory('sepolia',releaseTag,root)
  const old=join(paths.base,'qa-002')
  mkdirSync(old,{recursive:true})
  writeFileSync(paths.active,'existing current')
  const manifest=join(dir,'manifest.json')
  const abi=join(dir,'abi.json')
  const m=sample()
  writeFileSync(manifest,JSON.stringify(m,null,2)+'\n')
  writeFileSync(abi,abiText)
  assert.equal(importDeployment({manifest,abi},root).status,'checked')
  assert.deepEqual(readdirSync(paths.base).sort(),['current.json','qa-002'])
  symlinkSync(old,paths.dir)
  assert.throws(()=>importDeployment({manifest,abi,write:true},root),/Unsafe deployment/)
  rmSync(paths.dir)
  assert.equal(importDeployment({manifest,write:true},root).status,'imported')
  assert.equal(importDeployment({manifest,abi,write:true},root).status,'unchanged')
  writeFileSync(manifest,JSON.stringify({...m,roundId:hash(51)}))
  assert.throws(()=>importDeployment({manifest,abi,write:true},root),/Existing deployment/)
  assert.deepEqual(json(paths.manifest),m)
  assert.equal(readFileSync(join(paths.dir,'abi.json'),'utf8'),abiText)
  assert.equal(readFileSync(paths.active,'utf8'),'existing current')
  assert.deepEqual(readdirSync(old),[])
})
