// Run from contracts/ver-004 after a release build with node scripts/standalone-rc6.mjs <empty-output-dir>
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
assert.ok(process.argv[2], 'Supply a clean output directory')
const root=resolve(process.argv[2])
const dst=join(root,'usdc-deploy')
const {catalog,json}=await import(pathToFileURL(resolve('scripts/rounds.mjs')))
const {releaseTag}=await import(pathToFileURL(resolve('scripts/deploy-core.mjs')))
assert.equal(releaseTag,'ver-004-rc6')
mkdirSync(dst,{recursive:true})
const known=new Map()
function stage(path) {
  path=resolve(path)
  const name=basename(path)
  if(known.has(name)){assert.equal(known.get(name),path);return name}
  known.set(name,path)
  const content=readFileSync(path,'utf8').replace(/(from\s*|import\s*\(\s*)(["'])([^"']+)\2/g,
    (full,pre,quote,dep)=>{
      if(dep==='ethers')return pre+quote+'./ethers.min.js'+quote
      if(!dep.startsWith('.')||!dep.includes('.mjs'))return full
      return pre+quote+'./'+stage(resolve(dirname(path),dep.split('?')[0]))+quote
    })
  writeFileSync(join(root,name),content)
  return name
}
for(const name of ['scripts/deploy-core.mjs','admin/model.mjs','admin/round-link.mjs'])stage(name)
for(const [src,dest] of [['dist/ethers.min.js','ethers.min.js'],['LICENSE.md','ethers-LICENSE.md']])
  copyFileSync('node_modules/ethers/'+src,join(root,dest))
const plan=json('config/genesis.dashboard.json')
const original=json('config/genesis.example.json')
const abi=Object.fromEntries(Object.entries(catalog(false)).map(([n,v])=>[n,v.abi]))
// A deployment view never needs the gameplay images or the old ABI/code pins.
const data={plan,original,abi}
writeFileSync(join(root,'data.json'),JSON.stringify(data))
const result=JSON.parse(execFileSync(process.execPath,['scripts/public-kit.mjs',dst],{encoding:'utf8'}))
const {default:release}=await import(pathToFileURL(join(dst,'release.mjs')))
const {decodeKit,bindPlan}=await import(pathToFileURL(join(dst,'release-check.mjs')))
const kit=await decodeKit(release,data,name=>readFileSync(join(dst,'contracts',name+'.json'),'utf8'))
assert.equal(kit.plan.tag,releaseTag)
for(const name of ['requestAdminBundle','activateAndDraw'])assert.ok(kit.artifacts.Genesis.abi.some(f=>f.name===name))
assert.equal(bindPlan(kit,'0x0000000000000000000000000000000000000001','dashboard','1').genesisDigest,release.genesisDigest)
const link=await import(pathToFileURL(join(root,'round-link.mjs')))
assert.ok(link.roundKey.includes(releaseTag))
console.log(JSON.stringify({dst,tag:releaseTag,build:release.buildSha256,abi:release.abiSha256,extra:release.extensionsSha256,
  modules:known.size,maxRuntime:result.sizes[0],maxInit:result.maxInit}))
