// Run from the contract package root after the Solidity build and admin build.
// The local, pre-addressed browser-kit.mjs remains independent.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { keccak256, sha256, toUtf8Bytes } from 'ethers'
import { publicCreations, deploymentCode, checkReleaseInterface, circleUSDC, genesisInput, releaseTag } from './deploy-core.mjs'
import { artifactPath, catalog, json } from './rounds.mjs'
const destination = resolve(process.argv[2] || 'deployments/admin/deploy')
const out = (p, data) => writeFileSync(join(destination,p), data)
const text = p => readFileSync('scripts/'+p,'utf8')
const modules = p => text(p).replaceAll("from 'ethers'", "from '../ethers.min.js'")
mkdirSync(destination,{recursive:true})

const seen = new Set()
const sizes = []
const compiled = catalog(false)
// These contracts have a separate fingerprint. Existing base checkpoints,
// the ABI used by the release importer and all 22 base actions stay unchanged.
const additional = Object.fromEntries(['Furniture','WishingPool','Apparel'].map(name=>
  [name,json(artifactPath('src/'+name+'.sol',name))]))
for (const [name, artifact] of Object.entries({...compiled,...additional})) {
  const metadata = typeof artifact.metadata === 'string' ? JSON.parse(artifact.metadata) : artifact.metadata
  assert.match(metadata.compiler.version,/^0\.8\.30\+/)
  assert(metadata.settings.viaIR && metadata.settings.evmVersion === 'cancun' &&
    metadata.settings.optimizer.enabled && metadata.settings.optimizer.runs === 1, 'Unexpected compiler settings')
  for (const [file, entry] of Object.entries(metadata.sources)) {
    if (!file.startsWith('src/')) continue
    assert.equal(keccak256(readFileSync(file)),entry.keccak256,'Rebuild stale source '+file)
    seen.add(file)
  }
  const runtime = (artifact.deployedBytecode.object.length - 2)/2
  const inputs = artifact.abi.find(x=>x.type==='constructor')?.inputs ?? []
  assert(inputs.every(x=>/^(address|bool|bytes32|uint[0-9]+)$/.test(x.type)), 'Inspect new dynamic constructor '+name)
  const init = (artifact.bytecode.object.length - 2)/2+32*inputs.length
  assert(runtime <= 24576 && init <= 49152,'Oversize artifact '+name)
  sizes.push({name,runtime,init})
}
// Only deterministic compiler artifacts. Do not read environment variables,
// an account, a deployment record, receipts, wallet state or browser storage.
const digest = text => sha256(toUtf8Bytes(text))
const abi = Object.fromEntries(Object.entries(compiled).map(([name,v])=>[name,v.abi]))
checkReleaseInterface(releaseTag,compiled)
const code = deploymentCode(compiled,releaseTag)
assert.equal(code.USDC,'0x','USDC must not be deployed by the browser')
const release = {
  tag:releaseTag,
  usdc:circleUSDC,
  buildSha256:digest(JSON.stringify(Object.entries(code))).slice(2),
  abiSha256:digest(JSON.stringify(abi,null,2)+'\n').slice(2),
  genesisDigest:genesisInput(abi.GenesisPlan,json('config/genesis.dashboard.json'),releaseTag).genesisDigest,
  originalDigest:genesisInput(abi.GenesisPlan,json('config/genesis.example.json'),releaseTag).genesisDigest,
  contracts:{}
}
mkdirSync(join(destination,'contracts'),{recursive:true})
for (const [name,[source,contract]] of Object.entries(publicCreations)) {
  const {metadata,bytecode} = compiled[name]
  assert.deepEqual(metadata.settings.compilationTarget,{[source]:contract})
  assert.match(bytecode.object,/^0x(?:[0-9a-f]{2})+$/)
  const artifact = {
    contractName:contract,
    sourceName:source,
    sourceKeccak256:keccak256(readFileSync(source)),
    compiler:metadata.compiler.version,
    evmVersion:'cancun',
    viaIR:true,
    optimizer:{enabled:true,runs:1},
    bytecode:bytecode.object
  }
  const file = JSON.stringify(artifact,null,2)+'\n'
  release.contracts[name] = {source,contract,sha256:digest(file)}
  out('contracts/'+contract+'.json',file)
}
const artifacts={}
for(const [name,{metadata,abi,bytecode,deployedBytecode}] of Object.entries(additional)){
  assert.deepEqual(metadata.settings.compilationTarget,{['src/'+name+'.sol']:name})
  for(const code of [bytecode.object,deployedBytecode.object])assert.match(code,/^0x(?:[0-9a-f]{2})+$/)
  const immutableReferences=deployedBytecode.immutableReferences ?? {}
  assert.equal(Object.keys(immutableReferences).length,name==='WishingPool'?5:0,'Unexpected runtime layout '+name)
  artifacts[name]={abi,bytecode:{object:bytecode.object},
    deployedBytecode:{object:deployedBytecode.object,immutableReferences}}
}
const extensions=JSON.stringify({schema:1,tag:releaseTag,buildSha256:release.buildSha256,
  abiSha256:release.abiSha256,artifacts})+'\n'
release.extensionsSha256=digest(extensions).slice(2)
out('contracts/extensions.json',extensions)
out('release.mjs','export default '+JSON.stringify(release,null,2)+'\n')
// UI-only fixes must also invalidate nested wallet imports. Keep the stable
// contract digest in release.mjs and in all in-progress deployments.
const client = {}
for(const p of ['index.html','style.css','page.mjs','release-check.mjs'])client[p]=text('public/'+p)
for(const p of ['connect.mjs','wallet.mjs'])client[p]=modules('browser/'+p)
for(const p of ['atomic-deploy.mjs','verify-extension.mjs','extension.mjs','receipt-watch.mjs','recover-receipt.mjs'])client[p]=modules('public/'+p)
const version=release.buildSha256.slice(0,16)+'-'+digest(JSON.stringify([release.extensionsSha256,client])).slice(2,14)
for(const [path,source] of Object.entries(client))
  out(path,source.replace(/(\.(?:mjs|css))(?=['"])/g,'$1?v='+version))
console.log(JSON.stringify({destination,sourceFiles:seen.size,release,sizes:sizes.sort((a,b)=>b.runtime-a.runtime).slice(0,4),maxInit:sizes.sort((a,b)=>b.init-a.init)[0]},null,2))
