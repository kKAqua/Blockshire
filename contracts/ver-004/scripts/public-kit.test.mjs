import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { catalog } from './rounds.mjs'
import { kitData } from './browser-kit.mjs'
import { publicCreations, previousTags, releaseTag, checkStoreRuntime } from './deploy-core.mjs'

test('public Ver. 004 RC1 release matches the CLI with exactly eight creation artifacts and no account',async t=>{
  const base=mkdtempSync(join(tmpdir(),'blockshire-check-'))
  const dest=join(base,'deploy')
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const run=(script,path)=>execFileSync(process.execPath,[script,path],{
    env:{...process.env,BLOCKSHIRE_ASSET_LIST:join(base,'assets.json')}
  })
  run('admin/build.mjs',base)
  run('scripts/public-kit.mjs',dest)
  assert.equal(readdirSync(dest).some(f=>f.startsWith('kit-')),false)
  const {default:release}=await import(pathToFileURL(join(dest,'release.mjs')))
  const {decodeKit,checkPrior}=await import(pathToFileURL(join(dest,'release-check.mjs')))
  const data=JSON.parse(readFileSync(join(base,'data.json')))
  const read=name=>readFileSync(join(dest,'contracts',name+'.json'),'utf8')
  const page=name=>readFileSync(join(dest,name),'utf8')
  const version=page('index.html').match(/page\.mjs\?v=([a-f0-9]{16}-[a-f0-9]{12})/)[1]
  assert.ok(version.startsWith(release.buildSha256.slice(0,16)+'-'))
  assert.ok(page('page.mjs').includes('./wallet.mjs?v='+version))
  assert.ok(page('index.html').includes('style.css?v='+version))
  assert.match(page('index.html'),/<h1>部署 Ver\. 004 RC1<\/h1>/)
  assert.doesNotMatch(page('index.html')+page('page.mjs'),/ver-003|RC[2345]|\.\/rc\d+\/deploy|showPrevious|recover-links/)
  assert.ok(page('page.mjs').includes('/Blockshire/ver-004/deploy/'))
  assert.ok(page('page.mjs').includes("['BlockShire','ver-004','deploy',plan.chainId,plan.tag,account]"))
  assert.equal(release.tag,'ver-004-rc1')
  assert.equal(data.abi.OfficialStore.some(e=>e.type==='event' && e.name==='ProduceBurned'),true)
  const kit=await decodeKit(release,data,read)
  const cli=kitData(releaseTag,'0x0000000000000000000000000000000000000001',data.plan,10)
  delete cli.plan.deployer
  assert.deepEqual(kit.plan,cli.plan)
  assert.equal(kit.abiText,cli.abiText)
  assert.equal(Object.keys(kit.artifacts).length,37)
  assert.equal(readdirSync(join(dest,'contracts')).length,8)
  const compiled=catalog(false)
  const store=compiled.OfficialStore.deployedBytecode.object
  checkStoreRuntime(store)
  assert.throws(()=>checkStoreRuntime(compiled.Marketplace.deployedBytecode.object),/OfficialStore runtime/)
  assert.throws(()=>checkStoreRuntime(store.replaceAll('5d6db412','00000000')),/OfficialStore runtime/)
  for(const [key,obj] of Object.entries(kit.artifacts)){
    const target=publicCreations[key]
    assert.equal(obj.bytecode.object,target?compiled[key].bytecode.object:'0x')
    if(target) assert.deepEqual(Object.keys(JSON.parse(read(target[1]))).sort(),
      ['bytecode','compiler','contractName','evmVersion','optimizer','sourceKeccak256','sourceName','viaIR'])
  }
  await assert.rejects(decodeKit(release,data,name=>read(name)+' '))
  for (const tag of [...previousTags,'ver-004-rc2','qa-002']){
    await assert.rejects(decodeKit({...release,tag},data,read))
    assert.throws(()=>checkPrior({...kit.plan,tag},kit.plan,kit),/Ver\. 004 RC1/)
  }
  const abi={...data.abi,OfficialStore:data.abi.OfficialStore.filter(e=>e.name!=='burnProduce')}
  const abiSha256=createHash('sha256').update(JSON.stringify(abi,null,2)+'\n').digest('hex')
  await assert.rejects(decodeKit({...release,abiSha256},{...data,abi},read),/OfficialStore\.burnProduce/)
  await assert.rejects(decodeKit(release,{...data,abi:{...data.abi,FarmBalance:[]}},read))
  await assert.rejects(decodeKit({...release,buildSha256:'bad'},data,read))
  await assert.rejects(decodeKit(release,{...data,plan:{...data.plan,crops:[]}},read))
  await assert.rejects(decodeKit(release,{...data,abi:{...data.abi,Wildlife:[]}},read))
})
