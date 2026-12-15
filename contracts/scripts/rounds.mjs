// Blockshire test rounds. Run from contracts/. Only the CLI deploy command signs.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Contract, ContractFactory, hexlify, keccak256, parseEther, randomBytes } from 'ethers'

export const chains = { local: 31337, sepolia: 84532 }
const wrapper = '0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed'
const files = {
  RoundRandomness: 'RoundRandomness', Genesis: 'Genesis', Homestead: 'Homestead',
  Wildlife: 'Wildlife', Marketplace: 'Marketplace', Seed: 'GenesisAssets',
  GenesisCharacters: 'GenesisAssets', GenesisProperties: 'GenesisAssets',
  FarmItems: 'GenesisAssets', Treasury: 'Admission', MockUSDC: 'TestDollar', MockUSDT: 'TestDollar'
}
function catalog(local) {
  const names = { ...files, Wrapper: local ? 'LocalWrapper' : 'IVRFV2PlusWrapper' }
  return Object.fromEntries(Object.entries(names).map(([name, file]) => {
    const symbol = name === 'Wrapper' || name.startsWith('Mock') ? file : name
    return [name, json(join('out', file + '.sol', symbol + '.json'))]
  }))
}
export const json = path => JSON.parse(readFileSync(path, 'utf8'))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function atomic(path, value) {
  const tmp = path + '.' + hexlify(randomBytes(8)) + '.tmp'
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', {flag: 'wx'})
  renameSync(tmp, path)
}
function check(ok, message) { if (!ok) throw Error(message) }
export function directory(profile, tag, root = 'deployments') {
  check(Object.hasOwn(chains, profile), 'Use local or sepolia')
  check(typeof tag === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/.test(tag), 'Invalid round name')
  const base = join(root, String(chains[profile]))
  const dir = join(base, tag)
  return { base, dir, manifest: join(dir, 'manifest.json'), active: join(base, 'current.json') }
}

export async function network(provider, profile) {
  const chain = Number(await provider.send('eth_chainId', []))
  check(chain === chains[profile], 'Wrong chain for ' + profile)
  if (profile === 'local') {
    check(/anvil/i.test(await provider.send('web3_clientVersion', [])), 'Local requires Anvil')
  } else {
    check(await provider.getCode(wrapper) !== '0x', 'Missing Base Sepolia VRF wrapper')
    const vrf = new Contract(wrapper, ['function typeAndVersion() view returns (string)'], provider)
    check((await vrf.typeAndVersion()).startsWith('VRFV2PlusWrapper '), 'Unexpected wrapper version')
  }
}

const links = {
  Genesis: { source: 'RoundRandomness', homestead: 'Homestead', characters: 'GenesisCharacters',
    properties: 'GenesisProperties', treasury: 'Treasury', seed: 'Seed' },
  Homestead: { admission: 'Genesis', wildlife: 'Wildlife', items: 'FarmItems', currency: 'Seed',
    characters: 'GenesisCharacters', properties: 'GenesisProperties', shop: 'Treasury' },
  Wildlife: { home: 'Homestead', source: 'RoundRandomness' },
  RoundRandomness: { genesis: 'Genesis', wildlife: 'Wildlife', i_vrfV2PlusWrapper: 'Wrapper' },
  Marketplace: { game: 'Genesis', pets: 'Wildlife', items: 'FarmItems', seed: 'Seed',
    treasury: 'Treasury', characters: 'GenesisCharacters', properties: 'GenesisProperties' },
  Seed: { issuer: 'Genesis' }, FarmItems: { issuer: 'Homestead' },
  GenesisProperties: { issuer: 'Homestead' }, GenesisCharacters: { issuer: 'Homestead' }
}

async function codeHashes(provider, addresses) {
  const result = {}
  for (const name of [...Object.keys(files), 'Wrapper']) {
    const code = await provider.getCode(addresses[name])
    check(code !== '0x', 'No deployed code for ' + name)
    result[name] = keccak256(code)
  }
  return result
}

// An old round keeps its own ABI even after recompiling the working tree.
async function validate(provider, profile, tag, path, m) {
  await network(provider, profile)
  check(m.schema === 1 && m.profile === profile && m.tag === tag && m.chainId === chains[profile]
    && m.abiPath === tag + '/abi.json', 'Wrong manifest identity')
  const a = m.addresses
  check(profile === 'local' || a.Wrapper === wrapper, 'Wrong Base Sepolia wrapper')
  const abiFile = join(path.dir, 'abi.json')
  check(hash(readFileSync(abiFile)) === m.abiSha256, 'ABI checksum mismatch')
  const abis = json(abiFile)
  const contract = name => new Contract(a[name], abis[name], provider)
  check(await contract('RoundRandomness').roundId() === m.roundId, 'Stale round ID')
  const hashes = await codeHashes(provider, a)
  for (const [name, digest] of Object.entries(hashes)) {
    check(digest === m.codeHashes[name], 'Runtime code changed at ' + name)
  }
  for (const [name, pairs] of Object.entries(links)) {
    const client = contract(name)
    for (const [getter, target] of Object.entries(pairs)) {
      check(await client[getter]() === a[target], name + '.' + getter + ' mismatch')
    }
  }
  check(await contract('MockUSDC').symbol() === 'MockUSDC' &&
    await contract('MockUSDT').symbol() === 'MockUSDT' && a.MockUSDC !== a.MockUSDT, 'Invalid faucets')
  check(await contract('RoundRandomness').maxFee() === BigInt(m.maxFeeWei), 'Fee cap mismatch')
  return m
}

