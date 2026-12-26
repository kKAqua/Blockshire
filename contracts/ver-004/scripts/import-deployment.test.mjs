import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {getAddress,keccak256} from 'ethers'
import {kitData} from './browser-kit.mjs'
import {atomicGroups,balanceProxyRuntime,circleUSDC,publicActions,releaseTag,wrapper} from './deploy-core.mjs'
import {directory, json} from './rounds.mjs'
import {checkDownload as publishedCheck} from './import-deployment.mjs'
import {offlineImporter} from './offline-import.mjs'

// Independently pinned Linux/Foundry v1.11.0 rehearsal. It has no publication directory.
const {checkDownload,importDeployment}=offlineImporter({
  buildSha256:'12e20836cb6b29a6102dca2ffc8f2fe736ebbb59fca956aadd6c74970a0fa57d',
  abiSha256:'c86d6ec57a47a1b46fa0a8845774cc4a35a935daad1a2123b5ce428011865b41',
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
test('the published RC6 importer refuses a mismatched bundle before any writes',()=>{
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
    m=>m.tag='ver-003-rc5',m=>m.tag='ver-003-rc4',m=>m.tag='ver-004-rc1',m=>m.tag='ver-004-rc2',m=>m.tag='ver-004-rc3',m=>m.tag='ver-004-rc4',m=>m.tag='ver-004-rc5',m=>m.tag='ver-004-rc7',m=>m.chainId=31337,m=>m.speed=10,m=>m.schema=2,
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
