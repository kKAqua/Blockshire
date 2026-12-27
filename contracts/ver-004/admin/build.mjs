// Run after forge build. Only public ABI and display material are included.
import { cpSync, readdirSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { keccak256, sha256 } from 'ethers'
import { checkReleaseInterface, releaseTag } from '../scripts/deploy-core.mjs'
import { livestockSnapshot } from '../scripts/nft-catalog.mjs'
import { publicRound } from './round-link.mjs'
import { initial, metadata } from './model.mjs'
import { catalog, json } from '../scripts/rounds.mjs'
const out = resolve(process.argv[2] || 'deployments/admin')
import { assetPath } from '../../../scripts/asset-paths-v3.mjs'
import { buildRiverStreet } from '../../../scripts/river-street.mjs'
const art = process.env.BLOCKSHIRE_ART || 'repo'
// An optional asset map lets a Git tree build reuse the original, pinned image blobs.
const assetList = process.env.BLOCKSHIRE_ASSET_LIST
const assets = new Set()
// Toolbox previews share the site with the older, separately pinned wallet kit.
// Only the preview build uses this namespace. Its data digest is computed below.
const toolbox = process.env.BLOCKSHIRE_TOOLBOX === '1'
const artRoot = toolbox ? './ops/art/' : './art/'
const rev = '10c7be47a11dcaf853370f17e585a2aa2db29e86'
const raw = 'https://raw.githubusercontent.com/kKAqua/Blockshire/' + rev + '/art/'
const write = (p, x) => {
  mkdirSync(dirname(join(out, p)), { recursive: true })
  writeFileSync(join(out, p), x)
}
const plan = json('config/genesis.dashboard.json')
function material(path,animal) {
  const file = art === 'repo' ? join('../..', assetPath(path)) : join(art, path)
  if (assetList) assets.add(path)
  if (animal !== undefined) {
    // The path is stable within this release. Do not link the RC1 timers.
    const metadata = livestockSnapshot(json(file),animal,plan)
    write('art/' + path, JSON.stringify(metadata,null,2) + '\n')
    return artRoot + path
  }
  if (assetList) return artRoot + path
  if (!existsSync(file)) {
    if (path.startsWith('ver-003/')) throw Error('Missing Ver. 003 material '+path)
    return raw + path
  }
  write('art/' + path, readFileSync(file))
  return artRoot + path
}
// Check every artifact before writing the site. Concurrent incremental builds
// can leave a valid ABI from a different source revision in the same out/.
// Keep the public Ver. 002 and Ver. 003 deployments isolated.
const tag = releaseTag
const published = '../../deployments/84532/' + tag
const hasRound = existsSync(published + '/manifest.json')
if (toolbox && hasRound) throw Error('A live round requires a separate verified release.')
if (!hasRound && (existsSync(join(out,'manifest.json')) || existsSync(join(out,'play'))))
  throw Error('Build this candidate in a clean directory, separate from an existing release.')
const artifacts = catalog(false)
checkReleaseInterface(tag,artifacts)
if (hasRound) {
  const manifest = readFileSync(published + '/manifest.json')
  const abi = readFileSync(published + '/abi.json')
  const round = JSON.parse(manifest)
  const candidate = publicRound(round)
  if (candidate.profile !== 'sepolia' || candidate.tag !== tag || candidate.speed !== 1 ||
      round.abiPath !== tag + '/abi.json' || sha256(abi).slice(2) !== round.abiSha256)
    throw Error('Invalid published Base Sepolia round')
  const interfaces = JSON.parse(abi)
  for (const [name, artifact] of Object.entries(artifacts))
    if (JSON.stringify(artifact.abi) !== JSON.stringify(interfaces[name]))
      throw Error('Published ABI differs from the build for ' + name)
  write('manifest.json', manifest)
  write(round.abiPath, abi)
}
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
  metadata: material('ver-003/nft/' + path, category==='Livestock' ? id : undefined),
}))
// Peer-traded drinks have no curves or official inventory. Packaging them
// independently keeps all historic genesis prices and asset indices intact.
const beerPath = 'metadata/Farm/'+(6100).toString(16).padStart(64,'0')+'.json'
function beverageAsset(path){
  const target='ver-004/nft/'+path
  write('art/'+target,readFileSync('../../nft/ver-004/'+path))
  return artRoot+target
}
import {shopItems} from '../../../frontend/ver-004/game/boutique-catalog.mjs'
import {outfits,headwear,paintItem} from '../../../tools/toolbox/studio/wardrobe-catalog.mjs'
// Log full runtime fingerprints so pinned release readers can be checked
// against this exact compiler revision after changes in imported metadata.
for(const name of ['FarmBalance','AnimalAppraisal','TalentLogic','Apparel','Furniture']){
  const compiled=json('out/'+name+'.sol/'+name+'.json')
  console.log('Release implementation',name,keccak256(compiled.deployedBytecode.object))
}
const goods=shopItems(outfits,headwear).map(({id,name,price,kind,collection})=>({id,name,price,kind,collection}))
const items=[...outfits,...headwear.map(({id,name})=>({id:id+100,name}))]
// The public merchandise list is a shared catalog, never an address or an ABI.
// Only a verified parent/child pair can authorize a purchase or issue.
function merchandise(name){
  const compiled=json('out/'+name+'.sol/'+name+'.json')
  for(const [file,source] of Object.entries(compiled.metadata.sources)){
    if(file.startsWith('src/')&&keccak256(readFileSync(file))!==source.keccak256)
      throw Error('Rebuild '+name+' after editing '+file)
  }
  const entries=goods.filter(item=>item.collection===name)
  if(!entries.length||entries.some(item=>(item.id>1000)!==(name==='Furniture')))throw Error('Invalid '+name+' merchandise catalog')
  return {abi:compiled.abi,codeHash:keccak256(compiled.deployedBytecode.object)}
}
if(goods.some(item=>!['Apparel','Furniture'].includes(item.collection)))throw Error('Missing collection on shop item')
const data = {
  wardrobe:{goods,items},
  apparel:{...merchandise('Apparel'),items},
  furniture:merchandise('Furniture'),
  rows,
  beer:{collection:'Farm',id:'6100',category:'Product',name:'Wheat Beer',zh:'小麦啤酒',
    image:beverageAsset('items/6100.svg'),metadata:beverageAsset(beerPath),path:beerPath},
  logo: material('brand/BlockShire-sprout.svg'),
  scene: material('qa-002/plaza/plaza.png'),
  homesteads: Array.from({length:9}, (_,n)=>material('qa-002/preview/'+(1000+Math.floor(n/3))+'-'+(2000+n%3)+'.webp')),
  plan,
  original: json('config/genesis.example.json'),
  abi: Object.fromEntries(Object.entries(artifacts).map(([n, a]) => [n, a.abi])),
}
// Snapshot the candidate defaults without rewriting historical NFT files.
// Connected views and exports use live Habitat and RoundPolicy values at one verified block.
const preset = initial(data)
for (const row of preset.rows.filter(r=>[1,2,3,4,6].includes(r.c))) {
  const path='ver-003/nft/'+row.path
  const source = art==='repo' ? join('../..',assetPath(path)) : join(art,path)
  const {doc}=await metadata(preset,row,json(source))
  write('art/'+path,JSON.stringify(doc,null,2)+'\n')
}
if (assetList) writeFileSync(assetList, JSON.stringify([...assets]))
write('data.json', JSON.stringify(data))
for (const f of [
  'index.html',
  'player.css',
  'player.mjs',
  'garden.mjs',
  'world.mjs',
  'onboarding.mjs',
  'style.css',
  'app.mjs',
  'round-link.mjs',
  'model.mjs',
  'presets.mjs',
  'spawn.mjs',
  'chain.mjs',
  'wallet-check.mjs',
  'farm-roster.mjs',
  'draw.mjs',
  'fiscal.mjs',
  '../../../tools/toolbox/vitality-rules.mjs',
  '../../../tools/toolbox/economy.mjs',
  'icons.mjs',
  'image-uri.mjs',
  'token-metadata.mjs',
  'token-metadata.css',
  'token-session.mjs',
  'token-challenge.mjs',
  'token-editor.mjs',
  'token-endpoints.mjs',
  'token-publish.mjs',
  'token-sync.mjs',
  'token-transport.mjs',
  'token-rc7.mjs',
  'quest-rc7.mjs',
  'vitality-chain-rc7.mjs',
  'vitality-rc7.mjs',
  'directory.mjs',
  'workspace.mjs',
  '../scripts/talents.mjs',
  '../scripts/economy-data.mjs',
  '../scripts/deploy-core.mjs',
]) {
  const text = readFileSync('admin/' + f, 'utf8')
    .replaceAll("from 'ethers'", "from './ethers.min.js'")
    .replaceAll("from '../../../tools/toolbox/economy.mjs'", "from './economy.mjs'")
    .replaceAll("from '../../../tools/toolbox/vitality-rules.mjs'", "from './vitality-rules.mjs'")
    .replaceAll("from '../scripts/", "from './")
    .replaceAll("from '../../../frontend/ver-004/game/scout-rules.mjs'", "from './play/scout-rules.mjs?v=pet5'")
    .replaceAll("from '../../../frontend/ver-004/game/monetary.mjs'", "from './play/monetary.mjs?v=fiscal1'")
    .replaceAll("from '../../../frontend/ver-004/game/starter.mjs'", "from './play/starter.mjs?v=fiscal1'")
    .replaceAll("from '../../../frontend/ver-004/game/soil.mjs'", "from './play/soil.mjs?v=fiscal1'")
    .replaceAll("from '../../../frontend/ver-004/game/atlas.mjs'", "from './play/atlas.mjs?v=farms1'")
  const entry = f === 'app.mjs' || f === 'player.mjs'
  const pinned = entry ? bind(bind(text, '__WALLET_CATALOG__', sha256(readFileSync(join(out, 'data.json')))),
    '__WALLET_ROUND__', hasRound ? sha256(readFileSync(join(out, 'manifest.json'))) : 'unpublished') : text
  let output = pinned
  if(f==='index.html'||f==='token-endpoints.mjs'){
    const trusted = key => {
      const value = process.env[key] || ''
      if(value && (new URL(value).protocol!=='https:' || new URL(value).origin!==value)) throw Error('Expected HTTPS origin for '+key)
      return value
    }
    const publisher=trusted('BLOCKSHIRE_METADATA_PUBLISHER')
    const resolver=trusted('BLOCKSHIRE_METADATA_RESOLVER')
    if(f==='index.html'){
      const origins=[publisher || 'https://api.github.com',resolver,'https://kkaqua.github.io'].filter(Boolean)
      output=output.replace("connect-src 'self'","connect-src 'self' "+origins.join(' '))
    } else output='export const publisher = '+JSON.stringify(publisher)+'\nexport const resolver = '+JSON.stringify(resolver)+'\n'
  }
  write(f.split('/').pop(), output)
}
for (const file of ['dist/ethers.min.js', 'LICENSE.md'])
  copyFileSync(
    'node_modules/ethers/' + file,
    join(out, file === 'LICENSE.md' ? 'ethers-LICENSE.md' : 'ethers.min.js'),
  )