export async function selectRound(provider, profile, tag, activate, root) {
  const path = directory(profile, tag, root)
  check(existsSync(path.manifest), 'Round missing or incomplete')
  const m = await validate(provider, profile, tag, path, json(path.manifest))
  if (activate) atomic(path.active, m)
  return m
}

export async function deployRound(signer, profile, tag, options = {}) {
  const provider = signer.provider
  const path = directory(profile, tag, options.root)
  const local = profile === 'local'
  const budget = local ? parseEther('0.00001') : options.budget
  const maxFee = local ? 1000000000n : options.maxFee
  check(budget >= maxFee && maxFee > 0n, 'Supply a positive per-request limit and sufficient VRF budget')
  await network(provider, profile)
  const deployer = await signer.getAddress()
  check(await provider.getBalance(deployer) > budget, 'Insufficient test ETH for budget plus gas')
  const artifacts = catalog(local)
  mkdirSync(path.base, { recursive: true })
  check(!existsSync(path.dir), 'Round name already reserved. Use a fresh tag.')
  mkdirSync(path.dir) // exclusive reservation before any tx
  const a = {}
  const receipts = []
  const roundId = hexlify(randomBytes(32))
  const m = { schema: 1, chainId: chains[profile], profile, tag, roundId, deployer,
    created: new Date().toISOString(), randomness: local ? 'local-simulation' : 'chainlink-v2.5-native',
    budgetWei: budget.toString(), maxFeeWei: maxFee.toString(), addresses: a, receipts,
    buildSha256: hash(JSON.stringify(Object.entries(artifacts).map(([k,v]) => [k, v.bytecode.object]))),
    abiPath: tag + '/abi.json' }
  const abiFile = join(path.dir, 'abi.json')
  atomic(abiFile, Object.fromEntries(Object.entries(artifacts).map(([k,v]) => [k,v.abi])))
  m.abiSha256 = hash(readFileSync(abiFile))
  const progress = join(path.dir, 'progress.json')
  atomic(progress, m)
  async function record(action, tx) {
    const rec = { action, hash: tx.hash }
    receipts.push(rec)
    atomic(progress, m)
    options.log?.(action + ' ' + tx.hash)
    const mined = await tx.wait(local ? 1 : 2, local ? 30000 : 180000)
    check(mined?.status === 1, 'Transaction failed at ' + action)
    Object.assign(rec, { block: mined.blockNumber, blockHash: mined.blockHash, gas: mined.gasUsed.toString() })
    atomic(progress, m)
  }
  async function create(name, ...args) {
    const artifact = artifacts[name]
    const factory = new ContractFactory(artifact.abi, artifact.bytecode.object, signer)
    const contract = await factory.deploy(...args)
    a[name] = await contract.getAddress()
    await record(name, contract.deploymentTransaction())
    return contract
  }
  if (local) await create('Wrapper')
  else a.Wrapper = wrapper
  const relay = await create('RoundRandomness', a.Wrapper, roundId, maxFee)
  await create('MockUSDC', true)
  await create('MockUSDT', false)
  const game = await create('Genesis', deployer, a.RoundRandomness)
  Object.assign(a, { Homestead: await game.homestead(), Seed: await game.seed(),
    Treasury: await game.treasury(), GenesisCharacters: await game.characters(),
    GenesisProperties: await game.properties() })
  const home = new Contract(a.Homestead, artifacts.Homestead.abi, signer)
  a.FarmItems = await home.items()
  await create('Wildlife', a.Homestead, a.RoundRandomness)
  await record('linkWildlife', await home.linkWildlife(a.Wildlife))
  await record('bind', await relay.bind(a.Genesis, a.Wildlife))
  await create('Marketplace', a.Genesis)
  for (const name of ['Genesis', 'Homestead', 'Treasury', 'RoundRandomness']) {
    const owner = await new Contract(a[name], artifacts[name].abi, provider).owner()
    check(owner === deployer, name + ' unexpected initial owner')
  }
  m.codeHashes = await codeHashes(provider, a)
  await validate(provider, profile, tag, path, m)
  await record('fund', await signer.sendTransaction({to: a.RoundRandomness, value: budget}))
  for (const name of ['MockUSDC', 'MockUSDT']) {
    await record('open ' + name, await game.setPrice(a[name], 1000000n))
    const [price, version] = await game.quotes(a[name])
    check(price === 1000000n && version === 1n, 'Unexpected opening quote')
  }
  await validate(provider, profile, tag, path, m)
  atomic(path.manifest, m)
  atomic(path.active, m)
  return m
}

