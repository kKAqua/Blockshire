// Blockshire test rounds. Run from contracts/ver-004/. The browser wallet shares the deployment executor.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { hexlify, parseEther, randomBytes } from 'ethers'
import { deploymentCode, checkDeploymentTag, checkReleaseInterface, chains, files, publicCreations, genesisInput, check, network, deployContracts, verifyLive, roundSpeed, checkSpeed, fundingPlan } from './deploy-core.mjs'
export { chains, network }
// Keep the logical address order stable. It is part of the release digest.
// Direct creations use the same source and symbol as the browser kit.
const aliases = {
  Farm: 'Inventory', Items: 'Inventory', Houses: 'PropertyCollection', Farms: 'PropertyCollection',
  USDC: 'IERC20Metadata'
}
export const artifactPath = (source, symbol) => join('out', basename(source), symbol + '.json')
export function artifactPaths(local = false) {
  const names = { ...files, ...(local ? {USDC:'TestDollar'} : {}), Wrapper: local ? 'LocalWrapper' : 'IVRFV2PlusWrapper' }
  return Object.fromEntries(Object.entries(names).map(([name, file]) => {
    const direct = publicCreations[name]
    const source = direct?.[0] ?? file + '.sol'
    check(basename(source) === file + '.sol', 'Deployment source mismatch for ' + name)
    const symbol = (local && name==='USDC' ? 'TestDollar' : direct?.[1]) ?? aliases[name] ??
      (name.endsWith('Vault') ? 'RecipeVault' : name === 'Wrapper' ? file : name)
    return [name, artifactPath(source, symbol)]
  }))
}
export function catalog(local) {
  return Object.fromEntries(Object.entries(artifactPaths(local)).map(([name, path]) => [name, json(path)]))
}
export const json = path => JSON.parse(readFileSync(path, 'utf8'))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function atomic(path, value) {
  const tmp = path + '.' + hexlify(randomBytes(8)) + '.tmp'
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', {flag: 'wx'})
  renameSync(tmp, path)
}
export function directory(profile, tag, root = 'deployments') {
  check(Object.hasOwn(chains, profile), 'Use local or sepolia')
  check(typeof tag === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/.test(tag), 'Invalid round name')
  const base = join(root, String(chains[profile]))
  const dir = join(base, tag)
  return { base, dir, manifest: join(dir, 'manifest.json'), active: join(base, 'current.json') }
}

// An old round keeps its own ABI even after recompiling the working tree.
async function validate(provider, profile, tag, path, m) {
  await network(provider, profile)
  check(m.schema === 1 && m.profile === profile && m.tag === tag && m.chainId === chains[profile]
    && m.abiPath === tag + '/abi.json', 'Wrong manifest identity')
  const abiFile = join(path.dir, 'abi.json')
  check(hash(readFileSync(abiFile)) === m.abiSha256, 'ABI checksum mismatch')
  const abis = json(abiFile)
  return verifyLive(provider, profile, m, abis)
}

export async function selectRound(provider, profile, tag, activate, root) {
  if (activate) checkDeploymentTag(tag,profile)
  const path = directory(profile, tag, root)
  check(existsSync(path.manifest), 'Round missing or incomplete')
  const m = await validate(provider, profile, tag, path, json(path.manifest))
  if (activate) atomic(path.active, m)
  return m
}

export async function deployRound(signer, profile, tag, options = {}) {
  checkDeploymentTag(tag,profile)
  const provider = signer.provider
  const path = directory(profile, tag, options.root)
  const local = profile === 'local'
  const speed = roundSpeed(options.speed ?? process.env.BLOCKSHIRE_SPEED)
  checkSpeed({tag,profile,speed})
  const budget = local ? parseEther('0.00001') : options.budget
  const maxFee = local ? 1000000000n : options.maxFee
  const {minimum,covered,shortfall} = fundingPlan(budget,maxFee)
  options.log?.('Initial game speed '+speed+'×')
  if (shortfall) (options.log ?? console.warn)('The VRF budget covers only '+covered+
    ' of 39 Genesis draws at the fee cap. Reserve at least '+minimum+' wei for all 39. Wildlife draws and gas are extra.')
  await network(provider, profile)
  const deployer = await signer.getAddress()
  check(await provider.getBalance(deployer) > budget, 'Insufficient test ETH for budget plus gas')
  const artifacts = catalog(local)
  checkReleaseInterface(tag,artifacts,profile)
  const pathToPlan = process.env.BLOCKSHIRE_GENESIS || (local && 'config/genesis.example.json')
  const config = genesisInput(artifacts.GenesisPlan.abi,options.genesis ?? (pathToPlan && json(pathToPlan)),tag)
  mkdirSync(path.base, { recursive: true })
  check(!existsSync(path.dir), 'Round name already reserved. Use a fresh tag.')
  mkdirSync(path.dir) // exclusive reservation before any tx
  const a = {}
  const receipts = []
  const roundId = hexlify(randomBytes(32))
  const m = { ...config,schema: 1, chainId: chains[profile], profile, tag, roundId, deployer, speed,
    created: new Date().toISOString(), randomness: local ? 'local-simulation' : 'chainlink-v2.5-native',
    budgetWei: budget.toString(), maxFeeWei: maxFee.toString(), addresses: a, receipts,
    buildSha256: hash(JSON.stringify(Object.entries(deploymentCode(artifacts,local ? undefined : tag)))),
    abiPath: tag + '/abi.json' }
  const abiFile = join(path.dir, 'abi.json')
  atomic(abiFile, Object.fromEntries(Object.entries(artifacts).map(([k,v]) => [k,v.abi])))
  m.abiSha256 = hash(readFileSync(abiFile))
  const progress = join(path.dir, 'progress.json')
  atomic(progress, m)
  await deployContracts(signer, artifacts, m, { log: options.log, save: state => atomic(progress, state) })
  atomic(path.manifest, m)
  atomic(path.active, m)
  return m
}

