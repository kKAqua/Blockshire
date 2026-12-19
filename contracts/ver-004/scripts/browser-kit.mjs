// Build from the same compiler output used by the regular deployment CLI.
import {copyFileSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {getAddress,sha256,toUtf8Bytes,ZeroAddress} from 'ethers'
import {deploymentCode,checkDeploymentTag,checkReleaseInterface,genesisInput,roundSpeed,checkSpeed,publicActions} from './deploy-core.mjs'
import {catalog,directory,json} from './rounds.mjs'

const digest = text => sha256(toUtf8Bytes(text)).slice(2)
export function kitData(tag,account,genesis=json('config/genesis.example.json'),speed=process.env.BLOCKSHIRE_SPEED) {
  checkDeploymentTag(tag)
  directory('sepolia',tag)
  speed = roundSpeed(speed)
  checkSpeed({tag,profile:'sepolia',speed})
  const deployer = getAddress(account)
  if (deployer === ZeroAddress) throw Error('Expected a nonzero public address')
  const compiled=catalog(false)
  checkReleaseInterface(tag,compiled)
  const artifacts=Object.entries(compiled)
  const abiText = JSON.stringify(Object.fromEntries(artifacts.map(([k,v]) => [k,v.abi])),null,2) + '\n'
  const bytecode = deploymentCode(compiled,tag)
  const plan = {...genesisInput(Object.fromEntries(artifacts).GenesisPlan.abi,genesis,tag),schema:1,chainId:84532,profile:'sepolia',tag,deployer,speed,randomness:'chainlink-v2.5-native',
    buildSha256:digest(JSON.stringify(Object.entries(bytecode))),abiSha256:digest(abiText),
    abiPath:tag + '/abi.json',bytecode}
  return {abiText,plan}
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [tag,account,progress] = process.argv.slice(2)
  if (!/^0x[0-9a-fA-F]{40}$/.test(account)) throw Error('Provide a public address only')
  const prior=progress ? json(progress) : undefined
  const config=process.env.BLOCKSHIRE_GENESIS ? json(process.env.BLOCKSHIRE_GENESIS) : prior?.genesis
  if(!config) throw Error('Choose a configuration with BLOCKSHIRE_GENESIS')
  const {abiText,plan} = kitData(tag,account,config,process.env.BLOCKSHIRE_SPEED ?? prior?.speed)
  if(progress) {
    for(const k of ['schema','profile','chainId','tag','deployer','buildSha256','abiSha256','genesisDigest','speed']) {
      if (plan[k]!==prior[k]) throw Error('Mismatched progress '+k)
    }
    if (!Array.isArray(prior.receipts) || prior.receipts.length<1 || prior.receipts.length>publicActions.length)
      throw Error('Recovery requires 1–18 transaction hashes')
    const {roundId,created,addresses,budgetWei,maxFeeWei,receipts,pendingBatch}=prior
    const {bytecode,...meta}=plan
    plan.checkpoint={...meta,roundId,created,addresses,budgetWei,maxFeeWei,receipts,pendingBatch}
  }
  const base = 'deployments/browser'
  mkdirSync(base,{recursive:true})
  const out = join(base,progress ? tag+'-resume' : tag)
  mkdirSync(out)
  mkdirSync(join(out,'browser'))
  writeFileSync(join(out,'abi.json'),abiText)
  writeFileSync(join(out,'plan.json'),JSON.stringify(plan))
  for (const file of ['deploy-core.mjs','browser/wallet.mjs', 'browser/connect.mjs','browser/page.mjs','browser/index.html','browser/serve.py']) {
    const dest = file.endsWith('.mjs') ? file : file.split('/').at(-1)
    if (file.endsWith('.mjs')) {
      const ethers = dest.startsWith('browser/') ? '../ethers.min.js' : './ethers.min.js'
      writeFileSync(join(out,dest),readFileSync('scripts/'+file,'utf8').replace("from 'ethers'", "from '" + ethers + "'"))
    } else copyFileSync('scripts/' + file,join(out,dest))
  }
  copyFileSync('node_modules/ethers/dist/ethers.min.js',join(out,'ethers.min.js'))
  copyFileSync('node_modules/ethers/LICENSE.md',join(out,'ethers-LICENSE.md'))
  console.log(out,plan.deployer,plan.speed+'×',plan.buildSha256)
}

