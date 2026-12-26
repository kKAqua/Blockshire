// Offline preflight. Inspect the existing build so a stale out/ cannot be
// silently refreshed by the check. Never contact a wallet or an RPC endpoint.
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { keccak256, isHexString, ParamType } from 'ethers'
import { artifactPath, artifactPaths, catalog, json } from './rounds.mjs'
import { check, checkReleaseInterface, genesisInput, publicCreations, releaseTag } from './deploy-core.mjs'

const runtimeLimit = 24576 // EIP-170
const initLimit = 49152 // EIP-3860, including encoded constructor arguments
const sources = new Map()
const targets = new Map()
const sizes = []

// Look up every project declaration, including internal factories such as
// SeedFactory that do not have a separate address in the deployment catalog.
for (const file of readdirSync('src', { recursive: true }).filter(f => f.endsWith('.sol')).sort()) {
  const path = 'src/' + file.replaceAll('\\', '/')
  const bytes = readFileSync(path)
  sources.set(path, keccak256(bytes))
  const code = bytes.toString('utf8').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ' ')
  for (const [, kind, name] of code.matchAll(/\b(abstract\s+contract|contract|library|interface)\s+([\w$]+)/g)) {
    const output = artifactPath(path, name)
    check(!targets.has(output), 'Ambiguous compiler output ' + output)
    targets.set(output, { path, name, concrete: kind === 'contract' || kind === 'library' })
  }
}

// Every current constructor uses statically sized inputs. A future dynamic
// argument needs its actual deployment value, not an estimate of one word.
function encodedSize(type) {
  if (type.baseType === 'tuple') return type.components.reduce((n, p) => n + encodedSize(p), 0)
  if (type.baseType === 'array' && type.arrayLength >= 0) return type.arrayLength * encodedSize(type.arrayChildren)
  check(!['array', 'bytes', 'string'].includes(type.baseType), 'Dynamic constructor requires deployment data')
  return 32
}
function constructorTypes(abi) {
  const inputs = abi.find(entry => entry.type === 'constructor')?.inputs ?? []
  return inputs.map(input => ParamType.from(input))
}
function bytesOf(value, path) {
  check(isHexString(value, true), 'Invalid bytecode or unresolved library in ' + path)
  return (value.length - 2) / 2
}

const seen = new Set()
for (const [output, { path, name, concrete }] of targets) {
  const artifact = json(output)
  const meta = typeof artifact.metadata === 'string' ? JSON.parse(artifact.metadata) : artifact.metadata
  const settings = meta?.settings
  check(settings?.compilationTarget?.[path] === name, 'Wrong compiler target in ' + output)
  check(meta.compiler.version.startsWith('0.8.30+') && settings.viaIR && settings.evmVersion === 'cancun' &&
    settings.optimizer.enabled && settings.optimizer.runs === 1, 'Unexpected compiler settings in ' + output)
  check(meta.sources[path], 'Missing source metadata in ' + output)
  for (const [src, record] of Object.entries(meta.sources)) {
    if (!src.startsWith('src/')) continue
    check(sources.has(src) && sources.get(src) === record.keccak256, 'Rebuild stale source ' + src + ' in ' + output)
    seen.add(src)
  }
  const runtime = bytesOf(artifact.deployedBytecode?.object, output)
  const creation = bytesOf(artifact.bytecode?.object, output)
  check(concrete ? runtime && creation : !runtime && !creation, 'Unexpected bytecode in ' + output)
  if (!concrete) continue
  const inputs = constructorTypes(artifact.abi)
  const signature = params => params.map(p => p.format('sighash')).join(',')
  check(signature(inputs) === signature(constructorTypes(meta.output.abi)), 'Constructor ABI mismatch in ' + output)
  // The one dynamic constructor has exactly 25 hashes plus an offset and length.
  if(name==='DeploymentSession')check(signature(inputs)==='address,address,bytes32[],uint256','Unknown session constructor')
  const args = name==='DeploymentSession'?32*(4+1+25):inputs.reduce((n, p) => n + encodedSize(p), 0)
  const init = creation + args
  check(runtime <= runtimeLimit && init <= initLimit, name + ' too large: runtime ' + runtime + ', init ' + init)
  sizes.push({ name, runtime, runtimeFree: runtimeLimit - runtime, creation, args, init, initFree: initLimit - init })
}
for (const path of sources.keys()) {
  check(seen.has(path), 'No compiler metadata for ' + path)
  const dir = join('out', basename(path))
  for (const file of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    check(targets.has(join(dir, file)), 'Stale or duplicate artifact, clean and rebuild ' + join(dir, file))
  }
}

const paths = artifactPaths(false)
for (const [key, output] of Object.entries(paths)) {
  if (key === 'Wrapper') continue // external Chainlink interface
  if (key === 'USDC') {
    check(output === 'out/IERC20Metadata.sol/IERC20Metadata.json' && json(output).bytecode.object === '0x',
      'Only the external USDC interface is permitted on Base Sepolia')
    continue
  }
  check(targets.get(output)?.concrete, 'Missing implementation for ' + key)
}
for (const [key, [path, name]] of Object.entries(publicCreations)) {
  check(targets.get(paths[key])?.path === path && targets.get(paths[key])?.name === name, 'Wrong creation for ' + key)
}
const modules = catalog(false)
checkReleaseInterface(releaseTag, modules)
const { genesisDigest } = genesisInput(modules.GenesisPlan.abi, json('config/genesis.dashboard.json'), releaseTag)
// Keep space for future fixes in the three previously saturated constructors.
// These are build budgets in bytes, independent of game or governance settings.
const margins = {
  RoundRandomness: [1800,1800],
  Homestead: [700,4800],
  MonetaryPolicy: [800,1100]
}
for (const [name,[runtime,init]] of Object.entries(margins)) {
  const size = sizes.find(s => s.name === name)
  check(size && size.runtimeFree >= runtime && size.initFree >= init,
    name + ' expansion margin below budget (runtime ' + size?.runtimeFree + '/' + runtime +
    ', init ' + size?.initFree + '/' + init + ')')
}
const reserve = row => Math.min(row.runtimeFree, row.initFree)
console.table(sizes.sort((a, b) => reserve(a) - reserve(b)))
console.log(releaseTag, sources.size, 'sources,', targets.size, 'artifacts,', sizes.length, 'with bytecode,',
  Object.keys(publicCreations).length, 'public creations. All sizes in bytes.')
console.log('Genesis configuration digest', genesisDigest)
