import { prepare } from './prepare.mjs'
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { join, sep } from 'node:path'
import { Writable } from 'node:stream'
import { createInterface } from 'node:readline/promises'
import { JsonRpcProvider, Wallet, isKeystoreJson, parseEther } from 'ethers'
import { deployRound, selectRound, directory, json, network, chains } from './rounds.mjs'
import {roundSpeed,checkSpeed,checkDeploymentTag} from './deploy-core.mjs'

const usage = 'npm run round -- <deploy|use|verify|prepare> <local|sepolia> <tag>  or  npm run round -- <list|check> <local|sepolia>'
async function signingWallet(provider) {
  const path = process.env.BLOCKSHIRE_KEYSTORE
  if (!path || !process.stdin.isTTY || !process.stderr.isTTY) throw Error('Use a TTY and an encrypted BLOCKSHIRE_KEYSTORE')
  const file = realpathSync(path)
  if (file.startsWith(realpathSync(new URL('../../../', import.meta.url)) + sep)) throw Error('Store keystore outside the repository')
  const encrypted = readFileSync(file, 'utf8')
  if (!isKeystoreJson(encrypted)) throw Error('Expected an encrypted Web3 JSON keystore')
  const rl = createInterface({input: process.stdin, terminal: true,
    output: new Writable({write(chunk, enc, done) { done() }})})
  process.stderr.write('Unlock test-only keystore (hidden): ')
  try {
    const password = await rl.question('')
    return (await Wallet.fromEncryptedJson(encrypted, password)).connect(provider)
  } finally {
    rl.close()
    process.stderr.write('\n')
  }
}
function rpc(local) {
  const url = new URL(local ? process.env.ANVIL_RPC_URL || 'http://127.0.0.1:8545'
    : process.env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org')
  if (local ? url.protocol !== 'http:' || url.hostname !== '127.0.0.1' : url.protocol !== 'https:') {
    throw Error('Use loopback HTTP for local or HTTPS for Base Sepolia')
  }
  return new JsonRpcProvider(url.href,undefined,{cacheTimeout:-1, batchMaxCount:1, pollingInterval:local ? 70 : 2400})
}
async function run([command,profile,tag,...rest]) {
  if (!['deploy','prepare','list','use','verify','check'].includes(command) || !Object.hasOwn(chains,profile)
    || rest.length || (['check','list'].includes(command) ? tag !== undefined : !tag)) throw Error(usage)
  if (['deploy','use','prepare'].includes(command)) checkDeploymentTag(tag,profile)
  if (command === 'deploy') checkSpeed({tag,profile,speed:roundSpeed(process.env.BLOCKSHIRE_SPEED)})
  const path = directory(profile,tag || 'list')
  if (command === 'list') {
    const current = existsSync(path.active) && json(path.active).tag
    if (!existsSync(path.base)) return console.log('No rounds recorded')
    for (const file of readdirSync(path.base,{withFileTypes:true})) {
      if (!file.isDirectory()) continue
      const record = join(path.base,file.name,'manifest.json')
      console.log(file.name === current ? '*' : '-', file.name, existsSync(record) ? json(record).roundId : 'incomplete')
    }
    return
  }
  const local = profile === 'local'
  const provider = rpc(local)
  try {
    await network(provider,profile)
    if (command === 'check') return console.log(profile, chains[profile], local ? 'Anvil' : 'VRF wrapper verified')
    if (command === 'prepare') return console.log(await prepare(provider, profile, tag))
    let m
    if (command === 'deploy') {
      const options = {log: console.log, speed:roundSpeed(process.env.BLOCKSHIRE_SPEED)}
      if (!local) {
        options.budget = parseEther(process.env.VRF_BUDGET_ETH || '0')
        options.maxFee = parseEther(process.env.VRF_MAX_FEE_ETH || '0')
        if (options.maxFee <= 0n || options.budget < options.maxFee)
          throw Error('Set VRF_BUDGET_ETH and VRF_MAX_FEE_ETH explicitly. Gas is separate.')
        console.log('Base Sepolia 84532',tag,'VRF pool (wei)',options.budget.toString(),
          'per request (wei)',options.maxFee.toString(),'+ transaction gas')
      }
      const signer = local ? await provider.getSigner(0) : await signingWallet(provider)
      m = await deployRound(signer,profile,tag,options)
    } else {
      m = await selectRound(provider,profile,tag,command==='use')
    }
    console.log(command === 'verify' ? 'Verified' : 'Active',profile,m.tag,m.roundId,m.speed ? m.speed+'×' : 'legacy')
    console.log(path.manifest, 'Genesis',m.addresses.Genesis)
  } finally { provider.destroy() }
}
run(process.argv.slice(2)).catch(err => {
  // Do not print RPC credentials, keystore contents, or raw transactions.
  console.error(String(err.shortMessage || err.message).split('\n')[0].replace(/https?:\S+/g,'[RPC]').slice(0,240))
  process.exitCode = 1
})

