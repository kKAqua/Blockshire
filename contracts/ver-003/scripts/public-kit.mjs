// Run from the contract package root after the Solidity build and admin build.
// The local, pre-addressed browser-kit.mjs remains independent.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { getAddress, keccak256, sha256 } from 'ethers'
import { releaseTag } from './deploy-core.mjs'
import { kitData } from './browser-kit.mjs'
import { catalog, json } from './rounds.mjs'
const destination = resolve(process.argv[2] || 'deployments/admin/deploy')
const out = (p, data) => writeFileSync(join(destination,p), data)
const text = p => readFileSync('scripts/'+p,'utf8')
const modules = p => text(p).replaceAll("from 'ethers'", "from '../ethers.min.js'")
mkdirSync(destination,{recursive:true})

const seen = new Set()
const sizes = []
for (const [name, artifact] of Object.entries(catalog(false))) {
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
// kitData is also used by the CLI. Only the authorizing wallet supplies the
// deployer. The build-time shape placeholder is removed from the static output.
const preset = json('config/genesis.dashboard.json')
const {abiText,plan} = kitData(releaseTag,getAddress('0x0000000000000000000000000000000000000001'),preset,10)
delete plan.deployer
const bytes = Buffer.from(JSON.stringify({abiText,plan,original:json('config/genesis.example.json')}))
const bundle = gzipSync(bytes,{level:9}).toString('base64')
const chunks = bundle.match(/.{1,110000}/g)
const release = {chunks:chunks.length,sha256:sha256(bytes),buildSha256:plan.buildSha256,abiSha256:plan.abiSha256}
for(const [i,chunk] of chunks.entries())out('kit-'+i+'.txt',chunk+'\n')
out('release.mjs','export default '+JSON.stringify(release)+'\n')
for(const p of ['index.html','style.css','page.mjs','release-check.mjs'])out(p,text('public/'+p))
for(const p of ['connect.mjs','wallet.mjs'])out(p,modules('browser/'+p))
console.log(JSON.stringify({destination,sourceFiles:seen.size,release,sizes:sizes.sort((a,b)=>b.runtime-a.runtime).slice(0,4),maxInit:sizes.sort((a,b)=>b.init-a.init)[0]},null,2))
