// Run after forge build. Only public ABI and display material are included.
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { keccak256 } from 'ethers'
import { catalog, json } from '../scripts/rounds.mjs'
const out = resolve(process.argv[2] || 'deployments/admin')
import { assetPath } from '../../../scripts/asset-paths.mjs'
const art = process.env.BLOCKSHIRE_ART || 'repo'
const rev = '10c7be47a11dcaf853370f17e585a2aa2db29e86'
const raw = 'https://raw.githubusercontent.com/kKAqua/Blockshire/' + rev + '/art/'
const write = (p, x) => {
  mkdirSync(dirname(join(out, p)), { recursive: true })
  writeFileSync(join(out, p), x)
}
function material(path) {
  const file = art === 'repo' ? join('../..', assetPath(path)) : join(art, path)
  if (!existsSync(file)) return raw + path
  write('art/' + path, readFileSync(file))
  return './art/' + path
}
// Check every artifact before writing the site. Concurrent incremental builds
// can leave a valid ABI from a different source revision in the same out/.
const artifacts = catalog(true)
const hashes = new Map()
for (const [name, artifact] of Object.entries(artifacts)) {
  for (const [path, source] of Object.entries(artifact.metadata.sources)) {
    if (!path.startsWith('src/')) continue
    if (!hashes.has(path)) hashes.set(path, keccak256(readFileSync(path)))
    if (hashes.get(path) !== source.keccak256)
      throw Error('Stale artifact for ' + name + ' (' + path + '). Run forge build --force before packaging.')
  }
}
const rows = json('admin/catalog.json').map(([collection, id, category, name, zh, image, path]) => ({
  collection,
  id: String(id),
  category,
  name,
  zh,
  image: material(image),
  path,
  metadata: material('qa-002/nft/' + path),
}))
const data = {
  rows,
  logo: material('brand/BlockShire-sprout.svg'),
  scene: material('qa-002/preview/1000-2000.webp'),
  plan: json('config/genesis.dashboard.json'),
  original: json('config/genesis.example.json'),
  abi: Object.fromEntries(Object.entries(artifacts).map(([n, a]) => [n, a.abi])),
}
write('data.json', JSON.stringify(data))
for (const f of [
  'index.html',
  'player.html',
  'player.css',
  'player.mjs',
  'style.css',
  'app.mjs',
  'model.mjs',
  'presets.mjs',
  'chain.mjs',
  'icons.mjs',
  '../scripts/talents.mjs',
  '../scripts/deploy-core.mjs',
]) {
  const text = readFileSync('admin/' + f, 'utf8')
    .replaceAll("from 'ethers'", "from './ethers.min.js'")
    .replaceAll("from '../scripts/", "from './")
  write(f.split('/').pop(), text)
}
for (const file of ['dist/ethers.min.js', 'LICENSE.md'])
  copyFileSync(
    'node_modules/ethers/' + file,
    join(out, file === 'LICENSE.md' ? 'ethers-LICENSE.md' : 'ethers.min.js'),
  )
console.log(out)
