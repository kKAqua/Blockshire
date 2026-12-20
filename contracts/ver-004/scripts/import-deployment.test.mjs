import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {getAddress,keccak256} from 'ethers'
import {kitData} from './browser-kit.mjs'
import {atomicGroups,balanceProxyRuntime, publicActions, releaseTag, wrapper} from './deploy-core.mjs'
import {directory, json} from './rounds.mjs'
import {checkDownload as publishedCheck} from './import-deployment.mjs'
import {offlineImporter} from './offline-import.mjs'

// Independently pinned Linux/Foundry v1.11.0 rehearsal. It has no publication directory.
const {checkDownload,importDeployment}=offlineImporter({
  buildSha256:'d9352441c9d16c5621fab242198265adbc4decb33f360729b2541a62b8bdead9',
  abiSha256:'46810e19cfd5b6ad5bbcb52969a9919c6e63d4c9a62af1f2fde171d8a966ad37',
  dashboard:'0xf5bc64d90daf83ee277ad3700570dec93aa97b9389ee58e510d54791b2625a34',
  original:'0x64c331d3871b9d5d8acb0a2cfc6b103dc331cf1979b48579676a202a743323bc',
})

const hash=i=>'0x'+i.toString(16).padStart(64,'0')
const address=i=>getAddress('0x'+i.toString(16).padStart(40,'0'))
const deployer=address(100)
const dashboard=json('config/genesis.dashboard.json')
const {abiText}=kitData(releaseTag,deployer,dashboard,10)
function sample(genesis=dashboard,atomic=false) {
  const {bytecode,...meta}=kitData(releaseTag,deployer,structuredClone(genesis),10).plan
  const names=Object.keys(bytecode)
  const addresses=Object.fromEntries(names.map((name,i)=>[name,name==='Wrapper'?wrapper:address(i+1)]))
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
test('the published RC4 importer refuses bundle builds before any writes',()=>{
  assert.throws(()=>publishedCheck(sample(),Buffer.from(abiText)),/Local build differs from published/)
})
test('candidate accepts both reviewed presets, full receipts and atomic wallet batches',()=>{
  for(const [plan,atomic,preset] of [[dashboard,false,'dashboard'],[json('config/genesis.example.json'),true,'original']]) {
    const m=sample(plan,atomic)
    const data=checkDownload(m,Buffer.from(abiText))
    assert.equal(data.preset,preset)
    assert.equal(data.abiText,abiText)
    assert.deepEqual(data.manifest,m)
    assert.equal(new Set(Object.values(m.addresses)).size,30)
    assert.equal(new Set(m.receipts.map(r=>r.hash)).size,atomic?12:18)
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
    m=>m.tag='ver-003-rc5',m=>m.tag='ver-003-rc4',m=>m.tag='ver-004-rc1',m=>m.tag='ver-004-rc2',m=>m.tag='ver-004-rc3',m=>m.tag='ver-004-rc5',m=>m.chainId=31337,m=>m.speed=1,m=>m.schema=2,
    m=>m.receipts.pop(),m=>m.receipts[0].sender=address(123),m=>m.receipts[1].block=1,
    m=>m.receipts[5].gas='100',m=>m.receipts[5].sender=deployer,m=>m.receipts[4].hash=m.receipts[0].hash,
    m=>m.codeHashes.TriggerRegistry=hash(555),m=>m.addresses.ItemVault=address(129),
    m=>m.addresses.GenesisPlan=address(130),m=>m.addresses.NpcBoard=m.addresses.RoundPolicy,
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
