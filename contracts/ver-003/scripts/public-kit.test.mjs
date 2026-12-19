import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { catalog } from './rounds.mjs'
import { kitData } from './browser-kit.mjs'
import { publicCreations, previousTags, releaseTag } from './deploy-core.mjs'

test('public RC4 release matches the CLI with exactly seven creation artifacts and no account',async t=>{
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
  const {decodeKit}=await import(pathToFileURL(join(dest,'release-check.mjs')))
  const data=JSON.parse(readFileSync(join(base,'data.json')))
  const read=name=>readFileSync(join(dest,'contracts',name+'.json'),'utf8')
  const kit=await decodeKit(release,data,read)
  const cli=kitData(releaseTag,'0x0000000000000000000000000000000000000001',data.plan,10)
  delete cli.plan.deployer
  assert.deepEqual(kit.plan,cli.plan)
  assert.equal(kit.abiText,cli.abiText)
  assert.equal(Object.keys(kit.artifacts).length,36)
  assert.equal(readdirSync(join(dest,'contracts')).length,7)
  const compiled=catalog(false)
  for(const [key,obj] of Object.entries(kit.artifacts)){
    const target=publicCreations[key]
    assert.equal(obj.bytecode.object,target?compiled[key].bytecode.object:'0x')
    if(target) assert.deepEqual(Object.keys(JSON.parse(read(target[1]))).sort(),
      ['bytecode','compiler','contractName','evmVersion','optimizer','sourceKeccak256','sourceName','viaIR'])
  }
  await assert.rejects(decodeKit(release,data,name=>read(name)+' '))
  for (const tag of previousTags) await assert.rejects(decodeKit({...release,tag},data,read))
  await assert.rejects(decodeKit(release,{...data,abi:{...data.abi,FarmBalance:[]}},read))
  await assert.rejects(decodeKit({...release,buildSha256:'bad'},data,read))
  await assert.rejects(decodeKit(release,{...data,plan:{...data.plan,crops:[]}},read))
  await assert.rejects(decodeKit(release,{...data,abi:{...data.abi,Wildlife:[]}},read))
})