const client = '../../frontend/ver-004/game'
// The entry and the session agree on the mode at build time. Neither a
// failed network request nor a URL parameter can switch a live game to practice.
const launch = hasRound ? 'live' : 'practice'
function bind(text, marker, value) {
  if (text.split(marker).length !== 2) throw Error('Check player binding for ' + marker)
  return text.replace(marker, value)
}
const digest = name => sha256(readFileSync(join(out, name))).slice(2)
cpSync(client, join(out, 'play'), {
  recursive: true,
  filter: path => !['build.mjs','test.mjs','player.js','river-market.mjs','street-scene.mjs','river-interior.mjs'].some(name => path.endsWith(join('world',name))),
})
buildRiverStreet((path,content)=>write('play/'+path,content))
// Stable external wallet thumbnails and the dressing-room tiles use the same masks.
for(const {id} of data.wardrobe.items){
  const paths=new Map()
  const pen={fillRect(x,y,w,h){
    const shade=this.fillStyle
    if(!/^#[a-f0-9]{6}$/i.test(shade))throw Error('Unexpected apparel palette '+shade)
    paths.set(shade,(paths.get(shade)||'')+'M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'z')
  }}
  paintItem({getContext:()=>pen},id>100?'headwear':'outfit',id%100)
  if(!paths.size)throw Error('Empty apparel mask '+id)
  const shapes=Array.from(paths,([c,d])=>'<path fill="'+c+'" d="'+d+'"/>').join('')
  write('play/wardrobe-items/'+id+'.svg','<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 32 32" shape-rendering="crispEdges"><path fill="#242944" d="M0 0H32V32H0Z"/>'+shapes+'</svg>')
}
// Share Studio's actual pixel rigs. Ship only their local module graph.
const rigFiles=new Set()
function rig(source) {
  for(const [,name] of source.matchAll(/(?:from\s*|import\s*)['"]\.\/([\w-]+\.mjs)(?:\?[^'"]*)?['"]/g)){
    if(rigFiles.has(name))continue
    rigFiles.add(name)
    const module=readFileSync(join('../../tools/toolbox/studio',name),'utf8')
    write('play/wardrobe-studio/'+name,module)
    rig(module)
  }
}
const artist=readFileSync(join(client,'wardrobe-art.mjs'),'utf8')
const rigRoot='../../../tools/toolbox/studio/'
rig(artist.split('\n').filter(line=>line.includes(rigRoot)).join('\n').replaceAll(rigRoot,'./'))
write('play/wardrobe-art.mjs',artist.replaceAll(rigRoot,'./wardrobe-studio/'))
// Release candidates share the public editor and game URLs. Refresh nested
// imports as a unit, including lazy practice actions and the published CSS.
// The HTML entry and the bound session already have content-specific pins.
const clientFiles = readdirSync(join(out,'play'),{recursive:true})
  .filter(path=>/\.(?:mjs|css|html)$/.test(path)).sort().map(path=>'play/'+path)
const build = keccak256(Buffer.from([releaseTag,...clientFiles.map(digest)].join('/'))).slice(2,18)
for(const path of clientFiles) {
  const text=readFileSync(join(out,path),'utf8')
  const revised=text.replace(/((?:from\s+|import\s*\(\s*|href=)['"]\.\.?(?:\/[\w.-]+)+\.(?:mjs|css))(?:\?v=[\w.-]+)?(?=['"])/g,
    (match,file)=>/\/(?:editor-)?session\.mjs$/.test(file)?match:file+'?v='+build)
  if(revised!==text)write(path,revised)
}
let session = readFileSync(join(out, 'play', 'session.mjs'), 'utf8')
session = bind(session, '__DATA_SHA256__', digest('data.json'))
// Editor has a separate entry even on a live release. A draft can never
// replace the published project in the wallet build or change its addresses.
const source = readFileSync(join(out,'play','game.mjs'), 'utf8')
const html = readFileSync(join(out,'play','index.html'), 'utf8')
// The editor can change its preview cache key independently of this release.
const entries = [...html.matchAll(/<script\b[^>]*?\ssrc=(["'])(\.\/game\.mjs(?:\?v=[\w-]+)?)\1[^>]*>/gi)]
if (entries.length !== 1) throw Error('Check player binding for ./game.mjs')
const entry = entries[0][2]
for (const editor of [false, true]) {
  const prefix = editor ? 'editor-' : ''
  const pin = editor ? 'editor' : hasRound ? digest('manifest.json') : launch
  const target = prefix + 'session.mjs'
  const game = prefix + 'game.mjs'
  write('play/' + target, bind(session, '__MANIFEST_SHA256__', pin))
  // Keep the published Editor entry while sharing the tested practice rules.
  if (editor) write('play/editor-training.mjs', `export {startPractice} from './training.mjs?v=${build}'\n`)
  const clientSource = editor ? bind(source, "'./training.mjs?v=", "'./editor-training.mjs?v=") : source
  write('play/' + game, bind(clientSource, './session.mjs?v=003rc5',
    './' + target + '?v=' + digest('play/' + target).slice(0,16)))
  const page = editor ? html.replace('Base Sepolia · Testnet','Editor · No wallet') : html
  write('play/' + (editor ? 'editor' : 'index') + '.html',
    bind(page, entry, './' + game + '?v=' + digest('play/' + game).slice(0,16)))
}
write('player.html', bind(readFileSync('admin/player.html', 'utf8'), '__PLAYER_MODE__', launch))
console.log(out)
