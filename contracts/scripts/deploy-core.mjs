import { Contract, ContractFactory, keccak256 } from 'ethers'

export const chains = { local: 31337, sepolia: 84532 }
export const wrapper = '0x7a1BaC17Ccc5b313516C5E16fb24f7659aA5ebed'
export const files = {
  RoundRandomness: 'RoundRandomness', Genesis: 'Genesis', Homestead: 'Homestead',
  Wildlife: 'Wildlife', Marketplace: 'Marketplace', Seed: 'GenesisAssets',
  GenesisCharacters: 'GenesisAssets', GenesisProperties: 'GenesisAssets',
  FarmItems: 'GenesisAssets', Treasury: 'Admission', MockUSDC: 'TestDollar', MockUSDT: 'TestDollar'
}
export function check(ok, message) { if (!ok) throw Error(message) }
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

export async function verifyLive(provider, profile, m, abis) {
  const a = m.addresses
  check(profile === 'local' || a.Wrapper === wrapper, 'Wrong Base Sepolia wrapper')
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

// Shared executor for Anvil, encrypted test keystores and browser wallets.
// The caller saves each transaction hash before waiting for confirmations.
export async function deployContracts(signer, artifacts, m, options) {
  const provider = signer.provider
  const { profile, roundId, deployer, addresses: a, receipts } = m
  const local = profile === 'local'
  const budget = BigInt(m.budgetWei)
  const maxFee = BigInt(m.maxFeeWei)
  check(budget >= maxFee && maxFee > 0n, 'Invalid funding')
  check(m.chainId === chains[profile] && receipts.length === 0, 'Unexpected deployment state')
  check(await signer.getAddress() === deployer, 'Wrong deployer')
  await network(provider, profile)
  const abis = Object.fromEntries(Object.entries(artifacts).map(([k,v]) => [k,v.abi]))
  async function record(action, tx) {
    const rec = { action, hash: tx.hash }
    receipts.push(rec)
    options.save(m)
    options.log?.(action + ' ' + tx.hash)
    const mined = await tx.wait(local ? 1 : 2, local ? 30000 : 180000)
    check(mined?.from === deployer, 'Unexpected receipt sender')
    if (Object.hasOwn(a, action)) check(mined.contractAddress === a[action], 'Unexpected deployed address')
    check(mined?.status === 1, 'Transaction failed at ' + action)
    Object.assign(rec, { block: mined.blockNumber, blockHash: mined.blockHash, gas: mined.gasUsed.toString() })
    options.save(m)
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
  await verifyLive(provider, profile, m, abis)
  await record('fund', await signer.sendTransaction({to: a.RoundRandomness, value: budget}))
  for (const name of ['MockUSDC', 'MockUSDT']) {
    await record('open ' + name, await game.setPrice(a[name], 1000000n))
    const [price, version] = await game.quotes(a[name])
    check(price === 1000000n && version === 1n, 'Unexpected opening quote')
  }
  await verifyLive(provider, profile, m, abis)
  return m
}
