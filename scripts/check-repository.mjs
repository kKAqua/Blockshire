// Offline checks for the source tree. No wallet, RPC, npm packages or generated artifacts.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assetPath } from './asset-paths-v3.mjs'

const here = fileURLToPath(import.meta.url)
const root = dirname(dirname(here))

export function verifyRepository({ files, read, blob }) {
  const paths = new Set(files)
  const dirs = new Set(['.'])
  const folded = new Map()
  for (const file of paths) {
    const key = file.normalize('NFC').toLowerCase()
    assert(!folded.has(key), 'Case conflict with ' + folded.get(key) + ' at ' + file)
    folded.set(key, file)
    for (let dir = posix.dirname(file); dir !== '.'; dir = posix.dirname(dir)) dirs.add(dir)
  }
  function requireFile(file) {
    assert(paths.has(file), 'Missing file ' + file)
    return file
  }
  function same(a, b) {
    assert.equal(blob(requireFile(a)), blob(requireFile(b)), a + ' differs from ' + b)
  }
  const json = file => JSON.parse(read(requireFile(file)))
  const deployment = json('deployments/84532/current.json')
  assert.equal(deployment.chainId, 84532)
  same('frontend/web/public/current.json', 'deployments/84532/current.json')
  same('frontend/web/public/abi.json', 'deployments/84532/' + deployment.abiPath)
  same('deployments/84532/current.json', 'deployments/84532/' + deployment.tag + '/manifest.json')
  // The root game still uses its original current.json. Check the public
  // Ver. 002 playtest independently alongside that deployment.
  const playtest = json('deployments/84532/qa-002/manifest.json')
  assert.equal(playtest.chainId, 84532)
  assert.equal(playtest.tag, 'qa-002')
  assert.equal(playtest.profile, 'sepolia')
  assert.equal(playtest.speed, 1)
  assert.equal(playtest.abiPath, playtest.tag + '/abi.json')
  const abiFile = requireFile('deployments/84532/' + playtest.abiPath)
  assert.equal(createHash('sha256').update(read(abiFile)).digest('hex'), playtest.abiSha256)
  const abi = json(abiFile)
  const names = Object.keys(abi)
  assert.equal(names.length, 35)
  assert.equal(new Set(names.map(n => playtest.addresses[n].toLowerCase())).size, names.length)
  for (const name of names) {
    assert(/^0x[0-9a-f]{40}$/i.test(playtest.addresses[name]), 'Invalid address for ' + name)
    assert(/^0x[0-9a-f]{64}$/i.test(playtest.codeHashes[name]), 'Missing code hash for ' + name)
  }
  assert.equal(playtest.receipts.length, 21)
  assert.equal(new Set(playtest.receipts.map(r => r.hash)).size, 21)
  assert(playtest.receipts.every((r, i, all) => /^0x[0-9a-f]{64}$/i.test(r.hash) &&
    /^0x[0-9a-f]{64}$/i.test(r.blockHash) && r.block > (all[i - 1]?.block ?? 0)), 'Invalid receipt')
  assert.equal(playtest.receipts[0].action, 'RoundFactory')
  assert.equal(playtest.receipts.at(-1).action, 'open MockUSDT')
  for (const version of ['ver-001', 'ver-002', 'ver-003', 'ver-004']) {
    for (const path of ['foundry.toml', 'package-lock.json', 'README.md']) requireFile('contracts/' + version + '/' + path)
  }
  for (const name of ['index', 'draw', 'farm', 'market']) requireFile('frontend/web/' + name + '.html')
  for (const path of ['editor/index.html', 'editor/app.html', 'editor/release.json', 'toolbox/index.html',
    'toolbox/studio/index.html', 'toolbox/admin/index.html', 'toolbox/assets/index.html',
    'toolbox/bridge.js', 'toolbox/catalog.js', 'character-studio/server.mjs']) requireFile('tools/' + path)
  requireFile('nft/components/catalog.json')

  const legacy = json('frontend/web/art/manifest.json')
  const oldFiles = [...legacy.genesis, ...Object.values(legacy.runtime), ...Object.values(legacy.extras)]
  for (const file of oldFiles) {
    const src = requireFile('frontend/web/art/' + file.path)
    assert.equal(blob(src), file.sha, src)
    const asset = assetPath('game-v1/' + file.path)
    if (asset !== src) same(src, asset)
  }
  assert.equal(legacy.nft.entries.length, 89)
  for (const entry of legacy.nft.entries) requireFile(assetPath('game-v1/' + entry.metadata))

  const art = json('nft/ver-002/manifest.json')
  for (const [name, file] of Object.entries(art.files)) {
    const target = requireFile(assetPath('qa-002/' + name))
    assert.equal(blob(target), file.gitBlob, target)
  }
  const { entries } = json('nft/ver-002/index.json')
  assert.equal(entries.length, 92)
  const catalog = json('contracts/ver-002/admin/catalog.json')
  const indexed = new Map(catalog.map(([collection, , , , , image, path]) => [collection + '/' + path, image]))
  assert.equal(catalog.length, entries.length)
  assert.equal(indexed.size, entries.length)
  const counts = {}
  for (const { collection, standard, tokenId, species, path, imagePath, sheetPath, motionPath } of entries) {
    const key = collection + '/' + path
    assert.equal(indexed.get(key), imagePath, key)
    indexed.delete(key)
    counts[collection] = (counts[collection] ?? 0) + 1
    const id = standard === 'ERC-1155' ? tokenId.toString(16).padStart(64, '0')
      : collection === 'Wildlife' ? '1/' + species : String(tokenId)
    assert.equal(path, 'metadata/' + collection + '/' + id + '.json')
    requireFile('nft/ver-002/' + path)
    const image = requireFile(assetPath(imagePath))
    if (collection === 'GenesisCharacters') {
      same(assetPath(sheetPath), 'tools/editor/art/' + sheetPath)
      requireFile(assetPath(motionPath))
      same(image, 'tools/editor/art/pack/' + basename(image))
    }
    if (collection === 'Houses' || collection === 'Farms') same(image, 'frontend/web/art/estate/' + basename(image))
  }
  assert.deepEqual(counts, { GenesisCharacters: 13, Houses: 3, Farms: 3, Farm: 54, Items: 4, Wildlife: 15 })
  same('nft/ver-002/icons/7001.png', 'frontend/web/art/items/tools/feed.png')
  same('nft/ver-002/icons/7003.png', 'frontend/web/art/items/tools/bucket.png')
  same('nft/ver-002/characters/genesis/Genesis-Components-v29.zip', 'tools/toolbox/studio/Genesis-Components-v29.zip')

  const v3 = json('nft/ver-003/index.json').entries
  const rows = json('contracts/ver-003/admin/catalog.json')
  const v3Catalog = new Map(rows.map(([group,id,,, ,path,file])=>[group+'/'+id,{path,file}]))
  assert.equal(v3.length,95)
  assert.equal(v3Catalog.size,95)
  for (const {collection,tokenId,species,path,imagePath} of v3) {
    const key=collection+'/'+(collection==='Wildlife'?species:tokenId)
    assert.deepEqual(v3Catalog.get(key), {path:imagePath,file:path},key)
    v3Catalog.delete(key)
    requireFile(assetPath('ver-003/nft/'+path))
    requireFile(assetPath(imagePath))
  }
  assert.equal(v3Catalog.size,0)
  for (const [path,info] of Object.entries(json('nft/ver-003/manifest.json').files)) {
    const file = requireFile(assetPath('ver-003/'+path))
    assert.equal(blob(file),info.gitBlob,file)
  }
  for (const id of [7004,7005,7006]) same('nft/ver-003/icons/'+id+'.svg', 'tools/editor/art/ver-003/nft/icons/'+id+'.svg')
  const code=read(requireFile('tools/toolbox/catalog.js'))
  const studio=JSON.parse(code.slice(code.indexOf('['), code.lastIndexOf(']')+1))
  // Ver. 004 changes trading and livestock care while retaining the approved art catalog.
  assert.deepEqual(json('contracts/ver-004/admin/catalog.json'), rows)
  for (const path of ['docs/ver-004/README.md', 'docs/ver-004/MECHANICS.en.md',
    'contracts/ver-004/src/FeedReserve.sol', 'contracts/ver-004/test/ranch/Feeder.t.sol',
    'frontend/ver-004/game/feeding.mjs', 'frontend/ver-004/game/market.mjs', 'contracts/ver-004/test/assets/ProduceStock.t.sol']) requireFile(path)
  assert.equal(studio.length,95)
  for (const row of rows) assert(studio.some(a=>a.key===row[0]+'/1/'+row[1]),row[0]+'/'+row[1])

  let links = 0
  for (const file of paths) {
    if (!file.endsWith('.md') || file.endsWith('LICENSE.md')) continue
    for (const [, ref] of read(file).matchAll(/(?:\]\(|src="|href=")(?!#|[a-z]+:)([^"()\s]+)(?=\)|")/gi)) {
      const local = decodeURIComponent(ref.split(/[?#]/)[0])
      const dest = posix.join(posix.dirname(file), local).replace(/\/$/, '')
      assert(paths.has(dest) || dirs.has(dest), file + ' links to missing ' + ref)
      links++
    }
  }
  return { deployment: deployment.tag, playtest: playtest.tag, legacyFiles: oldFiles.length, artwork: Object.keys(art.files).length,
    ver001: legacy.nft.entries.length, ver002: entries.length, ver003: v3.length, links }
}

if (process.argv[1] && resolve(process.argv[1]) === here) {
  const files = []
  const ignored = new Set(['.git', 'node_modules', 'out', 'cache', 'broadcast', 'coverage', 'dist', '.DS_Store'])
  function visit(folder) {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      if (ignored.has(entry.name)) continue
      const path = posix.join(folder, entry.name)
      if (entry.isDirectory()) {
        if (!/^(contracts\/ver-\d+\/deployments|tools\/character-studio\/(data|backup))$/.test(path)) visit(path)
      } else if (entry.isFile()) files.push(path)
    }
  }
  visit('')
  const read = path => readFileSync(join(root, path), 'utf8')
  const blob = path => {
    const bytes = readFileSync(join(root, path))
    return createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
  }
  console.log(verifyRepository({ files, read, blob }))
}
